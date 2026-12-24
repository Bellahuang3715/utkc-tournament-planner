from project.database import database
from project.models.db.division import (
    Division,
    DivisionCreateBody,
    DivisionType,
    DivisionUpdateBody,
    IndividualsPlayerMembership,
    PlayerMatchAssignment,
    PlayerMatchDirectoryEntry,
)
from project.models.db.player import PlayerInDivision
from project.models.db.team import TeamInDivision
from project.utils.id_types import DivisionId, TournamentId


def _normalize_division_prefix(prefix: str | None) -> str | None:
    if prefix is None:
        return None
    trimmed = prefix.strip()
    if not trimmed:
        return None
    # API bodies already validate via DivisionCreate/UpdateBody; keep storage
    # comparisons case-insensitive by uppercasing letters.
    return trimmed.upper() if trimmed.isalpha() and len(trimmed) == 1 else trimmed


async def sql_division_name_exists(
    tournament_id: TournamentId,
    name: str,
    *,
    exclude_division_id: DivisionId | None = None,
) -> bool:
    # Avoid `:param IS NULL` — asyncpg cannot infer the type of a NULL-only bind param.
    if exclude_division_id is None:
        query = """
            SELECT 1
            FROM divisions
            WHERE tournament_id = :tournament_id
              AND name = :name
            LIMIT 1
        """
        values = {"tournament_id": tournament_id, "name": name}
    else:
        query = """
            SELECT 1
            FROM divisions
            WHERE tournament_id = :tournament_id
              AND name = :name
              AND id <> :exclude_division_id
            LIMIT 1
        """
        values = {
            "tournament_id": tournament_id,
            "name": name,
            "exclude_division_id": exclude_division_id,
        }
    row = await database.fetch_one(query=query, values=values)
    return row is not None


async def sql_division_prefix_exists(
    tournament_id: TournamentId,
    prefix: str,
    *,
    exclude_division_id: DivisionId | None = None,
) -> bool:
    # Avoid `:param IS NULL` — asyncpg cannot infer the type of a NULL-only bind param.
    if exclude_division_id is None:
        query = """
            SELECT 1
            FROM divisions
            WHERE tournament_id = :tournament_id
              AND prefix = :prefix
            LIMIT 1
        """
        values = {"tournament_id": tournament_id, "prefix": prefix}
    else:
        query = """
            SELECT 1
            FROM divisions
            WHERE tournament_id = :tournament_id
              AND prefix = :prefix
              AND id <> :exclude_division_id
            LIMIT 1
        """
        values = {
            "tournament_id": tournament_id,
            "prefix": prefix,
            "exclude_division_id": exclude_division_id,
        }
    row = await database.fetch_one(query=query, values=values)
    return row is not None


async def create_division(body: DivisionCreateBody) -> Division:
    query = """
        INSERT INTO divisions (
            name, description, prefix, tournament_id, duration_mins, margin_mins, division_type, created
        )
        VALUES (
            :name, :description, :prefix, :tournament_id, :duration_mins, :margin_mins, :division_type, NOW()
        )
        RETURNING *
    """
    values = {
        "name": body.name.strip(),
        "description": (body.description or "").strip() or None,
        "prefix": _normalize_division_prefix(body.prefix),
        "tournament_id": body.tournament_id,
        "duration_mins": body.duration_mins,
        "margin_mins": body.margin_mins,
        "division_type": body.division_type.value
        if hasattr(body.division_type, "value")
        else body.division_type,
    }
    result = await database.fetch_one(query=query, values=values)
    if result is None:
        raise ValueError("Could not create division")
    return Division.model_validate(dict(result._mapping))


async def lock_division_prefix(division_id: DivisionId) -> str | None:
    return await database.fetch_val(
        "SELECT prefix FROM divisions WHERE id = :id FOR UPDATE", {"id": division_id}
    )


async def division_has_members(division_id: DivisionId) -> bool:
    return bool(
        await database.fetch_val(
            """
        SELECT EXISTS (SELECT 1 FROM players_x_divisions WHERE division_id = :id)
            OR EXISTS (SELECT 1 FROM teams_x_divisions WHERE division_id = :id)
        """,
            {"id": division_id},
        )
    )


