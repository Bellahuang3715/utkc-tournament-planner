"""Make club names and abbreviations unique per owner.

Revision ID: x9s0t1u2v3w4
Revises: w8r9s0t1u2v3
Create Date: 2026-11-28
"""

import sqlalchemy as sa

from alembic import op

revision = "x9s0t1u2v3w4"
down_revision = "w8r9s0t1u2v3"
branch_labels = None
depends_on = None


def _rename_duplicate_values(column: str) -> None:
    connection = op.get_bind()
    duplicates = connection.execute(
        sa.text(
            f"""
            SELECT id, creator_id, value
            FROM (
                SELECT id, creator_id, btrim({column}) AS value,
                       row_number() OVER (
                           PARTITION BY creator_id, lower(btrim({column})) ORDER BY id
                       ) AS row_number
                FROM clubs
            ) AS ranked
            WHERE row_number > 1
            ORDER BY id
            """
        )
    ).all()
    value_exists = sa.text(
        f"""
        SELECT EXISTS (
            SELECT 1 FROM clubs
            WHERE creator_id = :creator_id AND lower(btrim({column})) = lower(:value)
        )
        """
    )
    update_value = sa.text(f"UPDATE clubs SET {column} = :value WHERE id = :id")

    for club_id, creator_id, value in duplicates:
        # Keep the oldest club's value and skip suffixes that are already in use.
        suffix = 2
        candidate = f"{value} ({suffix})".strip()
        while connection.scalar(value_exists, {"creator_id": creator_id, "value": candidate}):
            suffix += 1
            candidate = f"{value} ({suffix})".strip()
        connection.execute(update_value, {"id": club_id, "value": candidate})


def upgrade() -> None:
    op.execute("LOCK TABLE clubs IN SHARE ROW EXCLUSIVE MODE")
    for column in ("name", "abbreviation"):
        _rename_duplicate_values(column)
        op.create_index(
            f"uq_clubs_creator_{column}",
            "clubs",
            ["creator_id", sa.text(f"lower(btrim({column}))")],
            unique=True,
        )


def downgrade() -> None:
    op.drop_index("uq_clubs_creator_abbreviation", table_name="clubs")
    op.drop_index("uq_clubs_creator_name", table_name="clubs")
