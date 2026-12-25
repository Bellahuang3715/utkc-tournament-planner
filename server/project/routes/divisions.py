import asyncpg
from fastapi import APIRouter, Depends, HTTPException, status

from project.database import database
from project.models.db.division import (
    Division,
    DivisionCreateBody,
    DivisionDescriptionBody,
    DivisionPlayersAttachBody,
    DivisionPlayersDetachBody,
    DivisionTeamsAttachBody,
    DivisionTeamsDetachBody,
    DivisionUpdateBody,
    IndividualsPlayerMembership,
)
from project.models.db.tournament import Tournament, TournamentRole
from project.models.db.user import UserPublic
from project.routes.auth import firebase_user_authenticated
from project.routes.authorization import (
    assert_user_owns_tournament,
    require_division_owner,
    require_division_score_access,
    require_tournament_score_access,
)
from project.routes.models import (
    DivisionLockResponse,
    DivisionLockStatus,
    DivisionPlayersResponse,
    DivisionResponse,
    DivisionsResponse,
    DivisionTeamsResponse,
    IndividualsMembershipsResponse,
    SuccessResponse,
    TournamentResultsResponse,
    TournamentScoreOverviewResponse,
)
from project.sql.bracket_cells import (
    sql_division_is_locked,
    sql_ensure_division_unlocked,
)
from project.sql.divisions import (
    create_division,
    division_has_members,
    get_divisions_for_tournament,
    lock_division_prefix,
    sql_attach_players_to_division,
    sql_attach_teams_to_division,
    sql_delete_division,
    sql_detach_players_from_division,
    sql_detach_teams_from_division,
    sql_division_name_exists,
    sql_division_prefix_exists,
    sql_find_individuals_attach_conflicts,
    sql_get_players_for_division,
    sql_get_teams_for_division,
    sql_list_individuals_memberships,
    sql_update_division,
    sql_update_division_description,
)
from project.sql.player_codes import sql_assign_missing_division_player_codes
from project.sql.results import sql_get_tournament_results
from project.sql.schedule_timetable import lock_schedule, update_division_blocks
from project.sql.score_overview import sql_get_score_overview
from project.utils.id_types import DivisionId, TournamentId

router = APIRouter()

DUPLICATE_DIVISION_NAME_DETAIL = (
    "A division with this name already exists in this tournament. Division names must be unique."
)
DUPLICATE_DIVISION_PREFIX_DETAIL = (
    "A division with this prefix already exists in this tournament. Prefixes must be unique."
)


def _individuals_attach_conflict_detail(
    conflicts: list[IndividualsPlayerMembership],
) -> str:
    seen: set[int] = set()
    parts: list[str] = []
    for m in conflicts:
        if m.player_id in seen:
            continue
        seen.add(m.player_id)
        parts.append(f"{m.player_name} ({m.division_name})")
    names = ", ".join(parts)
    return (
        "These players are already in another individuals division and cannot be "
        f"added here when player codes / prefixes are involved: {names}."
    )


async def _ensure_unique_division_identity(
    tournament_id: TournamentId,
    *,
    name: str,
    prefix: str | None,
    exclude_division_id: DivisionId | None = None,
) -> None:
    cleaned_name = name.strip()
    cleaned_prefix = prefix.strip() if prefix and prefix.strip() else None

    if await sql_division_name_exists(
        tournament_id,
        cleaned_name,
        exclude_division_id=exclude_division_id,
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=DUPLICATE_DIVISION_NAME_DETAIL,
        )

    if cleaned_prefix and await sql_division_prefix_exists(
        tournament_id,
        cleaned_prefix,
        exclude_division_id=exclude_division_id,
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=DUPLICATE_DIVISION_PREFIX_DETAIL,
        )


@router.get(
    "/tournaments/{tournament_id}/score-overview",
    response_model=TournamentScoreOverviewResponse,
    response_model_exclude_unset=True,
)
async def get_tournament_score_overview(
    tournament_id: TournamentId,
    _: Tournament = Depends(require_tournament_score_access),
) -> TournamentScoreOverviewResponse:
    return TournamentScoreOverviewResponse(
        data=await sql_get_score_overview(tournament_id, include_groups=True)
    )


