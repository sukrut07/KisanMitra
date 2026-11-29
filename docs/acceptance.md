# Acceptance Record

## Executed Verification

All verification runs executed cleanly after the final code edit:

- **Backend API & Domain Suite (`cd backend && uv run python -m pytest -q`)**: **21 passed** (`test_workflow.py` + `test_v2_features.py` + `test_demo_mode.py` + `test_crop_scanner.py`), exercising:
  - Registration, farmer ownership isolation, organization isolation, concurrency-safe expert review, and logout revocation.
  - Explicit `DEMO_MODE=true` / `DEMO_DATABASE_URL` isolation (isolated per-browser `Demo-*` organizations seeding tomato Pune, potato Nashik, and bell pepper Satara plots, farmer observation to expert review roundtrip without touching production DB, and `404` when `DEMO_MODE=false`).
  - Real `ConCaPlant-d76fe187` ONNX model inference across Tomato, Potato, Bell Pepper, Onion (`unsupported_crop`), crop-mismatch (`crop_mismatch`), low-confidence/quality-gate (`image_quality`), invalid/oversized image errors, and missing-model `model_unavailable` fallback, plus sanitized `/public/models-summary` and `/models` readiness without leaking filesystem paths.
  - Farm Digital Twin aggregation, idempotent water logs, FAO-56 scenario comparisons, Climate-to-Action calendar reassessment, alert deduplication, Haversine DBSCAN surveillance & opt-out consent, crop rotation & suitability baseline, knowledge publishing, BHASHINI `provider_unavailable` fallback, and authenticated SSE (`/api/v1/events/stream`).
- **Frontend Unit Suite (`cd frontend && npm run test:unit`)**: **7 passed** (`tests/unit.test.ts` + `tests/refinements.test.ts`), verifying `en`/`mr`/`hi` dictionary alignment, all 9 locales (`en`, `mr`, `hi`, `gu`, `pa`, `kn`, `ta`, `te`, `bn`) catalog completeness (including camera scanner strings) without English fallback leaks, `workspaceUrl` demo cookie scoping, and explicit separation of vision-supported vs advisory-only crops.
- **Production Build (`cd frontend && npm run build`)**: **Compiled successfully** (`Next.js 16.4.6` webpack + TypeScript), generating static `/` and dynamic `[locale]`, marketing sub-pages, `farmer`, and `dashboard` routes, with zero `three`, `gsap`, or `lenis` in `/farmer` or `/dashboard` server chunks.
- **End-to-End Browser & Live ONNX Verification (`cd frontend && npm run test:e2e`)**: **17 passed** (`tests/crop-scanner.spec.ts` + `tests/journey.spec.ts` + `tests/refinements.spec.ts`) in Playwright Chromium using an isolated SQLite test server (`127.0.0.1:8019`) and isolated Next.js `.next-e2e` dev server (`127.0.0.1:3019`), plus a live `DEMO_MODE=true` + `VISION_MODEL_PATH=../models/conc/model.onnx` Chromium verification script exercising:
  - Camera capture flow (`getUserMedia` fake stream, camera switching with `__camStarts === 2`, strict `MediaStream` track cleanup `__stoppedTracks >= 2`, permission-denied guidance + fallback, upload mode, 9-card `DemoCropGallery`, expert `Crop Health` analytics, and marketing logo -> `/[locale]/dashboard` navigation).
  - Live ONNX Runtime CPU scans on real PlantVillage `test`-split crops (`Tomato___Early_blight` `91.0%` in `4.1 ms`, `Potato___Late_blight` `94.7%` in `6.36 ms`, `Pepper,_bell___Bacterial_spot` `93.2%` in `5.11 ms`, `Allium cepa` `17.3%` `low_confidence` on pepper plot, `Synthetic under-exposed` `image_quality` gate, live Expert `Crop Health` KPI update `Total 5 / Preliminary 3 / Uncertain 2`, zero `THREE.Clock` warnings, and zero HTTP `>= 400` responses).

| Test Journey | Observed Evidence |
|---|---|
| 1. Marathi mobile farmer (`390×844`) & independent desktop expert | Registered farmer, added tomato farm in Pune, fetched live Open-Meteo forecast (`Open-Meteo` link visible), saved offline advisory, completed primary task, uploaded image (`model_unavailable` verified), independent expert session replied in Marathi, farmer saw reply via sync & marked read, checked `10,117` L water comparison, persisted dark theme, reloaded offline (`/offline.html` showing `Test plot`), and reconnected online. |
| 2. Public entry language switch & Hindi routing | Switched `/` language selector to Hindi (`hi`) and navigated via `किसान कार्यक्षेत्र` to `/hi/farmer`. |
| 3. Reduced-motion non-WebGL public explorer | Under `prefers-reduced-motion: reduce`, verified zero `<canvas>` elements rendered, clicked `Soil structure` annotation, selected `Soybean` (`Glycine max`), and verified mobile `390×844` menu navigation to `#crops` with zero horizontal overflow. |
| 4. Soil Health Card confirmation & offline diary sync | Confirmed `District laboratory · 2026-11-20` pH `6.7`, tested auto-detected `irrigation` kind on `"I irrigated the tomato plot"`, queued offline, synced back online, and verified `Farm diary · #` on expert `/en/dashboard`. |
| 5. KisanMitra 2.0 marketing subpages, 8-crop explorer & 14-module dashboard | Verified `Potato` (`Solanum tuberosum`) & `Maize` (`Zea mays`) on `/`, verified `/en/technology`, verified Farmer `My Farm` FAO-56 water budget, and verified Desktop Dashboard `Disease Surveillance`, `Farm Simulator` (`Scenario A:`), `AI Agent Monitor` (`Central Model Registry`), `Impact Analytics`, and 9-tab `Farm Digital Twin` via `Farm network`. |
| 6. Crop Detection Engine (`crop-scanner.spec.ts`) | Verified live `getUserMedia` fake stream start, front/rear camera switching (`__camStarts === 2`), `MediaStream` track cleanup (`__stoppedTracks >= 2`), JPEG capture -> observation screening card, 9-card `DemoCropGallery` + `Try Scan`, `NotAllowedError` permission guidance + upload fallback, Expert `Crop Health` analytics & observation visibility, and `/hi` logo -> `/hi/dashboard` navigation. |

