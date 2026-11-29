# API Reference

All routes share prefix `/api/v1`. Interactive Swagger schema is available at `/docs` on the FastAPI backend and exported in `docs/openapi.json`.

## Auth & Session
- `POST /api/v1/register` — Register farmer account in `"Maharashtra pilot"`, issue `km_session` HttpOnly cookie.
- `POST /api/v1/login` — Authenticate farmer or expert, issue `km_session`.
- `POST /api/v1/logout` — Revoke session digest and clear cookie.
- `GET /api/v1/demo/status` & `POST /api/v1/demo/session?workspace=farmer|expert` — Explicit `DEMO_MODE=true` isolated session provisioning (`Demo-*` org with Pune tomato, Nashik potato, and Satara bell pepper demo plots).
- `GET /api/v1/health` — Database liveness probe.

## Farms, Twin, Cycles & Water
- `POST /api/v1/farms` — Farmer-only farm + initial cycle + stage calendar creation.
- `POST /api/v1/farms/{fid}/cycles` — Register new crop cycle (`tomato`, `potato`, `pepper`, `onion`, `soybean`, `wheat`, `rice`, `maize`).
- `GET /api/v1/workspace` — Scoped snapshot (`user`, `farms`, `cycles`, `cases`, `actions`, `events`, `photos`, `diary`, `soil_reports`, `alerts`, `revisions`, `stats`).
- `GET /api/v1/farms/{fid}/twin` — Aggregated Farm Digital Twin JSON (`crop_stage`, `weather`, `soil_profile`, `water_budget`, `calendar`, `observations`, `alerts`, `events`).
- `POST /api/v1/farms/{fid}/water-logs` — Idempotent (`request_id`) farmer irrigation volume log.
- `POST /api/v1/scenarios` & `POST /api/v1/farms/{fid}/scenarios/compare` — Deterministic FAO-56 scenario math.

## Weather, Calendar, Alerts & SSE
- `GET /api/v1/farms/{fid}/weather` — Cached (30m) / live / stale (24h) Open-Meteo forecast; triggers `reassess_calendar_for_weather`.
- `POST /api/v1/actions/{aid}/complete` — Mark field activity complete.
- `POST /api/v1/calendar/revisions/{rev_id}/confirm` — Confirm weather-triggered reschedule.
- `GET /api/v1/alerts` & `POST /api/v1/alerts/{alid}/read` — Deduplicated farm alerts.
- `GET /api/v1/preferences` & `PUT /api/v1/preferences` — Notification & surveillance consent preferences.
- `GET /api/v1/events/stream` — Authenticated Server-Sent Events stream scoped to `owner`/`org`.

## Observations, OCR, Surveillance & AI
- `POST /api/v1/farms/{fid}/observations` — Multi-photo upload (`photo`, `plant_photo`, `detail_photo`, `field_photo`) + ONNX screening (`status`, `label`, `confidence`, `threshold`, `inference_ms`, `top_candidates`, `quality_warnings`, `predicted_crop_hint`, `reason`, `version`, `limitations`) + case creation (`{id, screening}`).
- `GET /api/v1/cases/{cid}/image` & `/photos/{pid}` — Scoped private JPEG responses (`no-store`).
- `POST /api/v1/cases/{cid}/review`, `/read`, `/priority`, `/request-info` — Expert review loop.
- `POST /api/v1/farms/{fid}/diary` — Idempotent field/voice diary entry.
- `POST /api/v1/farms/{fid}/soil/extract`, `/soil/confirm`, `GET /soil/{rid}/document` — Soil Health Card OCR & verification.
- `POST /api/v1/farms/{fid}/ask` & `GET /api/v1/agent-runs` — Controlled agent workflow & sanitized traces.
- `GET /api/v1/surveillance` — Expert Haversine DBSCAN clustering over consented farms.
- `POST /api/v1/rotation/plan`, `POST /api/v1/suitability/estimate` — Deterministic rotation & suitability baseline.
- `GET /api/v1/knowledge`, `POST /api/v1/knowledge`, `GET /api/v1/models` (sanitized model readiness: `loaded`, `provider`, `input_shape`, without host filesystem paths), `GET /api/v1/impact`.
- `GET /api/v1/voice/status`, `POST /api/v1/voice/transcribe`, `/synthesize`, `/parse-diary`.
- `GET /api/v1/public/models-summary` (public ONNX readiness & 8-crop registry without filesystem paths), `GET /api/v1/public/weather-preview` — Public unauthenticated summaries.

## Mobile scanner

All routes use the existing `/api/v1` prefix. `POST /scan-sessions` accepts a farm ID with a farmer or expert session. Only the invitation owner can read `GET /scan-sessions/{id}` or post to `/scan-sessions/{id}/cancel`. A successful creation returns a single-use token, code, expiry and configured public origin.

`POST /scan-sessions/claim` accepts a JSON `credential`. Invalid, consumed or expired credentials return 410. Repeated manual guesses return 429. A successful claim sets a scoped scanner cookie. The phone uses that cookie for `GET /scan-sessions/mobile`, `GET /scan-sessions/mobile/image`, `POST /scan-sessions/{id}/progress` and `POST /scan-sessions/{id}/capture`. Capture accepts multipart `photo` and optional `note`. Repeating a completed capture returns the existing observation.
