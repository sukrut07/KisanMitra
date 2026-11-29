# KisanMitra 2.0 — Implementation Plan

## Phase Sequence

1. **Phase 0–1 — Foundation, Docs & Design System**
   - Audit baseline FastAPI endpoints, Alembic schema, Playwright E2E, and ONNX pilot checkpoint (`models/conc/model.onnx`).
   - Install verified frontend packages (`@react-three/fiber`, `@react-three/drei`, `gsap`, `@gsap/react`, `lenis`, `motion`, `recharts`, `dexie`, `dexie-react-hooks`, `leaflet`, `react-leaflet`, `zod`, `next-intl`, `vitest`) and backend packages (`pydantic-settings`, `numpy`).
   - Establish semantic CSS tokens for marketing, farmer PWA, and light/dark dashboard, `next/font` typography (`Cormorant Garamond`, `Manrope`, `Geist`, `Geist Mono`, `Noto Sans Devanagari`), and updated SVG brand mark.

2. **Phase 2–3 — Shared Backend Expansion & Data Contracts**
   - Add Alembic migration for `farm_alerts`, `calendar_revisions`, `advisory_outcomes`, `knowledge_passages`, and `surveillance_clusters` (plus consent/status columns where appropriate) while preserving all existing tables and API responses.
   - Implement **Farm Digital Twin** state aggregator (`/api/v1/farms/{fid}/twin`) synthesizing crop cycle, growth stage, soil history, irrigation water budget, weather snapshot, pending activities, observations, and alerts.
   - Implement **Climate-to-Action Engine** & **Dynamic Agricultural Calendar**: automatically generate stage-based crop activities and reassess due dates when forecast rainfall/temperature thresholds trigger, preserving original date, updated date, and rationale.
   - Implement **Smart Alerts** & **Authenticated SSE** (`/api/v1/events/stream` + `/api/v1/alerts`) with deduplication and farmer read/preference management.
   - Implement **Regional Disease Surveillance** (`/api/v1/surveillance`) using exact Haversine distance DBSCAN clustering over authorized farm observations (explicitly distinguishing preliminary reports from expert-confirmed findings).
   - Implement **Crop Suitability & Rotation Planner** (`/api/v1/rotation/plan`), **Impact Ledger** (`/api/v1/impact`), **Model Registry** (`/api/v1/models`), **Curated Knowledge Library & Grounded RAG** (`/api/v1/knowledge`), **Deterministic Agent Harness** (upgraded `/api/v1/farms/{fid}/ask`), and **BHASHINI Voice Provider Adapter** (`/api/v1/voice/transcribe`, `/api/v1/voice/synthesize`, `/api/v1/voice/status`).

3. **Phase 4 — Public 3D Storytelling Website & Marketing Sub-Pages**
   - Build single shared `FarmCanvas` (R3F + procedural layered farm island, animated roots, moisture strata, instanced crops, rain/sun/wind climate effects, synchronized GSAP ScrollTrigger camera rig, HTML annotations).
   - Build all 11 editorial landing page sections including interactive circular crop explorer (separating vision-supported crops from advisory-supported crops), illustrated digital farm state, mobile showcase, dashboard workflow preview, and footer.
   - Build dedicated marketing sub-pages under `app/[locale]/(marketing)/` (`technology`, `crops`, `features`, `impact`, `for-farmers`, `for-organizations`, `about`) plus `(auth)/login` and `(auth)/onboarding` routes.
   - Implement `prefers-reduced-motion` and WebGL-fallback modes with zero canvas rendering when disabled or unsupported.

4. **Phase 5 — Farmer Mobile PWA Upgrade**
   - Mobile-first 5-tab bottom navigation (`Home`, `My Farm`, `Scan`, `Calendar`, `Assistant`) plus top Alerts drawer & Profile/Preferences sheet.
   - Dexie.js IndexedDB store for cached farm snapshot, advisories, calendar, offline diary queue, and offline observation queue with idempotency keys, sync indicator, and logout cleanup.
   - Multi-photo Smart Crop Scanner with image preview, compression, quality hints, ONNX preliminary triage + limitations, and expert referral.
   - Soil Health Card OCR extraction (PDF/image) with editable fields, unit preservation, and confirmation flow.
   - Voice-based Farm Diary and Context-Aware Assistant with Canvas waveform visualizer, transcript editing, BHASHINI backend integration + Web Speech API fallback, and explicit `provider_unavailable` handling.

5. **Phase 6 — Desktop Intelligence Dashboard Upgrade**
   - Persistent collapsible sidebar with all 14 views (`Overview`, `Farm Network`, `Climate Intelligence`, `Crop Health`, `Soil Intelligence`, `Irrigation Intelligence`, `Farm Simulator`, `Disease Surveillance`, `Agricultural Calendar`, `Expert Cases`, `Knowledge Library`, `AI Agent Monitor`, `Impact Analytics`, `Settings`).
   - Interactive Leaflet farm map and DBSCAN cluster visualization, Recharts water/climate/impact charts, 9-tab Farm Digital Twin inspector, deterministic FAO-56 Farm Simulator, and split Expert Case Review workspace.

6. **Phase 7–8 — Localization, Reference Library & Verification**
   - Complete `frontend/messages/{en,mr,hi}.json` alongside `strings.ts`.
   - Write full `docs/` suite, ADRs (`0001`–`0006`), and model cards.
   - Run Pytest backend tests, Vitest frontend unit tests, Playwright E2E across mobile + desktop + separate farmer/expert sessions + live Open-Meteo + ONNX inference + offline queue, and Next.js production build.
   - Update `docs/FEATURE_STATUS.md` and `docs/acceptance.md` with observed outputs.
