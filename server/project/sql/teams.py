from typing import cast

from project.database import database
from project.models.db.team import FullTeamWithPlayers, Team
from project.utils.id_types import TeamCategoryId, TeamId, TournamentId
from project.utils.types import dict_without_none


async def get_teams_by_id(team_ids: set[TeamId], tournament_id: TournamentId) -> list[Team]:
    if len(team_ids) < 1:
        return []

    query = """
        SELECT
            t.id,
            t.code,
            t.club_id,
            t.category_id,
            tc.name AS category,
            tc.color AS category_color,
            t.created,
            t.updated,
            t.tournament_id,
            t.wins,
            COALESCE(club_agg.names, c.name) AS club
        FROM teams t
        LEFT JOIN clubs c ON c.id = t.club_id
        LEFT JOIN teams_category tc ON tc.id = t.category_id
        LEFT JOIN (
            SELECT
                txc.team_id,
                string_agg(clubs.name, ', ' ORDER BY clubs.name) AS names
            FROM teams_x_clubs txc
            JOIN clubs ON clubs.id = txc.club_id
            GROUP BY txc.team_id
        ) club_agg ON club_agg.team_id = t.id
        WHERE t.id = ANY(:team_ids)
        AND t.tournament_id = :tournament_id
    """
    result = await database.fetch_all(
        query=query, values={"team_ids": list(team_ids), "tournament_id": tournament_id}
    )
    return [Team.model_validate(team) for team in result]


async def get_team_by_id(team_id: TeamId, tournament_id: TournamentId) -> Team | None:
    result = await get_teams_by_id({team_id}, tournament_id)
    return result[0] if len(result) > 0 else None


async def get_latest_team_for_tournament(tournament_id: TournamentId) -> Team | None:
    """Return the most recently inserted team (by id) for the tournament."""
    query = """
        SELECT
            t.id,
            t.code,
            t.club_id,
            t.category_id,
            tc.name AS category,
            tc.color AS category_color,
            t.created,
            t.updated,
            t.tournament_id,
            t.wins,
            COALESCE(club_agg.names, c.name) AS club
        FROM teams t
        LEFT JOIN clubs c ON c.id = t.club_id
        LEFT JOIN teams_category tc ON tc.id = t.category_id
        LEFT JOIN (
            SELECT
                txc.team_id,
                string_agg(clubs.name, ', ' ORDER BY clubs.name) AS names
            FROM teams_x_clubs txc
            JOIN clubs ON clubs.id = txc.club_id
            GROUP BY txc.team_id
        ) club_agg ON club_agg.team_id = t.id
        WHERE t.tournament_id = :tournament_id
        ORDER BY t.id DESC
        LIMIT 1
    """
    row = await database.fetch_one(query=query, values={"tournament_id": tournament_id})
    return Team.model_validate(row) if row else None


async def get_teams_with_members(
    tournament_id: TournamentId,
    *,
    team_id: TeamId | None = None,
) -> list[FullTeamWithPlayers]:
    team_id_filter = "AND teams.id = :team_id" if team_id is not None else ""
    query = f"""
        SELECT
            teams.id,
            teams.code,
            teams.club_id,
            teams.category_id,
            MAX(tc.name) AS category,
            MAX(tc.color) AS category_color,
            teams.created,
            teams.updated,
            teams.tournament_id,
            teams.wins,
            COALESCE(MAX(club_agg.names), MAX(c.name)) AS club,
            COALESCE(
                MAX(club_agg.club_ids),
                CASE
                    WHEN teams.club_id IS NULL THEN ARRAY[]::bigint[]
                    ELSE ARRAY[teams.club_id]
                END
            ) AS club_ids,
            COALESCE(
                (
                    SELECT json_agg(
                        json_build_object(
                            'id', p.id,
                            'tournament_id', p.tournament_id,
                            'name', p.name,
                            'club_id', p.club_id,
                            'club', pc.name,
                            'club_abbreviation', pc.abbreviation,
                            'code', p.code,
                            'created', p.created,
                            'wins', p.wins,
                            'data', p.data,
                            'position', pt.position
                        )
                        ORDER BY p.name
                    )
                    FROM players_x_teams pt
                    JOIN players p ON p.id = pt.player_id
                    LEFT JOIN clubs pc ON pc.id = p.club_id
                    WHERE pt.team_id = teams.id
                ),
                '[]'::json
            ) AS players
        FROM teams
        LEFT JOIN clubs c ON c.id = teams.club_id
        LEFT JOIN teams_category tc ON tc.id = teams.category_id
        LEFT JOIN (
            SELECT
                txc.team_id,
                string_agg(clubs.name, ', ' ORDER BY clubs.name) AS names,
                array_agg(txc.club_id ORDER BY txc.club_id) AS club_ids
            FROM teams_x_clubs txc
            JOIN clubs ON clubs.id = txc.club_id
            GROUP BY txc.team_id
        ) club_agg ON club_agg.team_id = teams.id
        WHERE teams.tournament_id = :tournament_id
        {team_id_filter}
        GROUP BY teams.id
        """
    values = dict_without_none(
        {
            "tournament_id": tournament_id,
            "team_id": team_id,
        }
    )
    result = await database.fetch_all(query=query, values=values)
    return [FullTeamWithPlayers.model_validate(x) for x in result]


async def get_team_count(tournament_id: TournamentId) -> int:
    query = """
        SELECT count(*)
        FROM teams
        WHERE teams.tournament_id = :tournament_id
        """
    values = dict_without_none({"tournament_id": tournament_id})
    return cast(int, await database.fetch_val(query=query, values=values))


async def sql_team_code_exists_in_category(
    tournament_id: TournamentId,
    category_id: TeamCategoryId,
    code: str,
    *,
    exclude_team_id: TeamId | None = None,
) -> bool:
    """True if another team in this tournament+category already uses this code (case-insensitive)."""
    # Avoid `:param IS NULL` — asyncpg cannot infer the type of a NULL-only bind param.
    if exclude_team_id is None:
        query = """
            SELECT 1
            FROM teams
            WHERE tournament_id = :tournament_id
              AND category_id = :category_id
              AND LOWER(TRIM(code)) = LOWER(TRIM(:code))
            LIMIT 1
        """
        values = {
            "tournament_id": tournament_id,
            "category_id": category_id,
            "code": code,
        }
    else:
        query = """
            SELECT 1
            FROM teams
            WHERE tournament_id = :tournament_id
              AND category_id = :category_id
              AND LOWER(TRIM(code)) = LOWER(TRIM(:code))
              AND id <> :exclude_team_id
            LIMIT 1
        """
        values = {
            "tournament_id": tournament_id,
            "category_id": category_id,
            "code": code,
            "exclude_team_id": exclude_team_id,
        }
    row = await database.fetch_one(query=query, values=values)
    return row is not None


async def sql_delete_team(tournament_id: TournamentId, team_id: TeamId) -> None:
    query = "DELETE FROM teams WHERE id = :team_id AND tournament_id = :tournament_id"
    await database.fetch_one(
        query=query, values={"team_id": team_id, "tournament_id": tournament_id}
    )


async def sql_delete_teams_of_tournament(tournament_id: TournamentId) -> None:
    query = "DELETE FROM teams WHERE tournament_id = :tournament_id"
    await database.fetch_one(query=query, values={"tournament_id": tournament_id})