@router.get("/tournaments/{tournament_id}/divisions", response_model=DivisionsResponse)
async def list_divisions_for_tournament(
    tournament_id: TournamentId,
    _: Tournament = Depends(require_tournament_score_access),
) -> DivisionsResponse:
    items = await get_divisions_for_tournament(tournament_id)
    return DivisionsResponse(data=items)


@router.get("/tournaments/{tournament_id}/results", response_model=TournamentResultsResponse)
async def get_tournament_results(
    tournament_id: TournamentId,
    _: Tournament = Depends(require_tournament_score_access),
) -> TournamentResultsResponse:
    return TournamentResultsResponse(data=await sql_get_tournament_results(tournament_id))


@router.get(
    "/tournaments/{tournament_id}/individuals-memberships",
    response_model=IndividualsMembershipsResponse,
)
async def list_individuals_memberships(
    tournament_id: TournamentId,
    _: Tournament = Depends(require_tournament_score_access),
) -> IndividualsMembershipsResponse:
    items = await sql_list_individuals_memberships(tournament_id)
    return IndividualsMembershipsResponse(data=items)


@router.post("/divisions", response_model=DivisionResponse)
async def create_new_division(
    body: DivisionCreateBody,
    user: UserPublic = Depends(firebase_user_authenticated),
) -> DivisionResponse:
    await assert_user_owns_tournament(user, body.tournament_id)
    await _ensure_unique_division_identity(
        body.tournament_id,
        name=body.name,
        prefix=body.prefix,
    )
    try:
        created = await create_division(body)
    except asyncpg.exceptions.UniqueViolationError as exc:
        constraint = (exc.as_dict() or {}).get("constraint_name") or ""
        detail = (
            DUPLICATE_DIVISION_PREFIX_DETAIL
            if "prefix" in constraint
            else DUPLICATE_DIVISION_NAME_DETAIL
        )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=detail,
        ) from exc
    return DivisionResponse(data=created)


@router.put("/divisions/{division_id}", response_model=DivisionResponse)
async def update_division(
    division_id: DivisionId,
    body: DivisionUpdateBody,
    division: Division = Depends(require_division_owner),
) -> DivisionResponse:
    await _ensure_unique_division_identity(
        division.tournament_id,
        name=body.name,
        prefix=body.prefix,
        exclude_division_id=division_id,
    )
    try:
        async with database.transaction():
            if body.schedule_update is not None:
                await lock_schedule(division.tournament_id)
            current_prefix = await lock_division_prefix(division_id)
            if "prefix" not in body.model_fields_set:
                body.prefix = current_prefix
            if body.prefix != current_prefix and await division_has_members(division_id):
                raise HTTPException(
                    409, "The prefix is locked while this division has players or teams."
                )
            updated = await sql_update_division(division_id, body)
            if updated is None:
                raise HTTPException(404, "Division not found")
            if body.schedule_update is not None:
                await update_division_blocks(
                    division.tournament_id, division_id, body.schedule_update
                )
    except asyncpg.exceptions.UniqueViolationError as exc:
        constraint = (exc.as_dict() or {}).get("constraint_name") or ""
        detail = (
            DUPLICATE_DIVISION_PREFIX_DETAIL
            if "prefix" in constraint
            else DUPLICATE_DIVISION_NAME_DETAIL
        )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=detail,
        ) from exc
    return DivisionResponse(data=updated)


