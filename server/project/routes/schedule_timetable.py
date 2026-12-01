from fastapi import APIRouter, Depends

from project.models.db.schedule_timetable import TournamentScheduleBody
from project.models.db.tournament import Tournament
from project.routes.authorization import require_tournament_owner, require_tournament_score_access
from project.routes.models import TournamentScheduleResponse
from project.sql.schedule_timetable import (
    get_schedule_custom_blocks,
    get_schedule_placements,
    replace_schedule,
)
from project.utils.errors import ForeignKey, check_foreign_key_violation
from project.utils.id_types import TournamentId

router = APIRouter()


async def _build_schedule_response(tournament_id: TournamentId) -> TournamentScheduleResponse:
    placements = await get_schedule_placements(tournament_id)
    custom_blocks = await get_schedule_custom_blocks(tournament_id)
    return TournamentScheduleResponse(
        data=TournamentScheduleBody(
            placements=[
                {
                    "id": str(p.id),
                    "court_id": p.court_id,
                    "start_time": p.start_time,
                    "duration_mins": p.duration_mins,
                    "kind": p.kind,
                    "label": p.label,
                    "division_id": p.division_id,
                    "bracket_id": p.bracket_id,
                    "color": p.color,
                }
                for p in placements
            ],
            custom_blocks=[
                {
                    "id": str(b.id),
                    "label": b.label,
                    "duration_mins": b.duration_mins,
                }
                for b in custom_blocks
            ],
        )
    )


@router.get(
    "/tournaments/{tournament_id}/schedule_timetable", response_model=TournamentScheduleResponse
)
async def get_schedule_timetable(
    tournament: Tournament = Depends(require_tournament_score_access),
) -> TournamentScheduleResponse:
    return await _build_schedule_response(tournament.id)


@router.put(
    "/tournaments/{tournament_id}/schedule_timetable", response_model=TournamentScheduleResponse
)
async def put_schedule_timetable(
    body: TournamentScheduleBody,
    tournament: Tournament = Depends(require_tournament_owner),
) -> TournamentScheduleResponse:
    with check_foreign_key_violation(
        {
            ForeignKey.schedule_timeblocks_court_id_fkey,
            ForeignKey.schedule_timeblocks_division_id_fkey,
            ForeignKey.schedule_timeblocks_bracket_id_fkey,
        }
    ):
        await replace_schedule(
            tournament_id=tournament.id,
            placements=body.placements,
            custom_blocks=body.custom_blocks,
        )
    return await _build_schedule_response(tournament.id)
