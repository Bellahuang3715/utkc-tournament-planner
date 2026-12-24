from project.database import database
from project.models.db.division import DivisionType
from project.models.db.team import TeamInsertable
from project.schema import (
    brackets,
    player_bracket_cells,
    players_x_brackets,
    schedule_timeblocks,
    team_bracket_cells,
)
from project.utils.dummy_records import (
    DUMMY_COURT1,
    DUMMY_MOCK_TIME,
    DUMMY_PLAYER1,
    DUMMY_PLAYER2,
    DUMMY_PLAYER3,
    DUMMY_PLAYER4,
    DUMMY_PLAYER5,
    DUMMY_TOURNAMENT,
)
from project.utils.http import HTTPMethod
from tests.integration_tests.api.shared import (
    send_auth_request,
    send_request,
    send_request_with_status,
)
from tests.integration_tests.models import AuthContext
from tests.integration_tests.sql import (
    attach_player_to_division,
    inserted_court,
    inserted_division,
    inserted_player,
    inserted_team,
    inserted_team_category,
    inserted_tournament,
)


def _player(auth_context: AuthContext, dummy: object) -> object:
    return dummy.model_copy(  # type: ignore[attr-defined]
        update={
            "tournament_id": auth_context.tournament.id,
            "club_id": auth_context.club.id,
        }
    )


async def test_public_score_overview(
    startup_and_shutdown_uvicorn_server: None, auth_context: AuthContext
) -> None:
    tournament = auth_context.tournament
    path = f"public/tournaments/{tournament.dashboard_endpoint}/score-overview"

    async with (
        inserted_division(tournament_id=tournament.id, name="Empty", prefix=None) as empty,
        inserted_division(tournament_id=tournament.id, name="Singles", prefix=None) as singles,
        inserted_division(
            tournament_id=tournament.id, name="Teams", prefix=None, division_type=DivisionType.TEAMS
        ) as team_division,
        inserted_player(_player(auth_context, DUMMY_PLAYER1)) as player,
        inserted_team_category(tournament.id) as category,
        inserted_team(
            TeamInsertable(
                code="Overview Team",
                category_id=category.id,
                tournament_id=tournament.id,
                created=DUMMY_MOCK_TIME,
                updated=DUMMY_MOCK_TIME,
            )
        ) as team,
    ):
        group = await database.execute(
            brackets.insert().values(division_id=singles.id, index=3, num_players=2)
        )
        finals = await database.execute(
            brackets.insert().values(division_id=singles.id, index=2, num_players=2, title="Finals")
        )
        team_group = await database.execute(
            brackets.insert().values(division_id=team_division.id, index=1, num_players=2)
        )
        await database.execute(
            player_bracket_cells.insert().values(
                [
                    {"bracket_id": group, "slot_idx": 0, "player_id": player.id, "score": " \t"},
                    {"bracket_id": finals, "slot_idx": 2, "player_id": player.id, "score": ""},
                ]
            )
        )
        await database.execute(
            team_bracket_cells.insert().values(bracket_id=team_group, slot_idx=2, team_id=team.id)
        )

        response = await send_request(HTTPMethod.GET, path)
        division_ids = {empty.id, singles.id, team_division.id}
        assert [row for row in response["data"] if row["id"] in division_ids] == [
            {
                "id": empty.id,
                "name": "Empty",
                "group_count": 0,
                "completed_group_count": 0,
                "status": "not_started",
            },
            {
                "id": singles.id,
                "name": "Singles",
                "group_count": 1,
                "completed_group_count": 0,
                "status": "not_started",
            },
            {
                "id": team_division.id,
                "name": "Teams",
                "group_count": 1,
                "completed_group_count": 1,
                "status": "completed",
            },
        ]

        await database.execute(
            player_bracket_cells.update()
            .where(player_bracket_cells.c.bracket_id == group)
            .values(score="M")
        )
        unstarted_group = await database.execute(
            brackets.insert().values(division_id=singles.id, index=1, num_players=2)
        )
        completed_group = await database.execute(
            brackets.insert().values(division_id=singles.id, index=3, num_players=2, title="Pool C")
        )
        await database.execute(
            player_bracket_cells.insert().values(
                bracket_id=completed_group, slot_idx=2, player_id=player.id, score=""
            )
        )
        response = await send_request(HTTPMethod.GET, path)
        assert next(row for row in response["data"] if row["id"] == singles.id) == {
            "id": singles.id,
            "name": "Singles",
            "group_count": 3,
            "completed_group_count": 1,
            "status": "in_progress",
        }

        auth_path = f"tournaments/{tournament.id}/score-overview"
        assert (await send_request_with_status(HTTPMethod.GET, auth_path))[0] in (401, 403)
        authed = await send_auth_request(HTTPMethod.GET, auth_path, auth_context)
        organizer_rows = [row for row in authed["data"] if row["id"] in division_ids]
        assert [
            {key: value for key, value in row.items() if key != "groups"} for row in organizer_rows
        ] == [row for row in response["data"] if row["id"] in division_ids]
        empty_overview, singles_overview, team_overview = organizer_rows
        assert empty_overview["groups"] == []

        rotated = await send_auth_request(
            HTTPMethod.POST, f"tournaments/{tournament.id}/scorekeeper-token", auth_context
        )
        scorekeeper_overview = await send_request(
            HTTPMethod.GET, auth_path, headers={"X-Scorekeeper-Token": rotated["scorekeeper_token"]}
        )
        assert scorekeeper_overview == authed

        singles_groups = await send_request(
            HTTPMethod.GET,
            f"public/tournaments/{tournament.dashboard_endpoint}/divisions/{singles.id}/score-groups",
        )
        assert singles_groups["data"]["name"] == "Singles"
        assert singles_groups["data"]["division_type"] == "INDIVIDUALS"
        assert singles_overview["groups"] == singles_groups["data"]["groups"]
        assert [(row["id"], row["status"]) for row in singles_overview["groups"]] == [
            (unstarted_group, "not_started"),
            (group, "in_progress"),
            (completed_group, "completed"),
        ]
        assert [
            (row["completed_matches"], row["match_count"]) for row in singles_overview["groups"]
        ] == [
            (0, 1),
            (0, 1),
            (1, 1),
        ]
        assert singles_overview["groups"][-1]["title"] == "Pool C"

        team_groups = await send_request(
            HTTPMethod.GET,
            f"public/tournaments/{tournament.dashboard_endpoint}/divisions/{team_division.id}/score-groups",
        )
        assert [row["status"] for row in team_groups["data"]["groups"]] == ["completed"]
        assert team_groups["data"]["groups"][0]["completed_matches"] == 1
        assert team_groups["data"]["groups"][0]["match_count"] == 1
        assert team_overview["groups"] == team_groups["data"]["groups"]

        bracket_view = await send_request(
            HTTPMethod.GET,
            f"public/tournaments/{tournament.dashboard_endpoint}/divisions/{singles.id}/bracket-view",
        )
        assert bracket_view["data"]["division_type"] == "INDIVIDUALS"
        assert {row.get("title") for row in bracket_view["data"]["brackets"]} == {
            None,
            "Finals",
            "Pool C",
        }


