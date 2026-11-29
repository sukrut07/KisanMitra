# Testing Strategy

- **Backend API & Domain Tests (`backend/tests/`)**:
  - `test_workflow.py`: Ownership/org isolation, registration, planting cycles, observation upload, concurrency-safe expert review, FAO-56 water edge cases, weather cache/stale fallback, RAG filters, OCR/diary idempotency.
  - `test_v2_features.py`: Farm Digital Twin, Climate-to-Action reassessment & alert deduplication, Haversine DBSCAN surveillance & consent isolation, ONNX pilot model inference (`tomato` vs `onion`), crop rotation, suitability baseline, BHASHINI `provider_unavailable` fallback, knowledge publishing, impact ledger, and authenticated SSE.
  - Run: `cd backend && uv run python -m pytest -q`
- **Frontend Unit Tests (`frontend/tests/unit.test.ts`)**:
  - Verifies trilingual dictionary completeness, crop explorer vision vs advisory scoping, and reduced-motion/offline helper contracts.
  - Run: `cd frontend && npm run test:unit`
- **End-to-End Browser Suite (`frontend/tests/journey.spec.ts`)**:
  - Uses Playwright Chromium against an isolated backend (`8019`) and isolated Next.js `.next-e2e` build (`3019`).
  - Exercises separate mobile (`390×844` Marathi farmer) and desktop (English expert) sessions, live Open-Meteo retrieval, soil OCR confirmation, offline diary queue + sync, offline reload, reduced-motion non-WebGL public soil/crop explorer, and 2.0 dashboard modules.
  - Run: `cd frontend && npm run test:e2e`
