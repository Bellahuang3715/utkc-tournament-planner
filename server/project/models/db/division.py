from enum import Enum as PyEnum
from typing import Any, Literal, Optional

from heliclockter import datetime_utc
from pydantic import ConfigDict, Field, field_validator

from project.models.db.schedule_timetable import DivisionScheduleUpdate
from project.models.db.shared import BaseModelORM
from project.utils.id_types import DivisionId, TournamentId


class DivisionType(str, PyEnum):
    INDIVIDUALS = "INDIVIDUALS"
    TEAMS = "TEAMS"


def _normalize_single_char_prefix(value: str | None) -> str | None:
    if value is None:
        return None
    trimmed = value.strip()
    if not trimmed:
        return None
    if len(trimmed) > 1:
        raise ValueError("Prefix must be a single character")
    if not trimmed.isalpha():
        raise ValueError("Prefix must be a letter (A–Z)")
    return trimmed.upper()


# Row shape as stored (includes server-managed timestamps)
class DivisionInsertable(BaseModelORM):
    name: str
    description: str | None = None
    prefix: Optional[str] = None
    tournament_id: TournamentId
    duration_mins: int
    margin_mins: int
    division_type: DivisionType
    created: datetime_utc


class Division(DivisionInsertable):
    id: DivisionId


class DivisionScoreOverview(BaseModelORM):
    id: DivisionId
    name: str
    group_count: int
    completed_group_count: int = 0
    status: Literal["not_started", "in_progress", "completed"]


class DivisionGroupScore(BaseModelORM):
    id: int
    index: int
    title: Optional[str] = None
    num_players: int
    status: Literal["not_started", "in_progress", "completed"]
    completed_matches: int = 0
    match_count: int = 0


def _score_overview_schema(schema: dict[str, Any]) -> None:
    # Override the generator's required-field default for scorekeeper responses.
    schema["required"] = [field for field in schema["required"] if field != "groups"]


class TournamentDivisionScoreOverview(DivisionScoreOverview):
    model_config = ConfigDict(json_schema_extra=_score_overview_schema)

    groups: list[DivisionGroupScore] = Field(
        default_factory=list, description="Included for organizers."
    )


class DivisionScoreGroups(BaseModelORM):
    id: DivisionId
    name: str
    division_type: DivisionType
    groups: list[DivisionGroupScore]


# Request bodies
class DivisionCreateBody(BaseModelORM):
    name: str
    description: str | None = None
    prefix: Optional[str] = None
    tournament_id: TournamentId
    duration_mins: int
    margin_mins: int
    division_type: DivisionType

    @field_validator("prefix")
    @classmethod
    def validate_prefix(cls, value: str | None) -> str | None:
        return _normalize_single_char_prefix(value)


class DivisionUpdateBody(BaseModelORM):
    name: str = Field(min_length=1, pattern=r"\S")
    description: str | None = None
    prefix: Optional[str] = None
    duration_mins: int = Field(ge=1)
    margin_mins: int = Field(ge=0)
    schedule_update: DivisionScheduleUpdate | None = None
    division_type: DivisionType

    @field_validator("prefix")
    @classmethod
    def validate_prefix(cls, value: str | None) -> str | None:
        return _normalize_single_char_prefix(value)


class DivisionDescriptionBody(BaseModelORM):
    name: str | None = None
    description: str | None


class DivisionPlayersAttachBody(BaseModelORM):
    player_ids: list[int]
    bias_player_ids: list[int] | None = None


class IndividualsPlayerMembership(BaseModelORM):
    """One individuals-division membership for a player in a tournament."""

    player_id: int
    player_name: str
    division_id: DivisionId
    division_name: str
    prefix: Optional[str] = None


class DivisionPlayersDetachBody(BaseModelORM):
    player_ids: list[int]


class DivisionTeamsAttachBody(BaseModelORM):
    team_ids: list[int]
    bias_team_ids: list[int] | None = None


class DivisionTeamsDetachBody(BaseModelORM):
    team_ids: list[int]


class PlayerMatchAssignment(BaseModelORM):
    """One division/group placement for a participant."""

    division_id: DivisionId
    division_name: str
    bracket_id: int | None = None
    bracket_index: int | None = None
    bracket_title: str | None = None
    court_id: int | None = None
    court_name: str | None = None


class PlayerMatchDirectoryEntry(BaseModelORM):
    """Searchable participant match row for the public /matches page."""

    player_id: int
    name: str
    code: str | None = None
    club: str | None = None
    division_id: DivisionId | None = None
    division_name: str | None = None
    bracket_id: int | None = None
    bracket_index: int | None = None
    bracket_title: str | None = None
    court_id: int | None = None
    court_name: str | None = None


class DivisionPlacement(BaseModelORM):
    place: int
    name: str
    club_name: str | None = None


class DivisionResults(BaseModelORM):
    id: DivisionId
    name: str
    division_type: DivisionType
    placements: list[DivisionPlacement]
