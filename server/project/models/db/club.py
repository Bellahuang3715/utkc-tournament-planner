from typing import Annotated, Optional

from heliclockter import datetime_utc
from pydantic import StringConstraints

from project.models.db.shared import BaseModelORM
from project.utils.id_types import ClubId, UserId

RequiredCountry = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class ClubInsertable(BaseModelORM):
    name: str
    abbreviation: str
    country: str = "Canada"
    representative: Optional[str] = None
    contact_email: Optional[str] = None
    created: datetime_utc
    updated: datetime_utc
    creator_id: UserId


class Club(ClubInsertable):
    id: ClubId


class ClubCreateBody(BaseModelORM):
    name: str
    abbreviation: str
    country: RequiredCountry
    representative: Optional[str] = None
    contact_email: Optional[str] = None


class ClubUpdateBody(BaseModelORM):
    name: str
    abbreviation: str
    country: RequiredCountry
    representative: Optional[str] = None
    contact_email: Optional[str] = None
