import json

from project.database import database
from project.models.db.division import (
    DivisionGroupScore,
    DivisionType,
    TournamentDivisionScoreOverview,
)
from project.sql.brackets import FINALS_BRACKET_TITLE
from project.utils.id_types import DivisionId, TournamentId


async def sql_get_score_overview(
    tournament_id: TournamentId, *, include_groups: bool = False
) -> list[TournamentDivisionScoreOverview]:
    # Match computeBracketScoreStatus on the detail pages. Seeds alone do not
    # start a group, and filling the champion slot takes precedence over scores.
    # btrim needs an explicit set of whitespace characters to ignore blank scores.
    # The authenticated overview includes group metadata and status.
    group_metadata = ', b."index", b.title' if include_groups else ""
    group_columns = (
        ', f."index", f.title, f.num_players, f.completed_matches' if include_groups else ""
    )
    group_summary = (
        """
            , COALESCE(
                json_agg(
                    json_build_object(
                        'id', bracket_id,
                        'index', "index",
                        'title', title,
                        'num_players', num_players,
                        'completed_matches', completed_matches,
                        'match_count', GREATEST(num_players - 1, 0),
                        'status', CASE progress
                            WHEN 2 THEN 'completed'
                            WHEN 1 THEN 'in_progress'
                            ELSE 'not_started'
                        END
                    ) ORDER BY "index", bracket_id
                ) FILTER (WHERE bracket_id IS NOT NULL),
                '[]'::json
            )::text AS groups
        """
        if include_groups
        else ""
    )
    rows = await database.fetch_all(
        rf"""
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
                ) AS has_progress,
                COUNT(*) FILTER (
                    WHERE p.slot_idx >= b.num_players AND p.player_id IS NOT NULL
                ) AS completed_matches{group_metadata}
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
                bool_or(t.slot_idx >= b.num_players AND t.team_id IS NOT NULL),
                COUNT(*) FILTER (
                    WHERE t.slot_idx >= b.num_players AND t.team_id IS NOT NULL
                ) AS completed_matches{group_metadata}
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
                END AS progress{group_columns}
            FROM divisions d
            LEFT JOIN bracket_flags f ON f.division_id = d.id
            WHERE d.tournament_id = :tournament_id
        )
        SELECT id, name, count(bracket_id) AS group_count,
            count(bracket_id) FILTER (WHERE progress = 2) AS completed_group_count,
            CASE
                WHEN min(progress) = 2 THEN 'completed'
                WHEN max(progress) > 0 THEN 'in_progress'
                ELSE 'not_started'
            END AS status{group_summary}
        FROM group_progress
        GROUP BY id, name
        ORDER BY name ASC, id ASC
        """,
        {"tournament_id": tournament_id, "finals": FINALS_BRACKET_TITLE},
    )
    overview = []
    for row in rows:
        data = dict(row._mapping)
        if include_groups:
            data["groups"] = json.loads(data["groups"])
        overview.append(TournamentDivisionScoreOverview.model_validate(data))
    return overview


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
            bool_or(t.slot_idx >= b.num_players AND t.team_id IS NOT NULL) AS has_progress,
            COUNT(*) FILTER (
                WHERE t.slot_idx >= b.num_players AND t.team_id IS NOT NULL
            ) AS completed_matches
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
            ) AS has_progress,
            COUNT(*) FILTER (
                WHERE p.slot_idx >= b.num_players AND p.player_id IS NOT NULL
            ) AS completed_matches
        """
        cells = "LEFT JOIN player_bracket_cells p ON p.bracket_id = b.id"

    rows = await database.fetch_all(
        f"""
        SELECT id, "index", title, num_players, completed_matches,
            GREATEST(num_players - 1, 0) AS match_count,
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
