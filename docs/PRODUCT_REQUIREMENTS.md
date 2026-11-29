# Product Requirements

| Requirement | Surface | Implementation Status |
|---|---|---|
| Editorial 3D landing page with fallback | Website | Implemented (`MarketingLanding.tsx`, `FarmCanvas.tsx`, `SceneFallback.tsx`) |
| 8-crop radial explorer separating vision vs advisory | Website | Implemented (`CropExplorer.tsx`) |
| Farmer registration, farm profile, crop cycle tracking | Farmer PWA | Implemented (`POST /api/v1/farms`, `/cycles`) |
| Multi-photo crop screening + expert referral | Farmer PWA & Dashboard | Implemented (`ConCaPlant` ONNX + `cases` + `case_photos`) |
| Soil Health Card OCR upload + mandatory human confirmation | Farmer PWA & Dashboard | Implemented (`soil.py` + `records.tsx`) |
| Voice-based farm diary & context-aware assistant | Farmer PWA | Implemented (`VoiceRecorder.tsx`, `voice.py`, `agents.py`) |
| Dynamic stage calendar + Climate-to-Action reassessment | Shared | Implemented (`agronomy.py`, `calendar_revisions`) |
| Smart alerts + SSE / polling synchronization | Shared | Implemented (`farm_alerts`, `/events/stream`) |
| Offline IndexedDB queue & cached advisory reader | Farmer PWA | Implemented (`lib/offline-db.ts`, `sw.js`, `offline.html`) |
| 14-module desktop analytics & 9-tab Farm Twin | Dashboard | Implemented (`DashboardWorkspace.tsx`, `FarmDetailTwin.tsx`) |
| Haversine DBSCAN regional disease surveillance | Dashboard | Implemented (`surveillance.py`, `LeafletMap.tsx`) |
