import os

from dotenv import load_dotenv
from sqlalchemy import (
    JSON,
    Boolean,
    Column,
    Date,
    Float,
    ForeignKey,
    Integer,
    LargeBinary,
    MetaData,
    String,
    Table,
    Text,
    UniqueConstraint,
    create_engine,
    event,
)
from sqlalchemy.orm import Session

load_dotenv()
from .config import get_settings

settings = get_settings()
url = settings.demo_database_url if settings.demo_mode else settings.database_url
if settings.demo_mode and url == settings.database_url:
    raise RuntimeError("DEMO_DATABASE_URL must point to a separate database")
if os.getenv("VERCEL") == "1" and url.startswith("sqlite:///") and not url.startswith("sqlite:////tmp/"):
    db_name = url.removeprefix("sqlite:///").lstrip("./") or "kisanmitra.db"
    url = f"sqlite:////tmp/{db_name}"

is_sqlite = url.startswith("sqlite")
engine = create_engine(
    url,
    pool_pre_ping=True,
    connect_args={"check_same_thread": False, "timeout": 15} if is_sqlite else {},
)
if is_sqlite and ":memory:" not in url:
    @event.listens_for(engine, "connect")
    def _configure_sqlite(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA busy_timeout=15000")
        cursor.close()

metadata = MetaData()


def key():
    return Column("id", Integer, primary_key=True)


def ref(name, target):
    return Column(name, Integer, ForeignKey(target + ".id"), nullable=False, index=True)


users = Table(
    "users",
    metadata,
    key(),
    Column("name", String(80), unique=True, nullable=False),
    Column("password_hash", Text, nullable=False),
    Column("role", String(16), nullable=False),
    Column("org", String(80), nullable=False),
)
sessions = Table(
    "sessions",
    metadata,
    Column("digest", String(64), primary_key=True),
    ref("user_id", "users"),
    Column("expires", Integer, nullable=False),
)
farms = Table(
    "farms",
    metadata,
    key(),
    ref("owner", "users"),
    Column("name", String(80)),
    Column("district", String(80)),
    Column("area", Float),
    Column("soil", String(80)),
    Column("irrigation", String(80)),
    Column("lat", Float),
    Column("lon", Float),
    Column("people", JSON, nullable=True),
)
cycles = Table(
    "cycles",
    metadata,
    key(),
    ref("farm_id", "farms"),
    Column("crop", String(80)),
    Column("variety", String(80)),
    Column("sown", Date),
)
cases = Table(
    "cases",
    metadata,
    key(),
    ref("farm_id", "farms"),
    ref("cycle_id", "cycles"),
    Column("image", LargeBinary),
    Column("note", Text),
    Column("screening", JSON),
    Column("created", Integer),
    Column("reply", Text),
    Column("reviewer", String(80)),
    Column("read", Boolean, default=False),
    Column("priority", String(16), nullable=True, default="normal"),
    Column("follow_up_requested", Boolean, nullable=True, default=False),
    Column("validation_status", String(24), nullable=True),
    Column("validation_notes", Text, nullable=True),
    Column("supporting_sources", Text, nullable=True),
    Column("reviewed_at", Integer, nullable=True),
)
actions = Table(
    "actions",
    metadata,
    key(),
    ref("farm_id", "farms"),
    Column("kind", String(80)),
    Column("due", Date),
    Column("original_due", Date, nullable=True),
    Column("done", Boolean, default=False),
    Column("status", String(24), nullable=True, default="pending"),
    Column("status_reason", Text, nullable=True, default=""),
    Column("completed_at", Integer, nullable=True),
    Column("source", Text),
    Column("stage", String(40), nullable=True),
    Column("details", Text, nullable=True),
)


def db():
    with Session(engine) as session:
        yield session


runs = Table(
    "agent_runs",
    metadata,
    key(),
    ref("farm_id", "farms"),
    Column("intent", String(32)),
    Column("created", Integer),
    Column("trace", JSON),
)

snapshots = Table(
    "weather_snapshots",
    metadata,
    key(),
    ref("farm_id", "farms"),
    Column("fetched", Integer, nullable=False),
    Column("forecast", JSON, nullable=False),
)

field_notes = Table(
    "field_notes",
    metadata,
    key(),
    ref("farm_id", "farms"),
    Column("request_id", String(36), unique=True, nullable=False),
    Column("kind", String(30), nullable=False),
    Column("note", Text, nullable=False),
    Column("occurred", Date, nullable=False),
    Column("created", Integer, nullable=False),
)
soil_reports = Table(
    "soil_reports",
    metadata,
    key(),
    ref("farm_id", "farms"),
    Column("source", String(120), nullable=False),
    Column("document", LargeBinary),
    Column("mime", String(40)),
    Column("confirmed", Boolean, nullable=False),
    Column("measured", Date),
    Column("values", JSON, nullable=False),
    Column("created", Integer, nullable=False),
)

case_photos = Table(
    "case_photos",
    metadata,
    key(),
    ref("case_id", "cases"),
    Column("view", String(12), nullable=False),
    Column("image", LargeBinary, nullable=False),
)
events = Table(
    "farm_events",
    metadata,
    key(),
    ref("farm_id", "farms"),
    ref("actor", "users"),
    Column("kind", String(40), nullable=False),
    Column("reference", Integer, nullable=False),
    Column("created", Integer, nullable=False),
)

farm_alerts = Table(
    "farm_alerts",
    metadata,
    key(),
    ref("farm_id", "farms"),
    Column("kind", String(40), nullable=False),
    Column("severity", String(16), nullable=False, default="info"),
    Column("dedup_key", String(120), nullable=False),
    Column("title", String(160), nullable=False),
    Column("message", Text, nullable=False),
    Column("payload", JSON, nullable=False),
    Column("read", Boolean, nullable=False, default=False),
    Column("created", Integer, nullable=False),
    UniqueConstraint("farm_id", "dedup_key", name="uq_farm_alert_dedup"),
)

calendar_revisions = Table(
    "calendar_revisions",
    metadata,
    key(),
    ref("farm_id", "farms"),
    ref("action_id", "actions"),
    Column("original_due", Date, nullable=False),
    Column("updated_due", Date, nullable=False),
    Column("reason", Text, nullable=False),
    Column("evidence", JSON, nullable=False),
    Column("confirmed", Boolean, nullable=False, default=False),
    Column("created", Integer, nullable=False),
)

water_logs = Table(
    "water_logs",
    metadata,
    key(),
    ref("farm_id", "farms"),
    Column("request_id", String(36), unique=True, nullable=False),
    Column("litres", Float, nullable=False),
    Column("method", String(40), nullable=False),
    Column("occurred", Date, nullable=False),
    Column("source", String(40), nullable=False),
    Column("note", Text, nullable=False, default=""),
    Column("created", Integer, nullable=False),
)

impact_ledger = Table(
    "impact_ledger",
    metadata,
    key(),
    ref("farm_id", "farms"),
    Column("category", String(40), nullable=False),
    Column("classification", String(32), nullable=False),
    Column("value", Float, nullable=False),
    Column("unit", String(32), nullable=False),
    Column("methodology", Text, nullable=False),
    Column("evidence", JSON, nullable=False),
    Column("created", Integer, nullable=False),
)

knowledge_articles = Table(
    "knowledge_articles",
    metadata,
    key(),
    Column("org", String(80), nullable=False),
    Column("title", String(200), nullable=False),
    Column("source_name", String(120), nullable=False),
    Column("source_url", Text, nullable=False),
    Column("crop", String(40), nullable=False),
    Column("region", String(80), nullable=False),
    Column("stage", String(40), nullable=False),
    Column("locale", String(8), nullable=False),
    Column("reviewed", Date, nullable=False),
    Column("expires", Date, nullable=False),
    Column("approved", Boolean, nullable=False, default=True),
    Column("content", Text, nullable=False),
    Column("keywords", JSON, nullable=False),
    Column("created", Integer, nullable=False),
)

notification_preferences = Table(
    "notification_preferences",
    metadata,
    Column("user_id", Integer, ForeignKey("users.id"), primary_key=True),
    Column("weather_alerts", Boolean, nullable=False, default=True),
    Column("expert_alerts", Boolean, nullable=False, default=True),
    Column("activity_reminders", Boolean, nullable=False, default=True),
    Column("surveillance_alerts", Boolean, nullable=False, default=True),
    Column("surveillance_consent", Boolean, nullable=False, default=True),
    Column("preferred_locale", String(8), nullable=False, default="en"),
)

advisory_events = Table(
    "advisory_events",
    metadata,
    key(),
    ref("farm_id", "farms"),
    ref("user_id", "users"),
    Column("kind", String(32), nullable=False),
    Column("channel", String(32), nullable=False, default="workspace"),
    Column("locale", String(8), nullable=False, default="en"),
    Column("created", Integer, nullable=False),
)

comprehension_responses = Table(
    "comprehension_responses",
    metadata,
    key(),
    ref("farm_id", "farms"),
    ref("user_id", "users"),
    Column("understood", Boolean, nullable=False),
    Column("next_action_choice", String(120), nullable=False, default=""),
    Column("needs_repeat", Boolean, nullable=False, default=False),
    Column("channel", String(24), nullable=False, default="text"),
    Column("locale", String(8), nullable=False, default="en"),
    Column("created", Integer, nullable=False),
)


def record_event(s, fid, user, kind, reference):
    import time

    s.execute(
        events.insert().values(
            farm_id=fid,
            actor=user["id"],
            kind=kind,
            reference=reference,
            created=int(time.time()),
        )
    )

scan_sessions = Table(
    "scan_sessions", metadata, key(), ref("owner", "users"), ref("farm_id", "farms"),
    ref("cycle_id", "cycles"), Column("org", String(80), nullable=False),
    Column("token_digest", String(64), unique=True), Column("code_digest", String(64), unique=True),
    Column("mobile_digest", String(64), unique=True), Column("status", String(16), nullable=False),
    Column("created", Integer, nullable=False), Column("expires", Integer, nullable=False),
    Column("claimed", Integer), Column("observation_id", Integer, ForeignKey("cases.id"), unique=True),
)
scan_attempts = Table(
    "scan_attempts", metadata, Column("bucket", String(100), primary_key=True),
    Column("minute", Integer, nullable=False), Column("attempts", Integer, nullable=False),
)