async def test_private_score_overview_requires_preview_token(
    startup_and_shutdown_uvicorn_server: None, auth_context: AuthContext
) -> None:
    async with inserted_tournament(
        DUMMY_TOURNAMENT.model_copy(
            update={
                "creator_id": auth_context.user.id,
                "dashboard_endpoint": "private-score-overview",
                "dashboard_public": False,
                "dashboard_preview_token": "test-score-preview",
            }
        )
    ):
        path = "public/tournaments/private-score-overview/score-overview"
        assert (await send_request_with_status(HTTPMethod.GET, path))[0] == 403
        assert (await send_request_with_status(HTTPMethod.GET, f"{path}?preview=invalid"))[0] == 403
        assert await send_request_with_status(
            HTTPMethod.GET, f"{path}?preview=test-score-preview"
        ) == (200, {"data": []})


async def test_public_list_divisions(
    startup_and_shutdown_uvicorn_server: None, auth_context: AuthContext
) -> None:
    endpoint = auth_context.tournament.dashboard_endpoint
    assert endpoint

    async with inserted_division(
        tournament_id=auth_context.tournament.id,
        name="Public Div",
        prefix=None,
    ) as division:
        response = await send_request(
            HTTPMethod.GET,
            f"public/tournaments/{endpoint}/divisions",
        )
        assert "data" in response
        assert any(row["id"] == division.id for row in response["data"])


