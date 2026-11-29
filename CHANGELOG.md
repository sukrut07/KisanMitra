# Changelog

## Crop Detection Engine Upgrade & Live ONNX Readiness (2026-11-29)

- **Logo Navigation Routing**: Updated marketing (`Navigation.tsx`) and `DEMO_MODE` farmer (`FarmerWorkspace.tsx`) brand logo links to route cleanly to `/[locale]/dashboard` while keeping explicit localized home links and non-demo auth/role boundaries intact; updated `DashboardWorkspace.tsx` brand click to return to dashboard overview.
- **Backend ONNX Readiness & Diagnostics**: Added CWD-independent `resolve_vision_model_path()` and `get_model_readiness()` in `backend/app/onnx_vision.py`, consolidated `intelligence.py` and `routes_v2.py` (`/public/models-summary`, `/models`) without leaking filesystem paths, added EXIF orientation normalization, `inference_ms`, `predicted_crop_hint`, `quality_warnings`, and `crop_mismatch` reason, and seeded 3 isolated demo farms (`tomato` Pune, `potato` Nashik, `pepper` Satara) in `DEMO_MODE=true`.
- **Dedicated Camera, Upload, Demo Gallery & Analytics UI**: Built `useCamera` hook (`getUserMedia`, front/rear switch, strict `MediaStream` track cleanup, capability-gated torch/zoom, file capture fallback), client image normalization (`image-processing.ts`, HEIC guidance), `CameraScanner`, `ImageUpload`, 9-sample PlantVillage `DemoCropGallery` (`frontend/public/demo-crops/manifest.json`), `PredictionChart`, `ScreeningResults`, `ScanHistory`, and Expert `CropHealthAnalytics` across all 9 locales, plus stabilized plot selection state across `Observations`.
- **Live Site Visual & Race Fixes**: Fitted `LeafletMap` bounds across all Maharashtra plots (`fitBounds` + disabled zoom-animation teardown race), added empty-state message for `FarmDetailTwin` history tab, fixed 5-card `CropHealthAnalytics` layout grid, fixed `<details>` summary wrapping (`ImageUpload`) and demo card label wrapping (`DemoCropGallery`), hid clipped dry-sky cloud bank (`ClimateEffects`), compacted `Demo-*` sidebar account tags (`formatAccountTag`), adjusted mobile hero/header framing (`editorial.css` / `style.css`), and stabilized `VoiceRecorder` single-container WebM capture (`recorder.start()` + non-empty chunk check).
- **Verification**: Passed `21` backend `pytest` cases (including `test_crop_scanner.py`), `7` `vitest` unit tests, `next build --webpack`, `17` Playwright Chromium E2E tests (`crop-scanner.spec.ts`, `journey.spec.ts`, `refinements.spec.ts`), and live `DEMO_MODE=true` ONNX inference across Tomato (`91.0%`), Potato (`94.7%`), Pepper (`93.2%`), Onion (`17.3%` uncertain), and low-light quality gates.

## UI/UX refinement, 3D containment, 9 locales & Demo Mode (2026-11-29)

- Replaced R3F's internal deprecated `THREE.Clock` with a `THREE.Timer`-backed adapter and filtered upstream `THREE.Clock` constructor deprecation log (`FarmCanvas.tsx`), added `/dashboard` and `/farmer` root redirects, bundled `leaflet/dist/leaflet.css` directly in `LeafletMap.tsx`, deferred SSE `EventSource` subscriptions until authenticated, and added `MediaRecorder.start(150)` chunking in `VoiceRecorder.tsx`.
- Enlarged the 3D agricultural cutaway container and closer camera framing (`CameraRig`, `FarmCanvas`, `FarmIsland`), positioned the oversized `KisanMitra` serif wordmark directly behind the 3D specimen, added smooth hover/scroll tilt & scale responsiveness (`slotHovered`), replaced clipped top-edge spheres with a 7-puff cumulus cloud bank and tapered rain envelope (`ClimateEffects`), enriched 4-horizon soil strata + cultivated crop rows (`CropInstances`, `SoilLayers`, `RootSystem`), refined section infographics (`km-strata-depth-bar`, `km-climate-regime-bar`, desktop `km-pipeline-arrow`), and added `scroll-margin-top: 94px` so sticky nav never overlaps scrolled anchors.
- Bounded the procedural R3F 3D farm/soil model strictly inside `.km-story-boundary` using `StoryViewport` slot portals (`[data-scene-slot]`) with pointer drag rotation (`touch-action: pan-y`) and interactive sliders/toggles (`rotate`, `zoom`, `explode`, `roots`, `infiltrate`, `rainToggle`, `reset`), preventing overlap onto `#crops` and lower sections.
- Added [docs/PROBLEM_STATEMENT_MASTER.md](docs/PROBLEM_STATEMENT_MASTER.md) detailing PS 03 domain bottlenecks and the Flight-Deck + Clinical-Triage architectural analogy.
- Refined animated hero lighting/mist keyframes (`data-motion=on`), high-contrast dark/light workspace branding and dropdown contrast, and fixed `390px` mobile flex-sidebar overflow on `/farmer`.
- Completed localization across `en`, `mr`, `hi`, `gu`, `pa`, `kn`, `ta`, `te`, `bn` (translated remaining `DashboardShowcase`, `ImpactSection`, `CropExplorer`, `CropIntelligenceSection`, Tamil `STRATA` labels, and Telugu PWA strings) with persisted `km-locale` preference and script-matched fonts.
- Added FastAPI `lifespan` SQLite auto-schema check and cookie cleanup for explicit `DEMO_MODE=true` (`DEMO_DATABASE_URL`) login-free workspace evaluation, plus `backend/tests/test_demo_mode.py`, `frontend/tests/refinements.test.ts`, and `frontend/tests/refinements.spec.ts`.

