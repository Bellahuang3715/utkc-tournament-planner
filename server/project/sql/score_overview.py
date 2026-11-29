from project.database import database
from project.models.db.division import (
    DivisionGroupScore,
    DivisionScoreOverview,
    DivisionType,
)
from project.sql.brackets import FINALS_BRACKET_TITLE
from project.utils.id_types import DivisionId, TournamentId


async def sql_get_score_overview(tournament_id: TournamentId) -> list[DivisionScoreOverview]:
    # Match computeBracketScoreStatus on the detail pages. Seeds alone do not
    # start a group, and filling the champion slot takes precedence over scores.
    # Cell flags are aggregated per bracket before they join divisions, so a
    # poll does not regex-scan every cell in the tournament.
    # E'...' strips the same characters as JS trim / POSIX [[:space:]]. Plain
    # btrim() only removes the space character, so a tab-only score would look filled.
    rows = await database.fetch_all(
        r"""
        WITH bracket_flags AS (
            SELECT
                b.id AS bracket_id,
                b.division_id,
                b.num_players,
                bool_or(
                    p.slot_idx = (2 * b.num_players - 2) AND p.player_id IS NOT NULL
                ) AS has_champion,
                bool_or(
                    btrim(COALESCE(p.score, ''), E' \t\n\r\f\v') <> ''
                    OR (p.slot_idx >= b.num_players AND p.player_id IS NOT NULL)
                ) AS has_progress
            FROM brackets b
            JOIN divisions d
              ON d.id = b.division_id
             AND d.division_type = 'INDIVIDUALS'
            LEFT JOIN player_bracket_cells p ON p.bracket_id = b.id
            WHERE d.tournament_id = :tournament_id
              AND b.title IS DISTINCT FROM :finals
            GROUP BY b.id, b.division_id, b.num_players

            UNION ALL

            SELECT
                b.id,
                b.division_id,
                b.num_players,
                bool_or(
                    t.slot_idx = (2 * b.num_players - 2) AND t.team_id IS NOT NULL
                ),
                bool_or(t.slot_idx >= b.num_players AND t.team_id IS NOT NULL)
            FROM brackets b
            JOIN divisions d
              ON d.id = b.division_id
             AND d.division_type = 'TEAMS'
            LEFT JOIN team_bracket_cells t ON t.bracket_id = b.id
            WHERE d.tournament_id = :tournament_id
              AND b.title IS DISTINCT FROM :finals
            GROUP BY b.id, b.division_id, b.num_players
        ),
        group_progress AS (
            SELECT
                d.id,
                d.name,
                f.bracket_id,
                CASE
                    WHEN f.bracket_id IS NULL THEN NULL
                    WHEN f.num_players < 2 THEN 0
                    WHEN f.has_champion THEN 2
                    WHEN f.has_progress THEN 1
                    ELSE 0
                END AS progress
            FROM divisions d
            LEFT JOIN bracket_flags f ON f.division_id = d.id
            WHERE d.tournament_id = :tournament_id
        )
        SELECT id, name, count(bracket_id) AS group_count,
            CASE
                WHEN min(progress) = 2 THEN 'completed'
                WHEN max(progress) > 0 THEN 'in_progress'
                ELSE 'not_started'
            END AS status
        FROM group_progress
        GROUP BY id, name
        ORDER BY name ASC, id ASC
        """,
        {"tournament_id": tournament_id, "finals": FINALS_BRACKET_TITLE},
    )
    return [DivisionScoreOverview.model_validate(dict(row._mapping)) for row in rows]


async def sql_get_division_group_scores(
    division_id: DivisionId,
    division_type: DivisionType,
) -> list[DivisionGroupScore]:
    """Per-group status for one division. Finals are omitted, same as the overview."""
    if division_type == DivisionType.TEAMS:
        progress = """
            bool_or(
                t.slot_idx = (2 * b.num_players - 2) AND t.team_id IS NOT NULL
            ) AS has_champion,
            bool_or(t.slot_idx >= b.num_players AND t.team_id IS NOT NULL) AS has_progress
        """
        cells = "LEFT JOIN team_bracket_cells t ON t.bracket_id = b.id"
    else:
        progress = r"""
            bool_or(
                p.slot_idx = (2 * b.num_players - 2) AND p.player_id IS NOT NULL
            ) AS has_champion,
            bool_or(
                btrim(COALESCE(p.score, ''), E' \t\n\r\f\v') <> ''
                OR (p.slot_idx >= b.num_players AND p.player_id IS NOT NULL)
            ) AS has_progress
        """
        cells = "LEFT JOIN player_bracket_cells p ON p.bracket_id = b.id"

    rows = await database.fetch_all(
        f"""
        SELECT id, "index", title, num_players,
            CASE
                WHEN num_players < 2 THEN 'not_started'
                WHEN has_champion THEN 'completed'
                WHEN has_progress THEN 'in_progress'
                ELSE 'not_started'
            END AS status
        FROM (
            SELECT
                b.id,
                b."index",
                b.title,
                b.num_players,
                {progress}
            FROM brackets b
            {cells}
            WHERE b.division_id = :division_id
              AND b.title IS DISTINCT FROM :finals
            GROUP BY b.id, b."index", b.title, b.num_players
        ) groups
        ORDER BY "index" ASC, id ASC
        """,
        {"division_id": division_id, "finals": FINALS_BRACKET_TITLE},
    )
    return [DivisionGroupScore.model_validate(dict(row._mapping)) for row in rows]