async def sql_update_division(division_id: DivisionId, body: DivisionUpdateBody) -> Division | None:
    query = """
        UPDATE divisions
        SET
            name = :name,
            description = CASE WHEN :edit_description THEN :description ELSE description END,
            prefix = :prefix,
            duration_mins = :duration_mins,
            margin_mins = :margin_mins,
            division_type = :division_type
        WHERE id = :division_id
        RETURNING *
    """
    values = {
        "division_id": division_id,
        "name": body.name.strip(),
        "edit_description": "description" in body.model_fields_set,
        "description": (body.description or "").strip() or None,
        "prefix": _normalize_division_prefix(body.prefix),
        "duration_mins": body.duration_mins,
        "margin_mins": body.margin_mins,
        "division_type": body.division_type.value
        if hasattr(body.division_type, "value")
        else body.division_type,
    }
    result = await database.fetch_one(query=query, values=values)
    return Division.model_validate(dict(result._mapping)) if result is not None else None


async def sql_update_division_description(
    division_id: DivisionId, description: str | None, name: str | None = None
) -> Division | None:
    result = await database.fetch_one(
        query="""
            UPDATE divisions SET name = COALESCE(:name, name), description = :description
            WHERE id = :division_id RETURNING *
        """,
        values={
            "division_id": division_id,
            "name": name,
            "description": (description or "").strip() or None,
        },
    )
    return Division.model_validate(dict(result._mapping)) if result is not None else None


async def sql_delete_division(division_id: DivisionId) -> None:
    # IMPORTANT: reset player codes BEFORE deleting division,
    # because players_x_divisions will be removed by cascade.
    async with database.transaction():
        # Set code=NULL for players that are in this division
        await database.execute(
            query="""
                UPDATE players
                SET code = NULL
                WHERE id IN (
                    SELECT player_id
                    FROM players_x_divisions
                    WHERE division_id = :division_id
                )
            """,
            values={"division_id": division_id},
        )

        # Now delete the division (cascades remove brackets / players_x_divisions etc.)
        await database.execute(
            query="DELETE FROM divisions WHERE id = :division_id",
            values={"division_id": division_id},
        )


async def get_divisions_for_tournament(
    tournament_id: TournamentId,
) -> list[Division]:
    query = """
        SELECT *
        FROM divisions
        WHERE tournament_id = :tournament_id
        ORDER BY name ASC, id ASC
    """
    results = await database.fetch_all(query=query, values={"tournament_id": tournament_id})
    return [Division.model_validate(dict(r._mapping)) for r in results]


async def sql_get_division(division_id: DivisionId) -> Division | None:
    query = """
        SELECT *
        FROM divisions
        WHERE id = :division_id
    """
    result = await database.fetch_one(query=query, values={"division_id": division_id})
    return Division.model_validate(dict(result._mapping)) if result is not None else None


async def sql_get_divisions_for_player(
    tournament_id: TournamentId,
    player_id: int,
) -> list[Division]:
    query = """
        SELECT d.*
        FROM divisions d
        JOIN players_x_divisions px ON px.division_id = d.id
        WHERE d.tournament_id = :tournament_id
          AND px.player_id = :player_id
        ORDER BY d.name, d.id
    """
    results = await database.fetch_all(
        query=query,
        values={"tournament_id": tournament_id, "player_id": player_id},
    )
    return [Division.model_validate(dict(r._mapping)) for r in results]


async def sql_get_match_assignments_for_player(
    tournament_id: TournamentId,
    player_id: int,
) -> list[PlayerMatchAssignment]:
    """Division + bracket/group for a player, including the scheduled court when set."""
    query = """
        SELECT
            d.id AS division_id,
            d.name AS division_name,
            b.id AS bracket_id,
            b."index" AS bracket_index,
            b.title AS bracket_title,
            court.court_id,
            court.court_name
        FROM divisions d
        JOIN players_x_divisions pxd
          ON pxd.division_id = d.id
         AND pxd.player_id = :player_id
        LEFT JOIN (
            SELECT DISTINCT
                br.division_id,
                br.id,
                br."index",
                br.title
            FROM players_x_brackets pxb
            JOIN brackets br ON br.id = pxb.bracket_id
            WHERE pxb.player_id = :player_id
              AND br.title IS DISTINCT FROM 'Finals'
        ) b ON b.division_id = d.id
        LEFT JOIN LATERAL (
            SELECT stb.court_id, c.name AS court_name
            FROM schedule_timeblocks stb
            LEFT JOIN courts c ON c.id = stb.court_id
            WHERE stb.bracket_id = b.id
            ORDER BY stb.start_time, stb.id
            LIMIT 1
        ) court ON TRUE
        WHERE d.tournament_id = :tournament_id
        ORDER BY d.name, d.id, b."index" NULLS LAST, b.id NULLS LAST
    """
    results = await database.fetch_all(
        query=query,
        values={"tournament_id": tournament_id, "player_id": player_id},
    )
    return [PlayerMatchAssignment.model_validate(dict(r._mapping)) for r in results]


