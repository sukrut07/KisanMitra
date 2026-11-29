# Event Architecture

Domain mutations append immutable entries to `farm_events` via `record_event(s, fid, user, kind, reference)`:
- `farm_registered`
- `planting`
- `observe`
- `review`
- `follow_up_requested`
- `diary`
- `soilCard`
- `irrigation_logged`

## Synchronization Pipeline

1. Farmer or Expert performs an authenticated write over `/api/v1/*`.
2. FastAPI commits the domain record, raises any deduplicated `farm_alerts`, evaluates `calendar_revisions` if weather changed, and writes a `farm_events` row in the same database transaction.
3. Connected clients (`FarmerWorkspace` and `DashboardWorkspace`) listen to `/api/v1/events/stream` (`EventSource` authenticated via `HttpOnly` `km_session` cookie) AND retain a 5-second `/workspace` polling fallback.
4. Offline mobile diary writes persist locally in `Dexie` IndexedDB (`kisanmitra-offline`) + `localStorage` with UUID `request_id` keys and replay idempotently once connectivity returns.
