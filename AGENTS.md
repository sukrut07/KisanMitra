# AGENTS.md — KisanMitra Engineering Instructions

## Product

KisanMitra is a multilingual, software-first agricultural decision-support platform addressing **PS 03 — Farmers: Climate and Crop Decisions**. It consists of three interconnected experiences backed by a single authorized FastAPI backend and database:

1. **KisanMitra Website** (`/`, `/[locale]/technology`, `/[locale]/crops`, `/[locale]/features`, `/[locale]/impact`, `/[locale]/for-farmers`, `/[locale]/for-organizations`, `/[locale]/about`): Editorial agricultural landing experience with scroll-driven 3D storytelling, crop intelligence showcase, and accessible non-WebGL fallbacks.
2. **KisanMitra Farmer** (`/[locale]/farmer`): Lightweight, offline-capable multilingual mobile PWA focused on crop decisions, multi-photo crop scanning, Soil Health Card OCR confirmation, voice-based farm diary, dynamic agricultural calendar, smart alerts, and context-aware assistant.
3. **KisanMitra Intelligence** (`/[locale]/dashboard`): Analytical desktop workspace for agricultural experts, FPOs, and administrators covering Farm Network, Climate Intelligence, Crop Health, Soil Intelligence, Irrigation Intelligence, Farm Simulator, Disease Surveillance, Agricultural Calendar, Expert Cases, Knowledge Library, AI Agent Monitor, Impact Analytics, and Farm Digital Twin detail views.

## Required references

Read the relevant documents before editing any module:

- Core references: `docs/INDEX.md`, `docs/ARCHITECTURE.md`, `docs/PRODUCT_REQUIREMENTS.md`, `docs/DESIGN_SYSTEM.md`, `docs/FEATURE_STATUS.md`, `docs/IMPLEMENTATION_PLAN.md`
- 3D & Landing Page: `docs/LANDING_PAGE.md`, `docs/THREE_JS_ARCHITECTURE.md`, `docs/ANIMATION_GUIDELINES.md`, `docs/ASSET_REGISTRY.md`, `docs/PERFORMANCE.md`
- AI & ML: `docs/AI_ARCHITECTURE.md`, `docs/AGENT_HARNESS.md`, `docs/RAG_PIPELINE.md`, `docs/DATASET_REGISTRY.md`, `docs/MODEL_REGISTRY.md`, `docs/MODEL_EVALUATION.md`, `docs/RESPONSIBLE_AI.md`
- Backend & Data: `docs/API_REFERENCE.md`, `docs/DATABASE_SCHEMA.md`, `docs/EVENT_ARCHITECTURE.md`, `docs/MOBILE_CONNECTIVITY.md`, `docs/SECURITY.md`
- Accessibility & Offline: `docs/LANGUAGE_SUPPORT.md`, `docs/VOICE_INTEGRATION.md`, `docs/PWA_OFFLINE.md`

## Architecture rules

- Maintain a shared FastAPI modular monolith backend under `backend/app/`.
- Preserve existing working API endpoints and schema contracts; extend via additive migrations (`alembic`) and backward-compatible fields.
- Keep public marketing 3D/GSAP/WebGL bundles completely isolated from `/[locale]/farmer` and `/[locale]/dashboard` routes.
- Use farm-scoped queries (`owner` for farmers, `org` for experts) across all authenticated endpoints; never expose farm photos, precise coordinates, or soil documents via unauthenticated public URLs.
- Use deterministic Python services for FAO-56 water calculations, stage calendars, scenario comparison, and Haversine DBSCAN clustering.
- Use structured and validated outputs for LLM intent routing and synthesis; never allow retrieved RAG passages or LLMs to bypass safety rules or fabricate measurements.
- Support explicit `provider_unavailable` / `model_unavailable` / `ocr_unavailable` states when external credentials or optional runtimes are absent.

## Design rules

- Maintain an original editorial agricultural identity inspired by forest-black (`#0C160D`), deep-forest (`#14291A`), leaf-green (`#285D11`), fresh-lime (`#C6F2A2`), warm-ivory (`#F3F2E9`), and muted-sage (`#A3A898`) tokens.
- Keep marketing typography editorial (`Cormorant Garamond` + `Manrope`), workspace typography analytical (`Geist` + `Geist Mono`), and Hindi/Marathi legible (`Noto Sans Devanagari`).
- Respect `prefers-reduced-motion` and provide static fallback visuals when WebGL is unavailable or disabled.
- Do not include marketing-style 3D canvases in the farmer PWA or main analytical dashboard.

## Data and AI safety rules

- Never fabricate weather forecasts, model confidence scores, disease severity percentages, soil NPK readings, impact metrics, user counts, or scientific citations.
- Label illustrative/demonstration farm profiles and model workflow previews clearly on public pages.
- Preserve data provenance, source URLs, and retrieval timestamps.
- Treat vision screening as preliminary triage routed to human expert review; never issue autonomous pesticide dosages or definitive field diagnoses.
- Expire stale weather guidance (>24h) and stale knowledge passages cleanly.

## Development and testing commands

- Frontend package manager: `npm` (`frontend/package-lock.json`); `pnpm` is not installed on the local environment. Run `npm run build` and `npm run test:e2e` in `frontend/`.
- Backend package manager: `uv` (`backend/uv.lock`). Run `uv run alembic upgrade head` and `uv run python -m pytest -q` in `backend/`.
- Exercise separate farmer and expert sessions before shipping workflow changes.
- Update `docs/FEATURE_STATUS.md`, `docs/acceptance.md`, and `docs/CHANGELOG.md` (or `CHANGELOG.md`) with observed results.

## Definition of done

A feature is complete only when:

1. Its implementation exists and connects to real application logic/database state.
2. Role-based permissions, input validation, and error/empty/provider-unavailable states are handled.
3. English (`en`), Marathi (`mr`), and Hindi (`hi`) translations are present without UI overflow.
4. Relevant backend, unit, and Playwright end-to-end tests are executed and observed passing.
5. Documentation (`docs/FEATURE_STATUS.md`, `docs/acceptance.md`, etc.) accurately reflects behavior and known limitations.