## Brand, language and voice verification on 2026-11-29

Alembic reached head. The backend suite passed 17 tests, Vitest passed 3 tests, the webpack production build succeeded, and Playwright passed 8 journeys in 33 seconds. The three additional journeys exercised Hindi article navigation and sample playback, editable Marathi dictation, and a browser-generated audio recording submitted as mono 16 kHz 16-bit PCM WAV to an intercepted provider endpoint.

Both source PNGs matched their public assets by SHA-256. At 390 × 844, Chromium loaded the original wordmark and reported a 390px document width for the landing, about, farmer entry and expert entry pages in English, Marathi and Hindi. The local production frontend reached the backend health endpoint through its same-origin proxy.

## Latest NLP Chatbot & Vercel Multi-Service Acceptance

- **Backend (`cd backend && uv run python -m pytest -q`)**: `27 passed` (adding NLP entity extraction, derived FAO-56 liters computation, summary aggregation, multi-turn history, Gemini synthesis mock, and `"xyz"` `refer_to_expert` safety checks in `tests/test_nlp_agents.py`).
- **Frontend Unit (`cd frontend && npm run test:unit`)**: `8 passed` across `en`, `mr`, `hi`, and all 6 regional catalogs (`gu`, `pa`, `kn`, `ta`, `te`, `bn`).
- **Production Build & Playwright (`cd frontend && npm run build && npm run test:e2e`)**: `next build` clean and `20 passed` Chromium journeys including floating animated `FarmChatbot` drawer verification and zero horizontal overflow.

## Pending / Physical Hardware Items

- Physical-device Android/iOS camera, microphone dictation, and audible voice playback depend on trusted HTTPS and browser/OS voices and were not tested on physical phone hardware.
- Two PlantDoc test images were evaluated and both abstained. Representative field accuracy and on-farm evaluation remain pending.
- Local Lighthouse CLI audit was not executed; route chunk isolation was verified directly on `.next` client manifests.

## Paired mobile scanner acceptance on 2026-11-29

Alembic reached head. The complete suites passed with 24 FastAPI tests, 7 Vitest tests and 19 Playwright journeys, and the Next.js production build completed. Separate browser contexts exercised fragment redemption, manual pairing, upload and simulated camera capture, QR rendering, locale switching, viewport widths 390/768/1280, case-ID agreement, reload recovery and human review. API tests exercised throttling, expiry, replay, cancellation, owner and organization boundaries, invalid files and duplicate capture.

In the production build, the phone browser followed the generated public HTTPS link through Cloudflare, uploaded the tomato early-blight sample and received the same 91.0% score and case ID as the desktop. A posted expert reply appeared on the phone. No physical phone was connected. Open-Meteo returned live Pune data. BHASHINI, Groq and Gemini credentials were absent. Local Tesseract provided English language data. Docker was unavailable for a container smoke test.

## Dashboard, saved photos and report download

Verified 2026-11-29. The production build, 24 backend tests and 8 unit tests passed. The full browser run passed 18 of 19 journeys, including both mobile pairing flows and report download. The audio transcription journey timed out, then passed its isolated rerun in 2.5 seconds. The downloaded report test checks embedded photo data and farm context, and the unit test checks escaping of untrusted farm names and expert replies.

A production browser through the HTTPS tunnel uploaded a saved tomato image, synchronized the result to the desktop and downloaded the report successfully. Phone result pages had no horizontal overflow at widths 390, 768 and 1440. Dashboard and dialog screenshots were inspected at 1440 × 900. Physical-phone file saving and camera behavior remain unverified.

## Workspace UI redesign, 9-language parity & mobile ML pipeline on 2026-11-29

Verified 2026-11-29 after final edits: 25 FastAPI tests (`test_workflow.py`, `test_v2_features.py`, `test_demo_mode.py`, `test_crop_scanner.py`, `test_scan_sessions.py`), 8 Vitest unit tests, `next build --webpack`, and 19 Playwright Chromium journeys passed. Live local production verification (`127.0.0.1:8010` + `0.0.0.0:3000` with `DEMO_MODE=true` and `ConCaPlant-d76fe187`) confirmed landing page rendering at `/`, `Bell pepper — Bacterial Spot` (`93.2%`) mobile ONNX screening on `390×844`, zero `"English · "` fallback leaks in `/gu/dashboard`, logo redirect from `/en/scan` and `/en/dashboard` to `/[locale]`, and Leaflet map scroll isolation beneath the sticky header.
