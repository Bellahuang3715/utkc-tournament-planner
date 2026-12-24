from collections import defaultdict

from project.database import database
from project.logic.bracket_placements import placements_from_slot_occupants
from project.models.db.division import DivisionPlacement, DivisionResults, DivisionType
from project.sql.brackets import FINALS_BRACKET_TITLE
from project.utils.id_types import TournamentId


async def sql_get_tournament_results(tournament_id: TournamentId) -> list[DivisionResults]:
    divisions = await database.fetch_all(
        """
        SELECT id, name, division_type
        FROM divisions
        WHERE tournament_id = :tournament_id
        ORDER BY name ASC, id ASC
        """,
        {"tournament_id": tournament_id},
    )
    if not divisions:
        return []

    brackets = await database.fetch_all(
        """
        SELECT b.id, b.division_id, b.num_players, b.title
        FROM brackets b
        JOIN divisions d ON d.id = b.division_id
        WHERE d.tournament_id = :tournament_id
        ORDER BY b.division_id, b."index", b.id
        """,
        {"tournament_id": tournament_id},
    )
    brackets_by_division: dict[int, list[dict]] = defaultdict(list)
    for row in brackets:
        brackets_by_division[int(row["division_id"])].append(dict(row))

    player_cells = await database.fetch_all(
        """
        SELECT bc.bracket_id, bc.slot_idx, bc.player_id
        FROM player_bracket_cells bc
        JOIN brackets b ON b.id = bc.bracket_id
        JOIN divisions d ON d.id = b.division_id
        WHERE d.tournament_id = :tournament_id
          AND bc.player_id IS NOT NULL
        """,
        {"tournament_id": tournament_id},
    )
    team_cells = await database.fetch_all(
        """
        SELECT bc.bracket_id, bc.slot_idx, bc.team_id
        FROM team_bracket_cells bc
        JOIN brackets b ON b.id = bc.bracket_id
        JOIN divisions d ON d.id = b.division_id
        WHERE d.tournament_id = :tournament_id
          AND bc.team_id IS NOT NULL
        """,
        {"tournament_id": tournament_id},
    )

    player_occupants: dict[int, dict[int, int]] = defaultdict(dict)
    for row in player_cells:
        player_occupants[int(row["bracket_id"])][int(row["slot_idx"])] = int(row["player_id"])
    team_occupants: dict[int, dict[int, int]] = defaultdict(dict)
    for row in team_cells:
        team_occupants[int(row["bracket_id"])][int(row["slot_idx"])] = int(row["team_id"])

    players = await database.fetch_all(
        """
        SELECT p.id, p.name, c.name AS club
        FROM players p
        JOIN clubs c ON c.id = p.club_id
        WHERE p.tournament_id = :tournament_id
        """,
        {"tournament_id": tournament_id},
    )
    teams = await database.fetch_all(
        """
        SELECT
            t.id,
            t.code AS name,
            COALESCE(club_agg.names, c.name) AS club
        FROM teams t
        LEFT JOIN clubs c ON c.id = t.club_id
        LEFT JOIN (
            SELECT
                txc.team_id,
                string_agg(clubs.name, ', ' ORDER BY clubs.name) AS names
            FROM teams_x_clubs txc
            JOIN clubs ON clubs.id = txc.club_id
            GROUP BY txc.team_id
        ) club_agg ON club_agg.team_id = t.id
        WHERE t.tournament_id = :tournament_id
        """,
        {"tournament_id": tournament_id},
    )
    player_info = {int(row["id"]): row for row in players}
    team_info = {int(row["id"]): row for row in teams}

    results: list[DivisionResults] = []
    for division in divisions:
        division_id = int(division["id"])
        division_type = DivisionType(division["division_type"])
        division_brackets = brackets_by_division.get(division_id, [])
        groups = [b for b in division_brackets if (b.get("title") or "") != FINALS_BRACKET_TITLE]
        finals = next(
            (b for b in division_brackets if (b.get("title") or "") == FINALS_BRACKET_TITLE),
            None,
        )

        result_bracket = None
        if len(groups) >= 2:
            result_bracket = finals
        elif len(groups) == 1:
            result_bracket = groups[0]
        elif finals is not None:
            result_bracket = finals

        placements: list[DivisionPlacement] = []
        if result_bracket is not None:
            occupants = (
                team_occupants.get(int(result_bracket["id"]), {})
                if division_type == DivisionType.TEAMS
                else player_occupants.get(int(result_bracket["id"]), {})
            )
            ranked = placements_from_slot_occupants(
                int(result_bracket["num_players"]),
                occupants,
                division_type,
            )
            info_lookup = team_info if division_type == DivisionType.TEAMS else player_info
            for place, entity_id in ranked:
                info = info_lookup.get(entity_id)
                if info is None:
                    continue
                placements.append(
                    DivisionPlacement(
                        place=place,
                        name=str(info["name"] or ""),
                        club_name=info["club"],
                    )
                )

        results.append(
            DivisionResults(
                id=division_id,
                name=division["name"],
                division_type=division_type,
                placements=placements,
            )
        )
    return results
