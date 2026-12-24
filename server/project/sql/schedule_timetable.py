from datetime import timedelta
from itertools import batched

from fastapi import HTTPException

from project.database import database
from project.models.db.schedule_timetable import (
    DivisionScheduleUpdate,
    ScheduleCustomBlock,
    ScheduleCustomBlockBody,
    ScheduleTimeblock,
    ScheduleTimeblockBody,
)
from project.schema import brackets, courts, divisions, schedule_custom_blocks, schedule_timeblocks
from project.utils.id_types import DivisionId, TournamentId


async def get_schedule_placements(tournament_id: TournamentId) -> list[ScheduleTimeblock]:
    query = """
        SELECT id, tournament_id, court_id, start_time, duration_mins, kind, label, division_id, bracket_id, color
        FROM schedule_timeblocks
        WHERE tournament_id = :tournament_id
        ORDER BY start_time, id
    """
    result = await database.fetch_all(query=query, values={"tournament_id": tournament_id})
    return [ScheduleTimeblock.model_validate(dict(x._mapping)) for x in result]


async def get_schedule_custom_blocks(tournament_id: TournamentId) -> list[ScheduleCustomBlock]:
    query = """
        SELECT id, tournament_id, label, duration_mins
        FROM schedule_custom_blocks
        WHERE tournament_id = :tournament_id
        ORDER BY id DESC
    """
    result = await database.fetch_all(query=query, values={"tournament_id": tournament_id})
    return [ScheduleCustomBlock.model_validate(dict(x._mapping)) for x in result]


async def _validate_schedule_references(
    tournament_id: TournamentId, placements: list[ScheduleTimeblockBody]
) -> None:
    court_ids = {p.court_id for p in placements if p.court_id is not None}
    division_ids = {p.division_id for p in placements if p.division_id is not None}
    bracket_ids = {p.bracket_id for p in placements if p.bracket_id is not None}

    for table, ids in ((courts, court_ids), (divisions, division_ids)):
        if not ids:
            continue
        rows = await database.fetch_all(
            table.select()
            .with_only_columns(table.c.id)
            .where(table.c.id.in_(ids), table.c.tournament_id == tournament_id)
        )
        if ids != {row["id"] for row in rows}:
            resource = "court" if table is courts else "division"
            raise HTTPException(
                400, f"The schedule references a {resource} outside this tournament"
            )

    if bracket_ids:
        rows = await database.fetch_all(
            brackets.join(divisions)
            .select()
            .with_only_columns(brackets.c.id, brackets.c.division_id)
            .where(brackets.c.id.in_(bracket_ids), divisions.c.tournament_id == tournament_id)
        )
        division_by_bracket = {row["id"]: row["division_id"] for row in rows}
        if bracket_ids != division_by_bracket.keys():
            raise HTTPException(400, "The schedule references a bracket outside this tournament")
        if any(
            p.bracket_id is not None
            and p.division_id is not None
            and division_by_bracket[p.bracket_id] != p.division_id
            for p in placements
        ):
            raise HTTPException(
                400, "The schedule bracket does not belong to its selected division"
            )


async def lock_schedule(tournament_id: TournamentId) -> None:
    await database.fetch_val(
        "SELECT id FROM tournaments WHERE id = :tournament_id FOR NO KEY UPDATE",
        values={"tournament_id": tournament_id},
    )


async def update_division_blocks(
    tournament_id: TournamentId, division_id: DivisionId, update: DivisionScheduleUpdate
) -> None:
    # Caller holds the same tournament lock used by schedule replacement.
    placements = await get_schedule_placements(tournament_id)
    if set(update.placement_ids) != {p.id for p in placements}:
        raise HTTPException(409, "The schedule changed. Go back and review the new times.")

    allowed = {p.id for p in placements if p.kind == "division" and p.division_id == division_id}
    if not update.durations.keys() <= allowed:
        raise HTTPException(400, "Only this division's blocks can be resized.")

    # Propagate delays only from edited blocks, stopping at the first sufficient gap.
    court_ends = {}
    for block in placements:
        duration = update.durations.get(block.id, block.duration_mins)
        start = block.start_time
        if update.push_later and block.court_id is not None:
            previous_end = court_ends.get(block.court_id)
            if previous_end and previous_end > start:
                start = previous_end
            if block.id in update.durations or start != block.start_time:
                court_ends[block.court_id] = start + timedelta(minutes=duration)
            else:
                court_ends.pop(block.court_id, None)
        if duration != block.duration_mins or start != block.start_time:
            await database.execute(
                schedule_timeblocks.update()
                .where(schedule_timeblocks.c.id == block.id)
                .values(start_time=start, duration_mins=duration)
            )


async def replace_schedule(
    tournament_id: TournamentId,
    placements: list[ScheduleTimeblockBody],
    custom_blocks: list[ScheduleCustomBlockBody],
) -> None:
    async with database.transaction():
        # Serialize complete replacements for the same tournament.
        await lock_schedule(tournament_id)
        await _validate_schedule_references(tournament_id, placements)
        await database.execute(
            query="DELETE FROM schedule_timeblocks WHERE tournament_id = :tournament_id",
            values={"tournament_id": tournament_id},
        )
        await database.execute(
            query="DELETE FROM schedule_custom_blocks WHERE tournament_id = :tournament_id",
            values={"tournament_id": tournament_id},
        )

        # Multi-row inserts keep the parameter count bounded for large schedules.
        for batch in batched(placements, 500):
            await database.execute(
                schedule_timeblocks.insert().values(
                    [
                        {"tournament_id": tournament_id, **{k: v for k, v in p if k != "id"}}
                        for p in batch
                    ]
                )
            )

        for batch in batched(custom_blocks, 500):
            await database.execute(
                schedule_custom_blocks.insert().values(
                    [
                        {"tournament_id": tournament_id, **b.model_dump(exclude={"id"})}
                        for b in batch
                    ]
                )
            )
