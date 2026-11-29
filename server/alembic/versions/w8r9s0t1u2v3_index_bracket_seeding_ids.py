"""index bracket seeding lookups by player and team

Revision ID: w8r9s0t1u2v3
Revises: v7q8r9s0t1u2
Create Date: 2026-11-28

Match directory and assignment queries filter players_x_brackets by player_id
and teams_x_brackets by team_id. Those columns were not indexed; the existing
indexes lead with bracket_id.
"""

from typing import Sequence, Union

from alembic import op


revision: str = "w8r9s0t1u2v3"
down_revision: Union[str, None] = "v7q8r9s0t1u2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_index(
        "ix_players_x_brackets_player_id",
        "players_x_brackets",
        ["player_id"],
    )
    op.create_index(
        "ix_teams_x_brackets_team_id",
        "teams_x_brackets",
        ["team_id"],
    )


def downgrade() -> None:
    op.drop_index("ix_teams_x_brackets_team_id", table_name="teams_x_brackets")
    op.drop_index("ix_players_x_brackets_player_id", table_name="players_x_brackets")
