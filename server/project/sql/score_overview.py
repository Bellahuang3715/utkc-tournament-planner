from project.database import database
from project.models.db.division import DivisionScoreOverview
from project.sql.brackets import FINALS_BRACKET_TITLE
from project.utils.id_types import TournamentId


async def sql_get_score_overview(tournament_id: TournamentId) -> list[DivisionScoreOverview]:
    # Match computeBracketScoreStatus on the detail pages. Seeds alone do not
    # start a group, and filling the champion slot takes precedence over scores.
    rows = await database.fetch_all(
        """
        WITH group_progress AS (
            SELECT d.id, d.name, b.id AS bracket_id,
                CASE
                    WHEN b.id IS NULL THEN NULL
                    WHEN b.num_players < 2 THEN 0
                    WHEN bool_or(
                        (p.slot_idx = 2 * b.num_players - 2 AND p.player_id IS NOT NULL)
                        OR (t.slot_idx = 2 * b.num_players - 2 AND t.team_id IS NOT NULL)
                    ) THEN 2
                    WHEN bool_or(
                        p.score ~ '[^[:space:]]'
                        OR (p.slot_idx >= b.num_players AND p.player_id IS NOT NULL)
                        OR (t.slot_idx >= b.num_players AND t.team_id IS NOT NULL)
                    ) THEN 1
                    ELSE 0
                END AS progress
            FROM divisions d
            LEFT JOIN brackets b ON b.division_id = d.id AND b.title IS DISTINCT FROM :finals
            LEFT JOIN player_bracket_cells p
                ON p.bracket_id = b.id AND d.division_type = 'INDIVIDUALS'
            LEFT JOIN team_bracket_cells t
                ON t.bracket_id = b.id AND d.division_type = 'TEAMS'
            WHERE d.tournament_id = :tournament_id
            GROUP BY d.id, d.name, b.id, b.num_players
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
