from project.database import database
from project.schema import brackets, player_bracket_cells
from project.utils.dummy_records import DUMMY_PLAYER1, DUMMY_PLAYER2, DUMMY_PLAYER3, DUMMY_PLAYER4
from project.utils.http import HTTPMethod
from tests.integration_tests.api.shared import (
    send_auth_request,
    send_request,
    send_request_with_status,
)
from tests.integration_tests.models import AuthContext
from tests.integration_tests.sql import inserted_division, inserted_player


def _player(auth_context: AuthContext, dummy: object, name: str | None = None) -> object:
    update = {
        "tournament_id": auth_context.tournament.id,
        "club_id": auth_context.club.id,
    }
    if name is not None:
        update["name"] = name
        update["data"] = {"name": name}
    return dummy.model_copy(update=update)  # type: ignore[attr-defined]


async def _complete_two_player_bracket(bracket_id: int, winner_id: int, loser_id: int) -> None:
    await database.execute(
        player_bracket_cells.insert().values(
            [
                {"bracket_id": bracket_id, "slot_idx": 0, "player_id": winner_id, "score": "M"},
                {"bracket_id": bracket_id, "slot_idx": 1, "player_id": loser_id, "score": ""},
                {"bracket_id": bracket_id, "slot_idx": 2, "player_id": winner_id, "score": ""},
            ]
        )
    )


async def test_results_from_single_group_and_finals(
    startup_and_shutdown_uvicorn_server: None, auth_context: AuthContext
) -> None:
    tournament = auth_context.tournament
    endpoint = tournament.dashboard_endpoint
    assert endpoint

    async with (
        inserted_division(tournament_id=tournament.id, name="Open", prefix=None) as singles,
        inserted_division(tournament_id=tournament.id, name="Pools", prefix=None) as pools,
        inserted_player(_player(auth_context, DUMMY_PLAYER1, "Winner One")) as p1,
        inserted_player(_player(auth_context, DUMMY_PLAYER2, "Loser Two")) as p2,
        inserted_player(_player(auth_context, DUMMY_PLAYER3, "Finalist Three")) as p3,
        inserted_player(_player(auth_context, DUMMY_PLAYER4, "Finalist Four")) as p4,
    ):
        singles_bracket = await database.execute(
            brackets.insert().values(division_id=singles.id, index=1, num_players=2)
        )
        await _complete_two_player_bracket(singles_bracket, p1.id, p2.id)

        group_a = await database.execute(
            brackets.insert().values(division_id=pools.id, index=1, num_players=2)
        )
        group_b = await database.execute(
            brackets.insert().values(division_id=pools.id, index=2, num_players=2)
        )
        finals = await database.execute(
            brackets.insert().values(division_id=pools.id, index=3, num_players=2, title="Finals")
        )
        await _complete_two_player_bracket(group_a, p3.id, p1.id)
        await _complete_two_player_bracket(group_b, p4.id, p2.id)

        pending = await send_auth_request(
            HTTPMethod.GET, f"tournaments/{tournament.id}/results", auth_context
        )
        pending_by_id = {row["id"]: row for row in pending["data"]}
        assert pending_by_id[singles.id]["placements"] == [
            {"place": 1, "name": "Winner One", "club_name": auth_context.club.name},
            {"place": 2, "name": "Loser Two", "club_name": auth_context.club.name},
        ]
        assert pending_by_id[pools.id]["placements"] == []

        await _complete_two_player_bracket(finals, p3.id, p4.id)

        organizer = await send_auth_request(
            HTTPMethod.GET, f"tournaments/{tournament.id}/results", auth_context
        )
        public = await send_request(HTTPMethod.GET, f"public/tournaments/{endpoint}/results")
        assert public == organizer

        by_id = {row["id"]: row for row in organizer["data"]}
        assert by_id[pools.id]["placements"] == [
            {"place": 1, "name": "Finalist Three", "club_name": auth_context.club.name},
            {"place": 2, "name": "Finalist Four", "club_name": auth_context.club.name},
        ]

        status, _ = await send_request_with_status(
            HTTPMethod.GET, f"tournaments/{tournament.id}/results"
        )
        assert status in (401, 403)
