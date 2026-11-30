"""Add an optional description to divisions.

Revision ID: y0t1u2v3w4x5
Revises: x9s0t1u2v3w4
Create Date: 2026-11-29
"""

import sqlalchemy as sa

from alembic import op

revision = "y0t1u2v3w4x5"
down_revision = "x9s0t1u2v3w4"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("divisions", sa.Column("description", sa.String(), nullable=True))


def downgrade() -> None:
    op.drop_column("divisions", "description")
