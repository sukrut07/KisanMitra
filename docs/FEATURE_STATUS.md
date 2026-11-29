# KisanMitra Feature Status

> Last verified: 2026-11-29 — All 19 backend `pytest` cases, 7 frontend `vitest` unit tests, Next.js 16.4.6 production build, 15 Playwright Chromium E2E tests (including zero `THREE.Clock` deprecation warning & root redirects), and live `DEMO_MODE=true` 15-tab Dashboard + 9-tab Twin + 10-tab Farmer audit passed after the final code edit.

| Capability | Status | Observed Verification & Known Limitations |
|---|---|---|
| Supplied brand and localized public routes | Implemented | Transparent vector branding (`logo.svg`, `logo-icon.svg`, `icon.svg`, `icon192.png`, `icon512.png`, `maskable.png`). Full 9-locale UI (`en`, `mr`, `hi`, `gu`, `pa`, `kn`, `ta`, `te`, `bn`) with script-matched `Noto Sans` web fonts and zero untranslated catalog leaks verified in `vitest` and Playwright. |
| Account Auth, `DEMO_MODE` & Org Scoping | Implemented | Normal mode uses scrypt + HttpOnly cookie + farmer/org isolation; explicit `DEMO_MODE=true` uses isolated `DEMO_DATABASE_URL` and per-browser `Demo-*` org cookies with seeded Pune plot (`test_demo_mode.py` + live Chromium verification). |
| Farm & Crop Cycle Registration | Implemented | Supports `tomato`, `potato`, `pepper`, `onion`, `soybean`, `wheat`, `rice`, `maize` |
| Live Weather & Snapshots | Implemented | Real Open-Meteo 7-day forecast verified in Playwright; 30m cache & 24h stale fallback verified in pytest |
| Farm Digital Twin (`/farms/{fid}/twin`) | Implemented | Verified in `test_v2_features.py` and Playwright `My Farm` / `Farm network` twin inspector |
| Climate-to-Action & Dynamic Calendar | Implemented | Rainfall (`>=10 mm`) and heat (`>=38 °C`) reassessments, `calendar_revisions`, and deduplicated `farm_alerts` verified in pytest |
| FAO-56 Water & Scenario Simulator | Implemented | Deterministic daily volumes & INR cost comparison verified in pytest (`10,117 L` / `25,000 L`) and Playwright |
| Vision Crop Screening (`ConCaPlant-d76fe187`) | Implemented (Pilot ONNX) | Verified locally with `models/conc/model.onnx` (`tomato` inference vs `onion` `unsupported_crop`); `model_unavailable` verified in Playwright & pytest; independent Maharashtra field accuracy unverified |
| Soil Health Card OCR | Implemented (English Tesseract) | PDF/image first-page extraction verified; local environment has `eng`/`osd`/`snum` tessdata only, so `mr`/`hi` return `language_unavailable` with manual verification UI |
| Voice Diary & BHASHINI Adapter | Implemented (Web Speech / Text fallback) | Multilingual intent parsing (`मी आज शेताला पाणी दिले`) & `provider_unavailable` fallback verified in pytest; browser dictation, playback language, and 16 kHz PCM upload verified with simulated audio. Live provider and physical-device verification pending |
| Offline PWA & IndexedDB (`Dexie.js`) | Implemented | Offline diary queuing + online sync and offline advisory reload verified in Playwright Chromium emulation |
| 3D Storytelling Website & Sub-Pages | Implemented | Section-bounded portal `.km-atlas-renderer` inside `.km-story-boundary` (never overlaps `#crops` onward), pointer drag-to-rotate, rotate/zoom/explode/roots/infiltrate/rain controls, 8-crop radial explorer, animated parallax/sunlight hero background, 7 marketing sub-pages, and `prefers-reduced-motion` zero-canvas fallback verified across `390×844`, `768×1024`, `1440×900`, and `1920×1080` in Playwright. |
| 14-Module Desktop Dashboard | Implemented | Collapsible sidebar, Leaflet map, Recharts distribution, 9-tab Farm Twin, Haversine DBSCAN surveillance, Knowledge Library, Agent Monitor, Model Registry, Impact Ledger verified in pytest & Playwright |
| SSE Real-Time Sync + Polling | Implemented | Authenticated `/api/v1/events/stream` verified in pytest (`max_ticks=1`) alongside 5s polling fallback in Playwright |
| Satellite NDVI / AgriSense IoT | Future scope (P2) | Not implemented; zero synthetic telemetry |