async def test_public_players_readable_without_auth(
    startup_and_shutdown_uvicorn_server: None, auth_context: AuthContext
) -> None:
    endpoint = auth_context.tournament.dashboard_endpoint
    private_fields = {"email": "registration@example.org", "paid": True}
    dummy = DUMMY_PLAYER1.model_copy(
        update={
            "tournament_id": auth_context.tournament.id,
            "club_id": auth_context.club.id,
            "data": {"rank": "1D", **private_fields},
        }
    )
    async with inserted_player(dummy) as player:
        status, public = await send_request_with_status(
            HTTPMethod.GET, f"public/tournaments/{endpoint}/players"
        )
        assert status == 200
        public_player = next(row for row in public["data"]["players"] if row["id"] == player.id)
        assert public_player["name"] == player.name
        assert public_player["data"] == {"rank": "1D"}

        status, private = await send_request_with_status(
            HTTPMethod.GET,
            f"tournaments/{auth_context.tournament.id}/players",
            headers=auth_context.headers,
        )
        assert status == 200
        private_player = next(row for row in private["data"]["players"] if row["id"] == player.id)
        assert private_player["data"] == {"rank": "1D", **private_fields}


async def test_public_cannot_mutate_divisions(
    startup_and_shutdown_uvicorn_server: None, auth_context: AuthContext
) -> None:
    """Organizer write endpoints still require auth (public prefix is read-only)."""
    status, response = await send_request_with_status(
        HTTPMethod.POST,
        "divisions",
        json={
            "name": "Hacker Div",
            "tournament_id": auth_context.tournament.id,
            "duration_mins": 5,
            "margin_mins": 1,
            "division_type": "INDIVIDUALS",
        },
    )
    assert status in (401, 403)
    assert "detail" in response


async def test_public_brackets_and_cells_readable_without_auth(
    startup_and_shutdown_uvicorn_server: None, auth_context: AuthContext
) -> None:
    endpoint = auth_context.tournament.dashboard_endpoint
    assert endpoint
    dummies = [
        DUMMY_PLAYER1,
        DUMMY_PLAYER2,
        DUMMY_PLAYER3,
        DUMMY_PLAYER4,
        DUMMY_PLAYER5,
    ]
    async with inserted_division(
        tournament_id=auth_context.tournament.id,
        name="Public Bracket Div",
        prefix=None,
    ) as division:
        async with inserted_player(_player(auth_context, dummies[0])) as p0:
            async with inserted_player(_player(auth_context, dummies[1])) as p1:
                async with inserted_player(_player(auth_context, dummies[2])) as p2:
                    async with inserted_player(_player(auth_context, dummies[3])) as p3:
                        async with inserted_player(_player(auth_context, dummies[4])) as p4:
                            players = [p0, p1, p2, p3, p4]
                            for p in players:
                                await attach_player_to_division(p.id, division.id)

                            create_res = await send_request(
                                HTTPMethod.POST,
                                f"divisions/{division.id}/brackets",
                                json={
                                    "brackets": [
                                        {
                                            "index": 1,
                                            "num_players": 5,
                                            "title": "Group 1",
                                            "players": [
                                                {"player_id": p.id, "bracket_idx": i}
                                                for i, p in enumerate(players)
                                            ],
                                        }
                                    ]
                                },
                                headers=auth_context.headers,
                            )
                            bracket_id = create_res["data"][0]["id"]

                            await send_request(
                                HTTPMethod.PUT,
                                f"divisions/{division.id}/bracket-cells",
                                json={
                                    "brackets": [
                                        {
                                            "bracket_id": bracket_id,
                                            "cells": [
                                                {
                                                    "slot_idx": 0,
                                                    "player_id": p0.id,
                                                    "score": "M",
                                                }
                                            ],
                                        }
                                    ]
                                },
                                headers=auth_context.headers,
                            )

                            public_brackets = await send_request(
                                HTTPMethod.GET,
                                f"public/tournaments/{endpoint}/divisions/{division.id}/brackets",
                            )
                            assert any(b["id"] == bracket_id for b in public_brackets["data"])

                            public_cells = await send_request(
                                HTTPMethod.GET,
                                (
                                    f"public/tournaments/{endpoint}/divisions/"
                                    f"{division.id}/bracket-cells"
                                ),
                            )
                            assert any(
                                cell.get("bracket_id") == bracket_id
                                and (cell.get("score") or "").strip() == "M"
                                for cell in public_cells["data"]
                            )

                            # Mutate still requires auth (no public write path).
                            status, _ = await send_request_with_status(
                                HTTPMethod.PUT,
                                f"divisions/{division.id}/bracket-cells",
                                json={
                                    "brackets": [
                                        {
                                            "bracket_id": bracket_id,
                                            "cells": [
                                                {
                                                    "slot_idx": 0,
                                                    "player_id": p0.id,
                                                    "score": "K",
                                                }
                                            ],
                                        }
                                    ]
                                },
                            )
                            assert status in (401, 403)


