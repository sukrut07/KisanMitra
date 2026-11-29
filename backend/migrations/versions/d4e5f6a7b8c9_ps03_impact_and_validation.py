"""Add PS 03 impact measurement, farmer comprehension, calendar tracking, and expert validation columns.

Revision ID: d4e5f6a7b8c9
Revises: c3f4a19d2b10
Create Date: 2026-11-29
"""

from alembic import op
import sqlalchemy as sa


revision = "d4e5f6a7b8c9"
down_revision = "c3f4a19d2b10"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("cases", sa.Column("validation_status", sa.String(length=24), nullable=True))
    op.add_column("cases", sa.Column("validation_notes", sa.Text(), nullable=True))
    op.add_column("cases", sa.Column("supporting_sources", sa.Text(), nullable=True))
    op.add_column("cases", sa.Column("reviewed_at", sa.Integer(), nullable=True))

    op.add_column("actions", sa.Column("original_due", sa.Date(), nullable=True))
    op.add_column("actions", sa.Column("status", sa.String(length=24), nullable=True, server_default="pending"))
    op.add_column("actions", sa.Column("status_reason", sa.Text(), nullable=True, server_default=""))
    op.add_column("actions", sa.Column("completed_at", sa.Integer(), nullable=True))

    op.create_table(
        "advisory_events",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("farm_id", sa.Integer(), sa.ForeignKey("farms.id"), nullable=False, index=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False, index=True),
        sa.Column("kind", sa.String(length=32), nullable=False),
        sa.Column("channel", sa.String(length=32), nullable=False, server_default="workspace"),
        sa.Column("locale", sa.String(length=8), nullable=False, server_default="en"),
        sa.Column("created", sa.Integer(), nullable=False),
    )

    op.create_table(
        "comprehension_responses",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("farm_id", sa.Integer(), sa.ForeignKey("farms.id"), nullable=False, index=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False, index=True),
        sa.Column("understood", sa.Boolean(), nullable=False),
        sa.Column("next_action_choice", sa.String(length=120), nullable=False, server_default=""),
        sa.Column("needs_repeat", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("channel", sa.String(length=24), nullable=False, server_default="text"),
        sa.Column("locale", sa.String(length=8), nullable=False, server_default="en"),
        sa.Column("created", sa.Integer(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("comprehension_responses")
    op.drop_table("advisory_events")
    op.drop_column("actions", "completed_at")
    op.drop_column("actions", "status_reason")
    op.drop_column("actions", "status")
    op.drop_column("actions", "original_due")
    op.drop_column("cases", "reviewed_at")
    op.drop_column("cases", "supporting_sources")
    op.drop_column("cases", "validation_notes")
    op.drop_column("cases", "validation_status")
