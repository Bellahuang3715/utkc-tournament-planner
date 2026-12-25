from __future__ import annotations

from heliclockter import datetime_utc

from project.logic.dashboard_access import new_dashboard_preview_token
from project.models.db.tournament import TournamentBody
from project.sql.tournaments import sql_create_tournament
from project.utils.id_types import UserId


async def setup_demo_account(user_id: UserId) -> None:
    tournament = TournamentBody(
        name="Demo Tournament",
        organizer="UofT",
        start_time=datetime_utc.future(hours=1),
        dashboard_public=False,
        dashboard_endpoint="demo-tournament",
        auto_assign_courts=True,
    )
    await sql_create_tournament(
        tournament,
        creator_id=user_id,
        dashboard_preview_token=new_dashboard_preview_token(),
    )
