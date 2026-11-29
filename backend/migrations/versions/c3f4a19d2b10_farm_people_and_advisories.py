"""Add optional people JSON column on farms for farmers, family members, and extension workers.

Revision ID: c3f4a19d2b10
Revises: b781a2d9e034
Create Date: 2026-11-29
"""

from alembic import op
import sqlalchemy as sa


revision = "c3f4a19d2b10"
down_revision = "b781a2d9e034"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("farms", sa.Column("people", sa.JSON(), nullable=True))


def downgrade() -> None:
    op.drop_column("farms", "people")
