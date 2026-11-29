"""Add scoped cross-device scanner sessions."""
from alembic import op
import sqlalchemy as sa

revision = "b781a2d9e034"
down_revision = "a4c9e2d1b7f0"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table("scan_sessions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("owner", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("farm_id", sa.Integer(), sa.ForeignKey("farms.id"), nullable=False),
        sa.Column("cycle_id", sa.Integer(), sa.ForeignKey("cycles.id"), nullable=False),
        sa.Column("org", sa.String(80), nullable=False),
        sa.Column("token_digest", sa.String(64), unique=True),
        sa.Column("code_digest", sa.String(64), unique=True),
        sa.Column("mobile_digest", sa.String(64), unique=True),
        sa.Column("status", sa.String(16), nullable=False), sa.Column("created", sa.Integer(), nullable=False),
        sa.Column("expires", sa.Integer(), nullable=False), sa.Column("claimed", sa.Integer()),
        sa.Column("observation_id", sa.Integer(), sa.ForeignKey("cases.id"), unique=True))
    op.create_table("scan_attempts", sa.Column("bucket", sa.String(100), primary_key=True),
        sa.Column("minute", sa.Integer(), nullable=False), sa.Column("attempts", sa.Integer(), nullable=False))


def downgrade():
    op.drop_table("scan_attempts")
    op.drop_table("scan_sessions")