async def sql_get_match_directory_for_tournament(
    tournament_id: TournamentId,
) -> list[PlayerMatchDirectoryEntry]:
    """All players with their division/group (one row per assignment)."""
    query = """
        SELECT
            p.id AS player_id,
            p.name,
            p.code,
            c.name AS club,
            d.id AS division_id,
            d.name AS division_name,
            b.id AS bracket_id,
            b."index" AS bracket_index,
            b.title AS bracket_title,
            court.court_id,
            court.court_name
        FROM players p
        JOIN clubs c ON c.id = p.club_id
        LEFT JOIN players_x_divisions pxd ON pxd.player_id = p.id
        LEFT JOIN divisions d
          ON d.id = pxd.division_id
         AND d.tournament_id = :tournament_id
        LEFT JOIN (
            SELECT DISTINCT
                pxb.player_id,
                br.division_id,
                br.id,
                br."index",
                br.title
            FROM players_x_brackets pxb
            JOIN brackets br ON br.id = pxb.bracket_id
            JOIN divisions sd ON sd.id = br.division_id
            WHERE sd.tournament_id = :tournament_id
              AND br.title IS DISTINCT FROM 'Finals'
        ) b
          ON b.player_id = p.id
         AND b.division_id = d.id
        LEFT JOIN LATERAL (
            SELECT stb.court_id, ct.name AS court_name
            FROM schedule_timeblocks stb
            LEFT JOIN courts ct ON ct.id = stb.court_id
            WHERE stb.bracket_id = b.id
            ORDER BY stb.start_time, stb.id
            LIMIT 1
        ) court ON TRUE
        WHERE p.tournament_id = :tournament_id
        ORDER BY p.name, p.id, d.name NULLS LAST, b."index" NULLS LAST
    """
    results = await database.fetch_all(
        query=query,
        values={"tournament_id": tournament_id},
    )
    return [PlayerMatchDirectoryEntry.model_validate(dict(r._mapping)) for r in results]


async def sql_get_players_for_division(division_id: DivisionId) -> list[PlayerInDivision]:
    query = """
        SELECT
            p.id,
            p.name,
            c.name AS club,
            p.code,
            (p.data->>'participant_number') AS participant_number,
            COALESCE(px.bias, FALSE) AS bias
        FROM players p
        JOIN clubs c ON c.id = p.club_id
        JOIN players_x_divisions px ON px.player_id = p.id
        WHERE px.division_id = :division_id
        ORDER BY p.name, p.id
    """
    rows = await database.fetch_all(query, {"division_id": division_id})
    return [PlayerInDivision.model_validate(dict(r._mapping)) for r in rows]


async def sql_list_individuals_memberships(
    tournament_id: TournamentId,
) -> list[IndividualsPlayerMembership]:
    query = """
        SELECT
            p.id AS player_id,
            p.name AS player_name,
            d.id AS division_id,
            d.name AS division_name,
            d.prefix
        FROM players_x_divisions px
        JOIN players p ON p.id = px.player_id
        JOIN divisions d ON d.id = px.division_id
        WHERE d.tournament_id = :tournament_id
          AND d.division_type = 'INDIVIDUALS'
        ORDER BY p.name, p.id, d.name, d.id
    """
    rows = await database.fetch_all(query=query, values={"tournament_id": tournament_id})
    return [IndividualsPlayerMembership.model_validate(dict(r._mapping)) for r in rows]


