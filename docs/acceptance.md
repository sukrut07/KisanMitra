# Acceptance Record

## Executed Verification

All verification runs executed cleanly after the final code edit:

- **Backend API & Domain Suite (`cd backend && uv run python -m pytest -q`)**: **19 passed** (`test_workflow.py` + `test_v2_features.py` + `test_demo_mode.py`), exercising:
  - Registration, farmer ownership isolation, organization isolation, concurrency-safe expert review, and logout revocation.
  - Explicit `DEMO_MODE=true` / `DEMO_DATABASE_URL` isolation (isolated per-browser `Demo-*` organizations, farmer observation to expert review roundtrip without touching production DB, and `404` when `DEMO_MODE=false`).
  - Real `ConCaPlant-d76fe187` ONNX model inference (`tomato` preliminary/uncertain screening vs `onion` `unsupported_crop`), plus `model_unavailable` fallback.
  - Farm Digital Twin aggregation, idempotent water logs, FAO-56 scenario comparisons, Climate-to-Action calendar reassessment, alert deduplication, Haversine DBSCAN surveillance & opt-out consent, crop rotation & suitability baseline, knowledge publishing, BHASHINI `provider_unavailable` fallback, and authenticated SSE (`/api/v1/events/stream`).
- **Frontend Unit Suite (`cd frontend && npm run test:unit`)**: **7 passed** (`tests/unit.test.ts` + `tests/refinements.test.ts`), verifying `en`/`mr`/`hi` dictionary alignment, all 9 locales (`en`, `mr`, `hi`, `gu`, `pa`, `kn`, `ta`, `te`, `bn`) catalog completeness without English fallback leaks, `workspaceUrl` demo cookie scoping, and explicit separation of vision-supported vs advisory-only crops.
- **Production Build (`cd frontend && npm run build`)**: **Compiled successfully** (`Next.js 16.4.6` webpack + TypeScript), generating static `/` and dynamic `[locale]`, marketing sub-pages, `farmer`, and `dashboard` routes, with zero `three`, `gsap`, or `lenis` in `/farmer` or `/dashboard` server chunks.
- **End-to-End Browser Suite (`cd frontend && npm run test:e2e`)**: **15 passed** (`tests/journey.spec.ts` + `tests/refinements.spec.ts`) in Playwright Chromium using an isolated SQLite test server (`127.0.0.1:8019`) and isolated Next.js `.next-e2e` dev server (`127.0.0.1:3019`), plus a live `DEMO_MODE=true` Chromium audit exercising all 15 Dashboard modules, all 9 Farm Digital Twin tabs, all 10 Farmer tabs (`390×844` mobile & `1440×900` desktop), root `/dashboard` & `/farmer` redirects, and zero `THREE.Clock` deprecation warnings:

| Test Journey | Observed Evidence |
|---|---|
| 1. Marathi mobile farmer (`390×844`) & independent desktop expert | Registered farmer, added tomato farm in Pune, fetched live Open-Meteo forecast (`Open-Meteo` link visible), saved offline advisory, completed primary task, uploaded image (`model_unavailable` verified), independent expert session replied in Marathi, farmer saw reply via sync & marked read, checked `10,117` L water comparison, persisted dark theme, reloaded offline (`/offline.html` showing `Test plot`), and reconnected online. |
| 2. Public entry language switch & Hindi routing | Switched `/` language selector to Hindi (`hi`) and navigated via `किसान कार्यक्षेत्र` to `/hi/farmer`. |
| 3. Reduced-motion non-WebGL public explorer | Under `prefers-reduced-motion: reduce`, verified zero `<canvas>` elements rendered, clicked `Soil structure` annotation, selected `Soybean` (`Glycine max`), and verified mobile `390×844` menu navigation to `#crops` with zero horizontal overflow. |
| 4. Soil Health Card confirmation & offline diary sync | Confirmed `District laboratory · 2026-11-20` pH `6.7`, tested auto-detected `irrigation` kind on `"I irrigated the tomato plot"`, queued offline, synced back online, and verified `Farm diary · #` on expert `/en/dashboard`. |
| 5. KisanMitra 2.0 marketing subpages, 8-crop explorer & 14-module dashboard | Verified `Potato` (`Solanum tuberosum`) & `Maize` (`Zea mays`) on `/`, verified `/en/technology`, verified Farmer `My Farm` FAO-56 water budget, and verified Desktop Dashboard `Disease Surveillance`, `Farm Simulator` (`Scenario A:`), `AI Agent Monitor` (`Central Model Registry`), `Impact Analytics`, and 9-tab `Farm Digital Twin` via `Farm network`. |

## Brand, language and voice verification on 2026-11-29

Alembic reached head. The backend suite passed 17 tests, Vitest passed 3 tests, the webpack production build succeeded, and Playwright passed 8 journeys in 33 seconds. The three additional journeys exercised Hindi article navigation and sample playback, editable Marathi dictation, and a browser-generated audio recording submitted as mono 16 kHz 16-bit PCM WAV to an intercepted provider endpoint.

Both source PNGs matched their public assets by SHA-256. At 390 × 844, Chromium loaded the original wordmark and reported a 390px document width for the landing, about, farmer entry and expert entry pages in English, Marathi and Hindi. The local production frontend reached the backend health endpoint through its same-origin proxy.

## Pending / Physical Hardware Items

- Physical-device Android/iOS camera, microphone dictation, and audible voice playback depend on trusted HTTPS and browser/OS voices and were not tested on physical phone hardware.
- Independent field-photo accuracy evaluation on cropped PlantDoc / field captures remains pending.
- Local Lighthouse CLI audit was not executed; route chunk isolation was verified directly on `.next` client manifests.
