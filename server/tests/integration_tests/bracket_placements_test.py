from project.logic.bracket_placements import (
    champion_slot_index,
    placements_from_slot_occupants,
)
from project.models.db.division import DivisionType


def test_champion_slot_is_last_expanded_slot() -> None:
    assert champion_slot_index(2) == 2
    assert champion_slot_index(4) == 6
    assert champion_slot_index(5) == 8


def test_incomplete_bracket_has_no_placements() -> None:
    assert placements_from_slot_occupants(4, {0: 1, 1: 2, 4: 1}, DivisionType.INDIVIDUALS) == []


def test_four_player_individuals_places() -> None:
    occupants = {0: 11, 1: 12, 2: 13, 3: 14, 4: 11, 5: 13, 6: 11}
    assert placements_from_slot_occupants(4, occupants, DivisionType.INDIVIDUALS) == [
        (1, 11),
        (2, 13),
        (3, 12),
        (3, 14),
    ]


def test_size_five_maps_differ_for_teams() -> None:
    individuals = {0: 1, 1: 2, 2: 3, 3: 4, 4: 5, 5: 1, 6: 3, 7: 1, 8: 1}
    teams = {0: 1, 1: 2, 2: 3, 3: 4, 4: 5, 5: 1, 6: 1, 7: 3, 8: 1}
    assert placements_from_slot_occupants(5, individuals, DivisionType.INDIVIDUALS)[0] == (1, 1)
    assert placements_from_slot_occupants(5, teams, DivisionType.TEAMS)[0] == (1, 1)
    individual_seconds = [
        entity_id
        for place, entity_id in placements_from_slot_occupants(
            5, individuals, DivisionType.INDIVIDUALS
        )
        if place == 2
    ]
    team_seconds = [
        entity_id
        for place, entity_id in placements_from_slot_occupants(5, teams, DivisionType.TEAMS)
        if place == 2
    ]
    assert individual_seconds == [3]
    assert team_seconds == [3]
