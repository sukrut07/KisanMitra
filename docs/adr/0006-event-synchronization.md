# ADR 0006 — Persistent Event Synchronization & SSE

- **Date**: 2026-11-29
- **Status**: Accepted
- **Context**: Farmers and experts collaborate asynchronously across mobile and desktop sessions; ephemeral in-memory notifications are lost across reloads or offline gaps.
- **Decision**: Persist domain mutations in `farm_events`, `farm_alerts`, and `calendar_revisions`, stream incremental events via authenticated Server-Sent Events (`/api/v1/events/stream`) using `km_session` cookies, and retain a 5-second workspace polling fallback + IndexedDB (`Dexie`) idempotent replay queue.
- **Alternatives considered**: WebSockets with query-string auth tokens or pure client polling without event logs.
- **Advantages**: Complete audit trail (`History` tab), zero token exposure in URLs, automatic recovery after network drops or browser reloads.
- **Trade-offs**: Polling fallback adds steady lightweight DB reads per active tab; SSE stream yields every 2.5s up to bounded ticks per connection before browser auto-reconnect.
- **Review conditions**: Add Redis pub/sub fanout if running multiple horizontally scaled uvicorn workers behind a load balancer.