async def test_public_match_directory_readable_without_auth(
    startup_and_shutdown_uvicorn_server: None, auth_context: AuthContext
) -> None:
    endpoint = auth_context.tournament.dashboard_endpoint
    assert endpoint

    async with (
        inserted_division(
            tournament_id=auth_context.tournament.id,
            name="Directory Div",
            prefix=None,
        ) as division,
        inserted_player(_player(auth_context, DUMMY_PLAYER1)) as player,
    ):
        await attach_player_to_division(player.id, division.id)
        group = await database.execute(
            brackets.insert().values(division_id=division.id, index=1, num_players=2)
        )
        finals = await database.execute(
            brackets.insert().values(
                division_id=division.id, index=2, num_players=2, title="Finals"
            )
        )
        await database.execute(
            players_x_brackets.insert().values(
                [
                    {"player_id": player.id, "bracket_id": group, "bracket_idx": 0},
                    {"player_id": player.id, "bracket_id": finals, "bracket_idx": 0},
                ]
            )
        )

        response = await send_request(
            HTTPMethod.GET,
            f"public/tournaments/{endpoint}/match-directory",
        )
        rows = [
            row
            for row in response["data"]
            if row["player_id"] == player.id and row["division_id"] == division.id
        ]
        assert rows == [
            {
                "player_id": player.id,
                "name": player.name,
                "code": None,
                "club": auth_context.club.name,
                "division_id": division.id,
                "division_name": division.name,
                "bracket_id": group,
                "bracket_index": 1,
                "bracket_title": None,
                "court_id": None,
                "court_name": None,
            }
        ]


async def test_public_match_directory_includes_scheduled_court_name(
    startup_and_shutdown_uvicorn_server: None, auth_context: AuthContext
) -> None:
    endpoint = auth_context.tournament.dashboard_endpoint
    assert endpoint

    async with (
        inserted_division(
            tournament_id=auth_context.tournament.id,
            name="Court Div",
            prefix=None,
        ) as division,
        inserted_player(_player(auth_context, DUMMY_PLAYER1)) as player,
        inserted_court(
            DUMMY_COURT1.model_copy(update={"tournament_id": auth_context.tournament.id})
        ) as court,
    ):
        await attach_player_to_division(player.id, division.id)
        group = await database.execute(
            brackets.insert().values(division_id=division.id, index=1, num_players=2)
        )
        await database.execute(
            players_x_brackets.insert().values(player_id=player.id, bracket_id=group, bracket_idx=0)
        )
        await database.execute(
            schedule_timeblocks.insert().values(
                tournament_id=auth_context.tournament.id,
                court_id=court.id,
                start_time=DUMMY_MOCK_TIME,
                duration_mins=30,
                kind="division",
                label="Court Div-1",
                division_id=division.id,
                bracket_id=group,
            )
        )

        response = await send_request(
            HTTPMethod.GET,
            f"public/tournaments/{endpoint}/match-directory",
        )
        rows = [
            row
            for row in response["data"]
            if row["player_id"] == player.id and row["division_id"] == division.id
        ]
        assert len(rows) == 1
        assert rows[0]["court_id"] == court.id
        assert rows[0]["court_name"] == court.name


async def test_public_schedule_timetable_readable_without_auth(
    startup_and_shutdown_uvicorn_server: None, auth_context: AuthContext
) -> None:
    endpoint = auth_context.tournament.dashboard_endpoint
    assert endpoint

    response = await send_request(
        HTTPMethod.GET,
        f"public/tournaments/{endpoint}/schedule_timetable",
    )
    assert "data" in response
    assert "placements" in response["data"]
    assert "custom_blocks" in response["data"]
    assert isinstance(response["data"]["placements"], list)
    assert isinstance(response["data"]["custom_blocks"], list)
