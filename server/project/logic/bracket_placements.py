"""Derive 1st/2nd/3rd from expanded bracket cells.

Slot maps match tournament-brackets-ui Expanded advance wiring. Individuals and
teams share maps except for size 5.
"""

from __future__ import annotations

from project.models.db.division import DivisionType

# (destination slot, feeder slot A, feeder slot B)
AdvanceMatch = tuple[int, int, int]

INDIVIDUAL_ADVANCES: dict[int, list[AdvanceMatch]] = {
    2: [(2, 0, 1)],
    4: [(4, 0, 1), (5, 2, 3), (6, 4, 5)],
    5: [(5, 0, 1), (6, 2, 3), (7, 5, 4), (8, 7, 6)],
    6: [(6, 0, 1), (7, 2, 3), (8, 6, 4), (9, 7, 5), (10, 8, 9)],
    7: [(7, 0, 1), (8, 2, 3), (9, 4, 5), (10, 7, 8), (11, 9, 6), (12, 10, 11)],
    8: [(8, 0, 1), (9, 2, 3), (10, 4, 5), (11, 6, 7), (12, 8, 9), (13, 10, 11), (14, 12, 13)],
    9: [
        (9, 0, 1),
        (10, 2, 3),
        (11, 4, 5),
        (12, 6, 7),
        (13, 9, 8),
        (14, 10, 11),
        (15, 12, 13),
        (16, 14, 15),
    ],
    10: [
        (10, 0, 1),
        (11, 2, 3),
        (12, 4, 5),
        (13, 10, 6),
        (14, 7, 8),
        (15, 11, 9),
        (16, 12, 13),
        (17, 14, 15),
        (18, 16, 17),
    ],
    11: [
        (11, 0, 1),
        (12, 2, 3),
        (13, 4, 5),
        (14, 11, 6),
        (15, 12, 7),
        (16, 13, 8),
        (17, 9, 10),
        (18, 14, 15),
        (19, 16, 17),
        (20, 18, 19),
    ],
    12: [
        (12, 0, 1),
        (13, 2, 3),
        (14, 4, 5),
        (15, 6, 7),
        (16, 12, 8),
        (17, 13, 9),
        (18, 14, 10),
        (19, 15, 11),
        (20, 16, 17),
        (21, 18, 19),
        (22, 20, 21),
    ],
    13: [
        (13, 0, 1),
        (14, 2, 3),
        (15, 4, 5),
        (16, 6, 7),
        (17, 8, 9),
        (18, 13, 14),
        (19, 15, 10),
        (20, 16, 11),
        (21, 17, 12),
        (22, 18, 19),
        (23, 20, 21),
        (24, 22, 23),
    ],
    14: [
        (14, 0, 1),
        (15, 2, 3),
        (16, 4, 5),
        (17, 6, 7),
        (18, 8, 9),
        (19, 10, 11),
        (20, 14, 15),
        (21, 16, 12),
        (22, 17, 18),
        (23, 19, 13),
        (24, 20, 21),
        (25, 22, 23),
        (26, 24, 25),
    ],
    15: [
        (15, 0, 1),
        (16, 2, 3),
        (17, 4, 5),
        (18, 6, 7),
        (19, 8, 9),
        (20, 10, 11),
        (21, 12, 13),
        (22, 15, 16),
        (23, 17, 18),
        (24, 19, 20),
        (25, 21, 14),
        (26, 22, 23),
        (27, 24, 25),
        (28, 26, 27),
    ],
    16: [
        (16, 0, 1),
        (17, 2, 3),
        (18, 4, 5),
        (19, 6, 7),
        (20, 8, 9),
        (21, 10, 11),
        (22, 12, 13),
        (23, 14, 15),
        (24, 16, 17),
        (25, 18, 19),
        (26, 20, 21),
        (27, 22, 23),
        (28, 24, 25),
        (29, 26, 27),
        (30, 28, 29),
    ],
}

TEAM_ADVANCES: dict[int, list[AdvanceMatch]] = {
    **INDIVIDUAL_ADVANCES,
    5: [(5, 0, 1), (7, 2, 3), (6, 5, 4), (8, 6, 7)],
}


def champion_slot_index(num_players: int) -> int:
    return max(0, 2 * num_players - 2)


def advances_for(num_players: int, division_type: DivisionType | str) -> list[AdvanceMatch]:
    type_value = division_type.value if hasattr(division_type, "value") else str(division_type)
    table = TEAM_ADVANCES if type_value == DivisionType.TEAMS.value else INDIVIDUAL_ADVANCES
    return table.get(num_players, [])


def placements_from_slot_occupants(
    num_players: int,
    occupants: dict[int, int],
    division_type: DivisionType | str,
) -> list[tuple[int, int]]:
    """Return (place, entity_id) for a completed bracket.

    occupants maps slot_idx -> player_id or team_id.
    """
    champ_slot = champion_slot_index(num_players)
    champion_id = occupants.get(champ_slot)
    if champion_id is None:
        return []

    matches = advances_for(num_players, division_type)
    final = next((match for match in matches if match[0] == champ_slot), None)
    placed: list[tuple[int, int]] = [(1, champion_id)]
    seen = {champion_id}

    if final is None:
        return placed

    finalist_slots = (final[1], final[2])
    for slot in finalist_slots:
        entity_id = occupants.get(slot)
        if entity_id is not None and entity_id not in seen:
            placed.append((2, entity_id))
            seen.add(entity_id)
            break

    for dest, feeder_a, feeder_b in matches:
        if dest not in finalist_slots:
            continue
        winner_id = occupants.get(dest)
        for feeder in (feeder_a, feeder_b):
            entity_id = occupants.get(feeder)
            if entity_id is None or entity_id == winner_id or entity_id in seen:
                continue
            placed.append((3, entity_id))
            seen.add(entity_id)

    return placed