## Brand, languages and voice (2026-11-29)

- Integrated the supplied PNG wordmark and leaf artwork across the website, workspace headers, offline reader and PWA icons.
- Added route-backed language switching for public articles and translated their content, farmer preferences and additional dashboard controls.
- Added multilingual sample playback and corrected server-bound dictation audio to mono 16 kHz PCM WAV. Verified stop controls, editable transcripts and the audio format in browser tests.

## 2.0.0 (2026-11-29)

### Added
- **Unified 3D Storytelling Website**: React Three Fiber single-canvas procedural farm island (`FarmCanvas`, `FarmIsland`, `SoilLayers`, `RootSystem`, `CropInstances`, `ClimateEffects`, `RainParticles`, `CameraRig`), GSAP ScrollTrigger + Lenis `ScrollProvider`, 11 editorial sections, radial 8-crop explorer, live Open-Meteo preview, and localized marketing sub-pages (`technology`, `crops`, `features`, `impact`, `for-farmers`, `for-organizations`, `about`).
- **Backend Domain Expansion**: Additive Alembic migration (`a4c9e2d1b7f0`), Farm Digital Twin (`GET /api/v1/farms/{fid}/twin`), Climate-to-Action stage reassessment & deduplicated `farm_alerts`, Water Logs & Scenario Comparison, Haversine DBSCAN Regional Disease Surveillance (`/api/v1/surveillance`), Crop Rotation Planner & Suitability Baseline, Curated ICAR/IMD/FAO Knowledge Catalog & RAG (`agents.py`), BHASHINI Voice Adapter + multilingual diary parser (`voice.py`), Authenticated SSE stream (`/api/v1/events/stream`), Impact Ledger (`/api/v1/impact`), Model Registry (`/api/v1/models`), and optional MCP server (`app/mcp_server.py`).
- **ONNX Multi-Crop Pilot Screening**: Extended `onnx_vision.py` to support Tomato, Potato, and Bell Pepper classes in `ConCaPlant-d76fe187` with top-3 differential candidates and explicit limitations.
- **Farmer Mobile PWA**: 5-tab mobile bottom nav (`Home`, `My Farm`, `Scan`, `Calendar`, `Diary`), Dexie.js IndexedDB offline queue, Audio waveform `VoiceRecorder`, climate reassessment confirmation, alerts banner, and notification/surveillance consent settings.
- **Desktop Intelligence Dashboard**: Collapsible 14-module sidebar, Leaflet regional & cluster maps, Recharts crop charts, 9-tab `FarmDetailTwin` inspector, Scenario Simulator, Surveillance Explorer, Knowledge Library publisher, AI Agent Monitor, and Impact Ledger.

## 1.0.0 (Baseline Pilot)
- Shared FastAPI + Next.js pilot with scrypt cookie auth, farm & planting registration, Open-Meteo caching, FAO-56 scenario math, Soil Health Card OCR extraction, offline diary sync, and farmer–expert case loop.

## 2026-11-29 · Paired smartphone crop screening

Added expiring QR invitations, rate-limited manual codes, a localized mobile camera and upload route, private result and review synchronization, and paired-scan history on Crop Health. The installed model now runs a finite-output readiness probe. Added checksum-tracked demonstration images and two independent-source PlantDoc field examples. See [mobile setup](docs/MOBILE_CONNECTIVITY.md) and [model evaluation](docs/MODEL_EVALUATION.md).

## 2026-11-29 · Dashboard and downloadable reports

Reduced dashboard typography and navigation density, aligned sidebar labels, and added sticky pairing-dialog close and action controls. Result cards now show a crop mismatch without an unrelated large score, with model limitations available under expandable details. Saved-photo upload is prominent on the mobile scanner. English, Marathi and Hindi report downloads include the crop image and latest review in a self-contained HTML document suitable for printing to PDF. Added a repeatable ONNX sample evaluator.
