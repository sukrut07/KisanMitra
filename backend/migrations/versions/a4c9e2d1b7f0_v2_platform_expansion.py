"""v2_platform_expansion

Revision ID: a4c9e2d1b7f0
Revises: 8fb3ada19f29
Create Date: 2026-11-29 00:25:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a4c9e2d1b7f0"
down_revision: Union[str, Sequence[str], None] = "8fb3ada19f29"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema with KisanMitra 2.0 domain tables and additive columns."""
    op.add_column("actions", sa.Column("stage", sa.String(length=40), nullable=True))
    op.add_column("actions", sa.Column("details", sa.Text(), nullable=True))
    op.add_column("cases", sa.Column("priority", sa.String(length=16), nullable=True))
    op.add_column("cases", sa.Column("follow_up_requested", sa.Boolean(), nullable=True))

    op.create_table(
        "farm_alerts",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("farm_id", sa.Integer(), nullable=False),
        sa.Column("kind", sa.String(length=40), nullable=False),
        sa.Column("severity", sa.String(length=16), nullable=False),
        sa.Column("dedup_key", sa.String(length=120), nullable=False),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("payload", sa.JSON(), nullable=False),
        sa.Column("read", sa.Boolean(), nullable=False),
        sa.Column("created", sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(["farm_id"], ["farms.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("farm_id", "dedup_key", name="uq_farm_alert_dedup"),
    )
    op.create_index(op.f("ix_farm_alerts_farm_id"), "farm_alerts", ["farm_id"], unique=False)

    op.create_table(
        "calendar_revisions",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("farm_id", sa.Integer(), nullable=False),
        sa.Column("action_id", sa.Integer(), nullable=False),
        sa.Column("original_due", sa.Date(), nullable=False),
        sa.Column("updated_due", sa.Date(), nullable=False),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("evidence", sa.JSON(), nullable=False),
        sa.Column("confirmed", sa.Boolean(), nullable=False),
        sa.Column("created", sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(["action_id"], ["actions.id"]),
        sa.ForeignKeyConstraint(["farm_id"], ["farms.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_calendar_revisions_action_id"), "calendar_revisions", ["action_id"], unique=False)
    op.create_index(op.f("ix_calendar_revisions_farm_id"), "calendar_revisions", ["farm_id"], unique=False)

    op.create_table(
        "water_logs",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("farm_id", sa.Integer(), nullable=False),
        sa.Column("request_id", sa.String(length=36), nullable=False),
        sa.Column("litres", sa.Float(), nullable=False),
        sa.Column("method", sa.String(length=40), nullable=False),
        sa.Column("occurred", sa.Date(), nullable=False),
        sa.Column("source", sa.String(length=40), nullable=False),
        sa.Column("note", sa.Text(), nullable=False),
        sa.Column("created", sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(["farm_id"], ["farms.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("request_id"),
    )
    op.create_index(op.f("ix_water_logs_farm_id"), "water_logs", ["farm_id"], unique=False)

    op.create_table(
        "impact_ledger",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("farm_id", sa.Integer(), nullable=False),
        sa.Column("category", sa.String(length=40), nullable=False),
        sa.Column("classification", sa.String(length=32), nullable=False),
        sa.Column("value", sa.Float(), nullable=False),
        sa.Column("unit", sa.String(length=32), nullable=False),
        sa.Column("methodology", sa.Text(), nullable=False),
        sa.Column("evidence", sa.JSON(), nullable=False),
        sa.Column("created", sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(["farm_id"], ["farms.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_impact_ledger_farm_id"), "impact_ledger", ["farm_id"], unique=False)

    op.create_table(
        "knowledge_articles",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("org", sa.String(length=80), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("source_name", sa.String(length=120), nullable=False),
        sa.Column("source_url", sa.Text(), nullable=False),
        sa.Column("crop", sa.String(length=40), nullable=False),
        sa.Column("region", sa.String(length=80), nullable=False),
        sa.Column("stage", sa.String(length=40), nullable=False),
        sa.Column("locale", sa.String(length=8), nullable=False),
        sa.Column("reviewed", sa.Date(), nullable=False),
        sa.Column("expires", sa.Date(), nullable=False),
        sa.Column("approved", sa.Boolean(), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("keywords", sa.JSON(), nullable=False),
        sa.Column("created", sa.Integer(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_table(
        "notification_preferences",
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("weather_alerts", sa.Boolean(), nullable=False),
        sa.Column("expert_alerts", sa.Boolean(), nullable=False),
        sa.Column("activity_reminders", sa.Boolean(), nullable=False),
        sa.Column("surveillance_alerts", sa.Boolean(), nullable=False),
        sa.Column("surveillance_consent", sa.Boolean(), nullable=False),
        sa.Column("preferred_locale", sa.String(length=8), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("user_id"),
    )


def downgrade() -> None:
    """Revert KisanMitra 2.0 schema additions."""
    op.drop_table("notification_preferences")
    op.drop_table("knowledge_articles")
    op.drop_index(op.f("ix_impact_ledger_farm_id"), table_name="impact_ledger")
    op.drop_table("impact_ledger")
    op.drop_index(op.f("ix_water_logs_farm_id"), table_name="water_logs")
    op.drop_table("water_logs")
    op.drop_index(op.f("ix_calendar_revisions_farm_id"), table_name="calendar_revisions")
    op.drop_index(op.f("ix_calendar_revisions_action_id"), table_name="calendar_revisions")
    op.drop_table("calendar_revisions")
    op.drop_index(op.f("ix_farm_alerts_farm_id"), table_name="farm_alerts")
    op.drop_table("farm_alerts")
    op.drop_column("cases", "follow_up_requested")
    op.drop_column("cases", "priority")
    op.drop_column("actions", "details")
    op.drop_column("actions", "stage")
