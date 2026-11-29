import asyncpg
from fastapi import APIRouter, Depends, HTTPException
from heliclockter import datetime_utc
from starlette import status

from project.database import database
from project.logic.subscriptions import check_requirement
from project.models.db.team import (
    FullTeamWithPlayers,
    Team,
    TeamBody,
    TeamInsertable,
)
from project.models.db.user import UserPublic
from project.routes.auth import firebase_user_authenticated
from project.routes.authorization import require_tournament_owner
from project.routes.models import (
    PaginatedTeams,
    SingleTeamResponse,
    SuccessResponse,
    TeamsWithPlayersResponse,
)
from project.routes.util import team_dependency, team_with_players_dependency
from project.schema import players_x_teams, teams, teams_x_clubs
from project.sql.teams import (
    get_latest_team_for_tournament,
    get_team_by_id,
    get_team_count,
    get_teams_with_members,
    sql_delete_team,
    sql_team_code_exists_in_category,
)
from project.sql.validation import check_foreign_keys_belong_to_tournament
from project.utils.id_types import ClubId, PlayerId, TeamId, TournamentId
from project.utils.types import assert_some

router = APIRouter(dependencies=[Depends(require_tournament_owner)])


async def replace_team_clubs(team_id: TeamId, club_ids: list[ClubId]) -> None:
    await database.execute(
        query=teams_x_clubs.delete().where(teams_x_clubs.c.team_id == team_id),
    )
    if club_ids:
        await database.execute(
            query="""
            INSERT INTO teams_x_clubs (team_id, club_id)
            SELECT :team_id, club_id
            FROM UNNEST((:club_ids)::bigint[]) AS club_id
            """,
            values={"team_id": team_id, "club_ids": [int(club_id) for club_id in club_ids]},
        )
    await database.execute(
        query="UPDATE teams SET club_id = :club_id WHERE id = :team_id",
        values={"team_id": team_id, "club_id": club_ids[0] if club_ids else None},
    )


def _position_to_enum(value: str) -> str | None:
    if not value:
        return None
    return value.upper()  # "Senpo" -> "SENPO"


DUPLICATE_TEAM_POSITION_DETAIL = "Each position can only be assigned to one player on a team."


def _assert_unique_team_positions(
    player_ids: set[PlayerId],
    positions: dict[PlayerId, str] | None,
) -> dict[PlayerId, str | None]:
    """Resolve positions and reject duplicates before any DB write."""
    resolved: dict[PlayerId, str | None] = {}
    seen_positions: set[str] = set()
    for player_id in player_ids:
        pos = None
        if positions and player_id in positions:
            pos = _position_to_enum(positions[player_id])
        if pos is not None:
            if pos in seen_positions:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=DUPLICATE_TEAM_POSITION_DETAIL,
                )
            seen_positions.add(pos)
        resolved[player_id] = pos
    return resolved


async def update_team_members(
    team_id: TeamId,
    tournament_id: TournamentId,
    player_ids: set[PlayerId],
    positions: dict[PlayerId, str] | None = None,
) -> None:
    resolved = _assert_unique_team_positions(player_ids, positions)
    member_ids = list(resolved.keys())
    member_positions = [resolved[player_id] for player_id in member_ids]

    # Replace membership in full so re-saves do not insert duplicate rows.
    await database.execute(
        query=players_x_teams.delete().where(players_x_teams.c.team_id == team_id),
    )
    if member_ids:
        await database.execute(
            query="""
            INSERT INTO players_x_teams (team_id, player_id, position)
            SELECT :team_id, member.player_id, member.position::player_position_type
            FROM UNNEST((:player_ids)::bigint[], (:positions)::text[])
                AS member(player_id, position)
            """,
            values={
                "team_id": team_id,
                "player_ids": [int(player_id) for player_id in member_ids],
                "positions": member_positions,
            },
        )


@router.get("/tournaments/{tournament_id}/teams", response_model=TeamsWithPlayersResponse)
async def get_teams(
    tournament_id: TournamentId,
    _: UserPublic = Depends(firebase_user_authenticated),
) -> TeamsWithPlayersResponse:
    return TeamsWithPlayersResponse(
        data=PaginatedTeams(
            teams=await get_teams_with_members(tournament_id),
            count=await get_team_count(tournament_id),
        )
    )


