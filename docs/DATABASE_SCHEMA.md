# Database Schema

Managed via SQLAlchemy Core (`backend/app/db.py`) and Alembic migrations (`backend/migrations/versions/`). Supports SQLite (`sqlite:///kisanmitra.db`) and PostgreSQL (`psycopg`).

| Table | Purpose | Key Columns |
|---|---|---|
| `users` | Farmers & experts | `id`, `name` (unique), `password_hash` (`scrypt`), `role`, `org` |
| `sessions` | Cookie session digests | `digest` (SHA-256 PK), `user_id` (FK), `expires` |
| `farms` | Registered plots | `id`, `owner` (FK), `name`, `district`, `area`, `soil`, `irrigation`, `lat`, `lon` |
| `cycles` | Crop plantings | `id`, `farm_id` (FK), `crop`, `variety`, `sown` |
| `cases` | Observations & expert reviews | `id`, `farm_id`, `cycle_id`, `image`, `note`, `screening` (JSON), `reply`, `reviewer`, `read`, `priority`, `follow_up_requested` |
| `case_photos` | Additional observation views | `id`, `case_id` (FK), `view` (`plant`/`detail`/`field`), `image` |
| `actions` | Crop-stage calendar tasks | `id`, `farm_id` (FK), `kind`, `due`, `done`, `source`, `stage`, `details` |
| `calendar_revisions` | Weather-triggered reschedules | `id`, `farm_id`, `action_id`, `original_due`, `updated_due`, `reason`, `evidence`, `confirmed` |
| `farm_alerts` | Deduplicated alerts | `id`, `farm_id`, `kind`, `severity`, `dedup_key` (unique per farm), `title`, `message`, `payload`, `read` |
| `weather_snapshots` | Cached Open-Meteo responses | `id`, `farm_id`, `fetched`, `forecast` (JSON) |
| `field_notes` | Idempotent farm diary | `id`, `farm_id`, `request_id` (UUID unique), `kind`, `note`, `occurred` |
| `water_logs` | Recorded irrigation litres | `id`, `farm_id`, `request_id` (UUID unique), `litres`, `method`, `occurred`, `source` |
| `soil_reports` | Uploaded & confirmed soil cards | `id`, `farm_id`, `source`, `document`, `mime`, `confirmed`, `measured`, `values` (JSON) |
| `farm_events` | Persistent audit log | `id`, `farm_id`, `actor`, `kind`, `reference`, `created` |
| `agent_runs` | Sanitized AI tool traces | `id`, `farm_id`, `intent`, `created`, `trace` (JSON) |
| `knowledge_articles` | Expert-approved excerpts | `id`, `org`, `title`, `source_name`, `source_url`, `crop`, `region`, `stage`, `locale`, `reviewed`, `expires`, `content`, `keywords` |
| `impact_ledger` | Classified outcome records | `id`, `farm_id`, `category`, `classification`, `value`, `unit`, `methodology`, `evidence` |
| `notification_preferences` | Alert & consent toggles | `user_id` (PK FK), `weather_alerts`, `expert_alerts`, `activity_reminders`, `surveillance_alerts`, `surveillance_consent`, `preferred_locale` |
