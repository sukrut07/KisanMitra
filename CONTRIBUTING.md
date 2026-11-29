# Contributing to KisanMitra

## Engineering Workflow

1. Consult `AGENTS.md`, `docs/INDEX.md`, `docs/ARCHITECTURE.md`, and `docs/FEATURE_STATUS.md` before changing any shared API contract or route structure.
2. Keep public 3D marketing assets (`components/three/`, `components/animation/`, `components/marketing/`) strictly isolated from `/[locale]/farmer` and `/[locale]/dashboard`.
3. Update Alembic migrations whenever changing `backend/app/db.py` tables (`cd backend && uv run alembic upgrade head`).
4. Keep `en`, `mr`, and `hi` dictionaries (`frontend/app/strings.ts`, `frontend/messages/*.json`, `frontend/data/marketingContent.ts`) synchronized.
5. Verify changes with:
   - `cd backend && uv run python -m pytest -q`
   - `cd frontend && npm run build && npm run test:e2e`
6. Update `docs/FEATURE_STATUS.md` and `docs/acceptance.md` with observed results only.
