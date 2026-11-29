import logging

import asyncpg  # type: ignore[import-untyped]
from fastapi import APIRouter, Depends, HTTPException
from starlette import status

from project.database import database
from project.models.db.player import PlayerBody, PlayerCodesBody
from project.models.db.user import UserPublic
from project.routes.auth import firebase_user_authenticated
from project.routes.authorization import require_tournament_owner
from project.routes.models import (
    CreatePlayerResponse,
    PaginatedPlayers,
    PlayersResponse,
    SinglePlayerResponse,
    SuccessResponse,
)
from project.schema import players
from project.sql.players import (
    get_all_players_in_tournament,
    get_player_by_id,
    get_player_count,
    insert_player,
    sql_delete_player,
)
from project.utils.id_types import PlayerId, TournamentId
from project.utils.types import assert_some

router = APIRouter(dependencies=[Depends(require_tournament_owner)])


@router.get("/tournaments/{tournament_id}/players", response_model=PlayersResponse)
async def get_players(
    tournament_id: TournamentId,
    not_in_team: bool = False,
    _: UserPublic = Depends(firebase_user_authenticated),
) -> PlayersResponse:
    return PlayersResponse(
        data=PaginatedPlayers(
            players=await get_all_players_in_tournament(tournament_id, not_in_team=not_in_team),
            count=await get_player_count(tournament_id, not_in_team=not_in_team),
        )
    )


@router.post("/tournaments/{tournament_id}/players", response_model=CreatePlayerResponse)
async def create_single_player(
    player_body: PlayerBody,
    tournament_id: TournamentId,
    user: UserPublic = Depends(firebase_user_authenticated),
) -> CreatePlayerResponse:
    # existing_players = await get_all_players_in_tournament(tournament_id)
    # check_requirement(existing_players, user, "max_players")
    player_id = await insert_player(player_body, tournament_id)
    return CreatePlayerResponse(id=player_id)


@router.delete("/tournaments/{tournament_id}/players/{player_id}", response_model=SuccessResponse)
async def delete_player(
    tournament_id: TournamentId,
    player_id: PlayerId,
    _: UserPublic = Depends(firebase_user_authenticated),
) -> SuccessResponse:
    await sql_delete_player(tournament_id, player_id)
    return SuccessResponse()


logger = logging.getLogger(__name__)


@router.put("/tournaments/{tournament_id}/players/codes", response_model=SuccessResponse)
async def update_player_codes(
    tournament_id: TournamentId,
    body: PlayerCodesBody,
    _: UserPublic = Depends(firebase_user_authenticated),
) -> SuccessResponse:
    try:
        if body.codes:
            async with database.transaction():
                await database.execute(
                    query="""
                    UPDATE players AS p
                    SET code = v.code
                    FROM UNNEST((:player_ids)::bigint[], (:codes)::text[])
                        AS v(player_id, code)
                    WHERE p.id = v.player_id
                      AND p.tournament_id = :tournament_id
                    """,
                    values={
                        "player_ids": [int(item.player_id) for item in body.codes],
                        "codes": [item.code for item in body.codes],
                        "tournament_id": tournament_id,
                    },
                )
    except asyncpg.exceptions.UniqueViolationError as exc:
        logger.warning("Player codes update: unique violation %s", exc)
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="One or more player codes are already in use in this tournament (codes must be unique per tournament).",
        ) from exc
    except Exception as exc:
        logger.exception("Player codes update failed: %s", exc)
        raise

    return SuccessResponse()


@router.put("/tournaments/{tournament_id}/players/{player_id}", response_model=SinglePlayerResponse)
async def update_player_by_id(
    tournament_id: TournamentId,
    player_id: PlayerId,
    player_body: PlayerBody,
    _: UserPublic = Depends(firebase_user_authenticated),
) -> SinglePlayerResponse:
    await database.execute(
        query=players.update().where(
            (players.c.id == player_id) & (players.c.tournament_id == tournament_id)
        ),
        values=player_body.model_dump(),
    )
    return SinglePlayerResponse(data=assert_some(await get_player_by_id(player_id, tournament_id)))
