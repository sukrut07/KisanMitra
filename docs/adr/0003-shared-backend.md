# ADR 0003 — Shared Authenticated Backend Across Surfaces

- **Date**: 2026-11-29
- **Status**: Accepted
- **Context**: The public site, Farmer PWA, and Organization Dashboard require one coherent source of truth so farmer scans, diary notes, and soil cards immediately synchronize with expert reviews.
- **Decision**: All browser requests target same-origin `/api/v1/*` proxied by Next.js (`API_ORIGIN`) to FastAPI, using `HttpOnly`, `SameSite=Strict` `km_session` cookies and strict `owner`/`org` row scoping.
- **Alternatives considered**: Separate BFF databases or client-side direct cross-origin tokens in `localStorage`.
- **Advantages**: Eliminates CORS complexity, prevents token leakage in SSE URLs, guarantees farmer-to-expert synchronization on committed database rows.
- **Trade-offs**: Requires configuring `API_ORIGIN` at build/runtime for reverse-proxy deployments.
- **Review conditions**: Partition read-heavy analytics queries if organization farm counts exceed 10,000 plots per tenant.