@router.patch("/divisions/{division_id}/description", response_model=DivisionResponse)
async def update_division_description(
    division_id: DivisionId,
    body: DivisionDescriptionBody,
    division: Division = Depends(require_division_owner),
) -> DivisionResponse:
    name = body.name.strip() if body.name is not None else None
    if name is not None and name != division.name:
        if not name:
            raise HTTPException(status_code=422, detail="Division name is required")
        await _ensure_unique_division_identity(
            division.tournament_id, name=name, prefix=None, exclude_division_id=division_id
        )
    try:
        updated = await sql_update_division_description(division_id, body.description, name)
    except asyncpg.exceptions.UniqueViolationError as exc:
        raise HTTPException(status_code=409, detail=DUPLICATE_DIVISION_NAME_DETAIL) from exc
    if updated is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Division not found")
    return DivisionResponse(data=updated)


@router.delete("/divisions/{division_id}", response_model=SuccessResponse)
async def delete_division(
    division_id: DivisionId,
    _: Division = Depends(require_division_owner),
) -> SuccessResponse:
    await sql_delete_division(division_id)
    return SuccessResponse()


@router.get("/divisions/{division_id}/players", response_model=DivisionPlayersResponse)
async def list_division_players(
    division_id: DivisionId,
    _: Division = Depends(require_division_owner),
) -> DivisionPlayersResponse:
    players = await sql_get_players_for_division(division_id)
    return DivisionPlayersResponse(players=players)


@router.get("/divisions/{division_id}/lock", response_model=DivisionLockResponse)
async def get_division_lock_status(
    division_id: DivisionId,
    _: TournamentRole = Depends(require_division_score_access),
) -> DivisionLockResponse:
    locked = await sql_division_is_locked(division_id)
    return DivisionLockResponse(data=DivisionLockStatus(locked=locked))


@router.post("/divisions/{division_id}/players", response_model=SuccessResponse)
async def attach_players_to_division(
    division_id: DivisionId,
    body: DivisionPlayersAttachBody,
    _: Division = Depends(require_division_owner),
) -> SuccessResponse:
    async with database.transaction():
        await lock_division_prefix(division_id)
        await sql_ensure_division_unlocked(division_id)
        conflicts = await sql_find_individuals_attach_conflicts(division_id, body.player_ids)
        if conflicts:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=_individuals_attach_conflict_detail(conflicts),
            )
        await sql_attach_players_to_division(
            division_id, body.player_ids, body.bias_player_ids or []
        )
        try:
            await sql_assign_missing_division_player_codes(division_id, body.player_ids)
        except asyncpg.exceptions.UniqueViolationError as exc:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="One or more player codes are already in use in this tournament (codes must be unique per tournament).",
            ) from exc
    return SuccessResponse()


@router.delete("/divisions/{division_id}/players", response_model=SuccessResponse)
async def detach_players_from_division(
    division_id: DivisionId,
    body: DivisionPlayersDetachBody,
    _: Division = Depends(require_division_owner),
) -> SuccessResponse:
    await sql_ensure_division_unlocked(division_id)
    await sql_detach_players_from_division(division_id, body.player_ids)
    return SuccessResponse()


@router.get("/divisions/{division_id}/teams", response_model=DivisionTeamsResponse)
async def list_division_teams(
    division_id: DivisionId,
    _: Division = Depends(require_division_owner),
) -> DivisionTeamsResponse:
    teams = await sql_get_teams_for_division(division_id)
    return DivisionTeamsResponse(teams=teams)


@router.post("/divisions/{division_id}/teams", response_model=SuccessResponse)
async def attach_teams_to_division(
    division_id: DivisionId,
    body: DivisionTeamsAttachBody,
    _: Division = Depends(require_division_owner),
) -> SuccessResponse:
    await sql_ensure_division_unlocked(division_id)
    await sql_attach_teams_to_division(division_id, body.team_ids, body.bias_team_ids or [])
    return SuccessResponse()


@router.delete("/divisions/{division_id}/teams", response_model=SuccessResponse)
async def detach_teams_from_division(
    division_id: DivisionId,
    body: DivisionTeamsDetachBody,
    _: Division = Depends(require_division_owner),
) -> SuccessResponse:
    await sql_ensure_division_unlocked(division_id)
    await sql_detach_teams_from_division(division_id, body.team_ids)
    return SuccessResponse()