async def sql_find_individuals_attach_conflicts(
    division_id: DivisionId,
    player_ids: list[int],
) -> list[IndividualsPlayerMembership]:
    """Return other individuals memberships that block attaching these players.

    Prefixed (coded) target: player may not already be in any other individuals division.
    No-prefix target: player may not already be in a prefixed individuals division.
    """
    if not player_ids:
        return []

    target = await sql_get_division(division_id)
    if target is None:
        return []

    division_type = (
        target.division_type.value
        if hasattr(target.division_type, "value")
        else target.division_type
    )
    if division_type != DivisionType.INDIVIDUALS.value:
        return []

    target_has_prefix = _normalize_division_prefix(target.prefix) is not None

    query = """
        SELECT
            p.id AS player_id,
            p.name AS player_name,
            d.id AS division_id,
            d.name AS division_name,
            d.prefix
        FROM players_x_divisions px
        JOIN players p ON p.id = px.player_id
        JOIN divisions d ON d.id = px.division_id
        WHERE d.tournament_id = :tournament_id
          AND d.division_type = 'INDIVIDUALS'
          AND d.id <> :division_id
          AND p.id = ANY(CAST(:player_ids AS BIGINT[]))
        ORDER BY p.name, p.id, d.name, d.id
    """
    rows = await database.fetch_all(
        query=query,
        values={
            "tournament_id": target.tournament_id,
            "division_id": division_id,
            "player_ids": player_ids,
        },
    )
    memberships = [IndividualsPlayerMembership.model_validate(dict(r._mapping)) for r in rows]

    if target_has_prefix:
        return memberships

    return [m for m in memberships if _normalize_division_prefix(m.prefix) is not None]


async def sql_attach_players_to_division(
    division_id: DivisionId, player_ids: list[int], bias_player_ids: list[int] | None = None
) -> None:
    if not player_ids:
        return
    insert_q = """
        INSERT INTO players_x_divisions (player_id, division_id)
        SELECT pid, :division_id
        FROM UNNEST(CAST(:player_ids AS BIGINT[])) AS t(pid)
        ON CONFLICT (player_id, division_id) DO NOTHING
    """
    await database.execute(
        query=insert_q, values={"division_id": division_id, "player_ids": player_ids}
    )

    if bias_player_ids:
        update_q = """
            UPDATE players_x_divisions
            SET bias = TRUE
            WHERE division_id = :division_id
              AND player_id = ANY(CAST(:bias_player_ids AS BIGINT[]))
        """
        await database.execute(
            query=update_q,
            values={"division_id": division_id, "bias_player_ids": bias_player_ids},
        )


async def sql_detach_players_from_division(
    division_id: DivisionId,
    player_ids: list[int],
) -> None:
    if not player_ids:
        return
    query = """
        DELETE FROM players_x_divisions
        WHERE division_id = :division_id
          AND player_id = ANY(CAST(:player_ids AS BIGINT[]))
    """
    await database.execute(
        query=query,
        values={"division_id": division_id, "player_ids": player_ids},
    )


async def sql_get_teams_for_division(division_id: DivisionId) -> list[TeamInDivision]:
    query = """
        SELECT
            t.id,
            t.code,
            COALESCE(club_agg.names, c.name, '') AS club,
            COALESCE(tc.name, '') AS category,
            COALESCE(tc.color, '') AS category_color,
            COALESCE(txd.bias, FALSE) AS bias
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
        JOIN teams_x_divisions txd ON txd.team_id = t.id
        WHERE txd.division_id = :division_id
        ORDER BY t.code, t.id
    """
    rows = await database.fetch_all(query, {"division_id": division_id})
    return [TeamInDivision.model_validate(dict(r._mapping)) for r in rows]


async def sql_attach_teams_to_division(
    division_id: DivisionId,
    team_ids: list[int],
    bias_team_ids: list[int] | None = None,
) -> None:
    if not team_ids:
        return
    insert_q = """
        INSERT INTO teams_x_divisions (team_id, division_id)
        SELECT tid, :division_id
        FROM UNNEST(CAST(:team_ids AS BIGINT[])) AS t(tid)
        ON CONFLICT (team_id, division_id) DO NOTHING
    """
    await database.execute(
        query=insert_q, values={"division_id": division_id, "team_ids": team_ids}
    )

    if bias_team_ids:
        update_q = """
            UPDATE teams_x_divisions
            SET bias = TRUE
            WHERE division_id = :division_id
              AND team_id = ANY(CAST(:bias_team_ids AS BIGINT[]))
        """
        await database.execute(
            query=update_q,
            values={"division_id": division_id, "bias_team_ids": bias_team_ids},
        )


async def sql_detach_teams_from_division(
    division_id: DivisionId,
    team_ids: list[int],
) -> None:
    if not team_ids:
        return
    query = """
        DELETE FROM teams_x_divisions
        WHERE division_id = :division_id
          AND team_id = ANY(CAST(:team_ids AS BIGINT[]))
    """
    await database.execute(
        query=query,
        values={"division_id": division_id, "team_ids": team_ids},
    )