DUPLICATE_TEAM_NAME_DETAIL = (
    "A team with this name already exists in this category. "
    "Team names must be unique within each category."
)


@router.put("/tournaments/{tournament_id}/teams/{team_id}", response_model=SingleTeamResponse)
async def update_team_by_id(
    tournament_id: TournamentId,
    team_body: TeamBody,
    _: UserPublic = Depends(firebase_user_authenticated),
    team: Team = Depends(team_dependency),
) -> SingleTeamResponse:
    await check_foreign_keys_belong_to_tournament(team_body, tournament_id)

    code = team_body.code.strip()
    if await sql_team_code_exists_in_category(
        tournament_id,
        team_body.category_id,
        code,
        exclude_team_id=team.id,
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=DUPLICATE_TEAM_NAME_DETAIL,
        )

    values = team_body.model_dump(exclude={"player_ids", "positions", "club_ids"})
    values["code"] = code
    try:
        await database.execute(
            query=teams.update().where(
                (teams.c.id == team.id) & (teams.c.tournament_id == tournament_id)
            ),
            values=values,
        )
    except asyncpg.exceptions.UniqueViolationError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=DUPLICATE_TEAM_NAME_DETAIL,
        ) from exc
    await replace_team_clubs(team.id, team_body.resolved_club_ids())

    positions_by_id = (
        {PlayerId(int(k)): v for k, v in (team_body.positions or {}).items()}
        if team_body.positions
        else None
    )
    await update_team_members(
        team.id,
        tournament_id,
        set(team_body.player_ids),
        positions=positions_by_id,
    )

    return SingleTeamResponse(data=assert_some(await get_team_by_id(team.id, tournament_id)))


@router.delete("/tournaments/{tournament_id}/teams/{team_id}", response_model=SuccessResponse)
async def delete_team(
    tournament_id: TournamentId,
    _: UserPublic = Depends(firebase_user_authenticated),
    team: FullTeamWithPlayers = Depends(team_with_players_dependency),
) -> SuccessResponse:
    await sql_delete_team(tournament_id, team.id)
    return SuccessResponse()


@router.post("/tournaments/{tournament_id}/teams", response_model=SingleTeamResponse)
async def create_team(
    team_to_insert: TeamBody,
    tournament_id: TournamentId,
    user: UserPublic = Depends(firebase_user_authenticated),
) -> SingleTeamResponse:
    await check_foreign_keys_belong_to_tournament(team_to_insert, tournament_id)

    existing_teams = await get_teams_with_members(tournament_id)
    check_requirement(existing_teams, user, "max_teams")

    code = team_to_insert.code.strip()
    if await sql_team_code_exists_in_category(
        tournament_id,
        team_to_insert.category_id,
        code,
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=DUPLICATE_TEAM_NAME_DETAIL,
        )

    player_ids_set = set(team_to_insert.player_ids)
    positions_by_id = (
        {PlayerId(int(k)): v for k, v in (team_to_insert.positions or {}).items()}
        if team_to_insert.positions
        else None
    )
    # Validate before insert so a position conflict does not leave an orphan team.
    _assert_unique_team_positions(player_ids_set, positions_by_id)

    now = datetime_utc.now()
    insert_values = team_to_insert.model_dump(exclude={"player_ids", "positions", "club_ids"})
    insert_values["code"] = code
    insertable = TeamInsertable(
        **insert_values,
        created=now,
        updated=now,
        tournament_id=tournament_id,
    )
    try:
        await database.execute(query=teams.insert(), values=insertable.model_dump())
    except asyncpg.exceptions.UniqueViolationError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=DUPLICATE_TEAM_NAME_DETAIL,
        ) from exc
    team_result = await get_latest_team_for_tournament(tournament_id)
    if team_result is None:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Team was created but could not be read back",
        )

    await replace_team_clubs(team_result.id, team_to_insert.resolved_club_ids())

    if player_ids_set:
        await update_team_members(
            team_result.id, tournament_id, player_ids_set, positions=positions_by_id
        )

    return SingleTeamResponse(data=assert_some(await get_team_by_id(team_result.id, tournament_id)))
