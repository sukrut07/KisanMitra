# KisanMitra 2.0 — Architectural Workflow & Tech Stack Blueprint

This document explains how KisanMitra's frontend surfaces, offline layer, API proxy, modular FastAPI backend, database, deterministic agronomy services, ML/OCR runtimes, and external providers work together end-to-end.

---

## 1. End-to-End System Topology & Tech Stack

```mermaid
flowchart TB
    subgraph ClientSurfaces["1. Three Isolated Next.js 16.4.6 + React 19.3.1 Surfaces"]
        Marketing["Public Website (/ + /[locale]/(marketing)/*)<br/>Three.js 0.187 · R3F 9.8 · GSAP 3.15 · Lenis · Motion"]
        FarmerPWA["Farmer Mobile PWA (/[locale]/farmer)<br/>Dexie 4.4 IndexedDB · sw.js · Canvas Waveform · Web Speech"]
        ExpertDash["Intelligence Dashboard (/[locale]/dashboard)<br/>Recharts 3.11 · Leaflet 1.9 · 9-Tab Farm Twin · 14 Modules"]
    end

    subgraph NetworkProxy["2. Same-Origin Proxy & Real-Time Transport"]
        Proxy["Next.js Rewrite Proxy (/api/v1/* -> API_ORIGIN)<br/>HttpOnly SameSite=Strict km_session cookie"]
        SSE["Authenticated EventSource (/api/v1/events/stream) + 5s Polling"]
    end

    subgraph FastAPIBackend["3. FastAPI 0.165 Modular Monolith (Python 3.14 / Uvicorn 0.55)"]
        Auth["security.py (scrypt + SHA-256 sessions + owner/org scope)"]
        CoreAPI["main.py & routes_v2.py (Pydantic 2.14 validation)"]
        Agronomy["agronomy.py & intelligence.py (FAO-56 math, Stage Calendar, Rotation)"]
        TwinSurveillance["twin.py (Farm Digital Twin) & surveillance.py (NumPy Haversine DBSCAN)"]
        VisionOCR["onnx_vision.py (Pillow 13 + ONNX Runtime 1.32) & soil.py (pypdfium2 + Tesseract 5.5)"]
        AgentsVoice["agents.py + knowledge.py (RAG Harness) & voice.py (BHASHINI Adapter)"]
    end

    subgraph StorageAndExternal["4. Persistence, Models & External Providers"]
        DB[("SQLite / PostgreSQL 17<br/>SQLAlchemy 2.1 Core + Alembic 1.20")]
        ONNXFile["ConCaPlant-d76fe187 MobileNetV3<br/>models/conc/model.onnx"]
        Catalog["Curated ICAR/IMD/FAO JSON<br/>backend/app/data/knowledge_catalog.json"]
        OpenMeteo["Open-Meteo Forecast API (httpx 0.29)"]
        OptionalAI["Optional Providers (Explicit Fallback)<br/>Groq · Gemini · BHASHINI Dhruva"]
    end

    Marketing -->|Public summary / weather preview| Proxy
    FarmerPWA -->|JSON / Multipart / Offline replay| Proxy
    ExpertDash -->|Analytics / Case Review / Cluster Queries| Proxy
    FarmerPWA <-->|Live farm_events| SSE
    ExpertDash <-->|Live farm_events| SSE

    Proxy --> CoreAPI
    SSE --> CoreAPI
    CoreAPI --> Auth
    CoreAPI --> Agronomy
    CoreAPI --> TwinSurveillance
    CoreAPI --> VisionOCR
    CoreAPI --> AgentsVoice

    Auth --> DB
    CoreAPI --> DB
    Agronomy --> OpenMeteo
    VisionOCR --> ONNXFile
    AgentsVoice --> Catalog
    AgentsVoice --> OptionalAI
```

### Stack-to-Layer Mapping

| Layer | Technologies & Versions | Primary Modules |
|---|---|---|
| **Frontend Framework & UI** | Next.js `16.4.6` (Webpack), React `19.3.1`, TypeScript `5.9.3`, Tailwind CSS `4.3.5`, `next/font/google`, Lucide React `0.577.0` | `frontend/app/`, `frontend/components/` |
| **3D & Scroll Storytelling** | Three.js `0.187.0`, `@react-three/fiber` `9.8.2`, GSAP `3.15.1` + ScrollTrigger, Lenis `1.3.29`, Motion `14.14.0` | `frontend/components/three/`, `frontend/components/animation/`, `frontend/components/marketing/` |
| **Offline & Mobile PWA** | Service Worker (`sw.js`), Web App Manifest, Dexie.js `4.4.7` (IndexedDB), Canvas API, Web Speech API | `frontend/lib/offline-db.ts`, `frontend/components/farmer/`, `frontend/components/shared/VoiceRecorder.tsx` |
| **Desktop Data & GIS** | Recharts `3.11.2`, Leaflet `1.9.4` (dynamic `ssr: false`), OpenStreetMap tiles | `frontend/components/dashboard/` |
| **Backend API & Auth** | FastAPI `0.165.0`, Uvicorn `0.55.0`, Pydantic `2.14.4` + `pydantic-settings` `2.16.3`, HTTPX `0.29.0`, `scrypt` + SHA-256 cookies | `backend/app/main.py`, `routes_v2.py`, `security.py`, `config.py` |
| **Database & Migrations** | SQLAlchemy Core `2.1.9`, Alembic `1.20.1`, SQLite / PostgreSQL 17 (`psycopg` `3.3.9`) | `backend/app/db.py`, `backend/migrations/versions/` |
| **Agronomy, ML & OCR** | Deterministic Python + NumPy `2.5.5`, ONNX Runtime `1.32.0`, Pillow `13.0.0`, `pypdfium2` `5.15.2`, Tesseract `5.5.2`, PyTorch (`ml/train.py`) | `agronomy.py`, `intelligence.py`, `twin.py`, `surveillance.py`, `onnx_vision.py`, `soil.py` |
| **AI Agents, RAG & Voice** | Structured Python Harness, ICAR/IMD/FAO JSON + DB catalog, optional Groq / Gemini / BHASHINI / MCP (`mcp_server.py`) | `agents.py`, `knowledge.py`, `voice.py`, `mcp_server.py` |
| **Verification & Containers** | Pytest `9.2.0`, Vitest `5.1.2`, Playwright `1.65.1` (Chromium), Docker Compose (`compose.yaml`) | `backend/tests/`, `frontend/tests/`, `compose.yaml` |

---

## 2. Route & Bundle Isolation Architecture

Next.js separates the three experiences by route segment so heavy marketing graphics never enter the authenticated mobile or analytical bundles:

1. **Public Routes (`/`, `/[locale]`, `/[locale]/(marketing)/*`)**:
   - `MarketingLanding.tsx` checks `useReducedMotion()`, `useWebGLSupport()`, and `useDeviceCapability()`.
   - Only on capable desktop viewports with motion enabled does it dynamically import `FarmCanvas.tsx` (`ssr: false`).
   - Measured entry bundle: `356 KB` (with Three.js/R3F code-split into a deferred chunk).
2. **Farmer Mobile PWA (`/[locale]/farmer`)**:
   - Imports zero files from `components/three/`, `components/animation/`, or `components/marketing/`.
   - Measured entry bundle: `138 KB` (zero `WebGLRenderer`, zero `ScrollTrigger`, zero `recharts`).
3. **Desktop Intelligence Dashboard (`/[locale]/dashboard`)**:
   - Imports `Recharts` for analytics and dynamically imports `LeafletMap.tsx` (`ssr: false`) on demand.
   - Measured entry bundle: `478 KB` (zero `WebGLRenderer`, zero `ScrollTrigger`).

---

## 3. Authentication, Cookie Proxy & Multi-Tenant Scoping

1. **Same-Origin Proxy (`frontend/next.config.mjs`)**: All browser requests target `/api/v1/*`, rewritten server-side by Next.js to `API_ORIGIN` (`http://127.0.0.1:8010` locally or `http://backend:8000` in Docker Compose).
2. **Credential Storage & Session Issuance (`backend/app/security.py`)**:
   - Passwords are salted with 16 random bytes and hashed using `hashlib.scrypt(n=16384, r=8, p=1)`.
   - Login/registration generates a 32-byte token, stores its SHA-256 digest in `sessions` (24-hour TTL), and sets an `HttpOnly`, `SameSite=Strict` `km_session` cookie (`Secure` when `APP_ENV=production`).
3. **Row-Level Scoping (`backend/app/main.py`)**:
   - `scope(user)` restricts `"farmer"` accounts to `farms.owner == user["id"]` and `"expert"` accounts to `users.org == user["org"]`.
   - Protected binary files (`GET /cases/{cid}/image`, `/cases/{cid}/photos/{pid}`, `/farms/{fid}/soil/{rid}/document`) verify `scope(user)` and respond with `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`.

---

## 4. Core End-to-End Workflows

### Workflow A: Scroll-Driven 3D Public Storytelling

```mermaid
flowchart LR
    Scroll["User Scroll / Pointer"] --> LenisGSAP["Lenis + GSAP ScrollTrigger<br/>(ScrollProvider.tsx)"]
    LenisGSAP -->|Writes mutable storyRef at 0 React re-renders| R3F["Single R3F Canvas (FarmCanvas.tsx)"]
    LenisGSAP -->|Updates discrete layer index 0..5| HTMLAnnotations["SoilStorySection HTML Cards"]
    R3F --> Rig["CameraRig & SceneLighting"]
    R3F --> Island["FarmIsland: CropInstances + SoilLayers + RootSystem + RainParticles"]
    Check["Reduced Motion / Mobile / No WebGL"] -->|True| Fallback["SceneFallback.tsx (farm-specimen.webp)<br/>Zero WebGL Canvas Mounted"]
```

- **Execution**: `ScrollProvider.tsx` runs a single GSAP `ScrollTrigger` timeline tied to `#home`, `#technology`, `#climate`, and `#dashboard-showcase`, mutating `storyRef.current` (`heroProgress`, `soilExplode`, `climateRain`, `networkZoom`). Three.js `useFrame` interpolates soil stratum separation, root visibility, wind sway, rain particle opacity, lighting color temperature, and camera vectors smoothly.

---

### Workflow B: Climate-to-Action & Farm Digital Twin Loop

```mermaid
sequenceDiagram
    participant Farmer as Farmer PWA (/mr/farmer)
    participant API as FastAPI (main.py / intelligence.py)
    participant Weather as Open-Meteo API
    participant Engine as agronomy.py & twin.py
    participant DB as SQLite / PostgreSQL

    Farmer->>API: GET /api/v1/farms/{fid}/weather
    API->>DB: Query latest weather_snapshots (< 30m?)
    alt Cache miss or expired
        API->>Weather: GET /v1/forecast (7-day daily & hourly)
        Weather-->>API: Forecast JSON (ET0, rain, temp, wind)
        API->>DB: Insert weather_snapshots
        API->>Engine: reassess_calendar_for_weather(farm_id, forecast)
        Engine->>DB: Query recent irrigation field_notes & pending actions
        alt Forecast rain >= 10 mm within +/-2 days of irrigation_review
            Engine->>DB: Update actions.due -> rain_date + 2d
            Engine->>DB: Insert calendar_revisions (original_due, updated_due, evidence)
            Engine->>DB: Upsert farm_alerts (dedup_key="rain:YYYY-MM-DD")
        end
    else Weather API unavailable & snapshot < 24h
        API-->>Farmer: Return snapshot with status="stale" (suppresses daily advice)
    end
    Farmer->>API: GET /api/v1/farms/{fid}/twin
    API->>Engine: build_farm_twin()
    Engine-->>Farmer: Unified crop_stage, Kc, water_budget, soil, calendar & alerts
```

---

### Workflow C: Multimodal Crop Screening & Farmer–Expert Synchronization

```mermaid
sequenceDiagram
    participant Farmer as Farmer Mobile PWA
    participant API as FastAPI (main.py)
    participant Vision as onnx_vision.py (ONNX Runtime)
    participant DB as PostgreSQL / SQLite
    participant SSE as /events/stream (SSE)
    participant Expert as Expert Dashboard

    Farmer->>API: POST /api/v1/farms/{fid}/observations (photo + optional plant/detail/field + note)
    API->>Vision: clean_photo() -> Pillow EXIF strip & JPEG normalize
    API->>Vision: screen(image, active_cycle.crop)
    alt Supported crop (tomato, potato, pepper) & model loaded
        Vision-->>API: ConCaPlant-d76fe187 softmax (>=0.85 preliminary, else uncertain + top_candidates)
    else Unsupported crop or VISION_MODEL_PATH unset
        Vision-->>API: unsupported_crop / model_unavailable
    end
    API->>DB: Single transaction: insert cases + case_photos + farm_alerts + farm_events("observe")
    DB-->>SSE: Stream farm_event to same-org Expert
    Expert->>API: POST /api/v1/cases/{cid}/review (or /request-info)
    API->>DB: Conditional update WHERE reply IS NULL (prevents overwrite -> 409)
    API->>DB: Upsert farm_alerts("expert_reply") + farm_events("review")
    DB-->>SSE: Stream farm_event to Farmer (+ 5s poll reconciliation)
    Farmer->>Expert: Plays reply via BHASHINI/SpeechSynthesis & POST /cases/{cid}/read
```

---

### Workflow D: Offline Voice Diary & Soil Health Card OCR Verification

1. **Voice & Offline Farm Diary (`VoiceRecorder.tsx`, `records.tsx`, `lib/offline-db.ts`, `voice.py`)**:
   - Farmer dictates via `VoiceRecorder`: checks `/api/v1/voice/status` (BHASHINI backend adapter) and falls back cleanly to browser `SpeechRecognition` or direct text entry while animating an HTML5 `<canvas>` bar waveform.
   - Transcript remains editable and matches activity keywords (`irrigation`, `inspection`, `planting`, `harvest`) before the farmer confirms submission.
   - Submission generates a client UUID `request_id`, writes to **Dexie.js** IndexedDB (`kisanmitra-offline.pendingDiary`) + `localStorage`, and flushes idempotently to `POST /api/v1/farms/{fid}/diary` whenever online.
   - Logout triggers `clearOfflineDataOnLogout()` and removes `km-advice`.
2. **Soil Health Card OCR (`soil.py`, `records.tsx`)**:
   - `POST /api/v1/farms/{fid}/soil/extract` accepts a PDF or image (`<=5 MB`).
   - PDFs rasterize page 1 via `pypdfium2` (`<=1800px`); system `tesseract --psm 6` runs if installed alongside the requested locale tessdata (`eng` locally; `mar`/`hin` return `language_unavailable`).
   - Extracted parameters save as `confirmed=False` drafts. Farmers review/edit values and **printed units** (`kg/ha`, `dS/m`, `%`) before `POST /api/v1/farms/{fid}/soil/confirm` commits `confirmed=True` and logs `soilCard` in `farm_events`.

---

### Workflow E: Grounded Agent Harness & Regional DBSCAN Surveillance

1. **Controlled Agent Harness (`backend/app/agents.py` & `knowledge.py`)**:
   - `POST /api/v1/farms/{fid}/ask` runs sequential read-only nodes: `farm_context_node` -> `classify_intent` (Groq -> Gemini -> local keyword fallback) -> domain node (`crop_stage`, `climate`, `irrigation_math`, `soil_intelligence`, `expert_case`) -> `agronomy_rag_node` -> `verification_node` -> `communication_node`.
   - `agronomy_rag_node` filters `knowledge_catalog.json` / `KNOWLEDGE_PATH` / approved `knowledge_articles` by `locale`, `crop`, `district`, `stage`, and `reviewed <= today <= expires`, passes excerpts through `sanitize_untrusted_excerpt()`, and forces `refer_to_expert` if no verifiable citation exists.
   - Every invocation logs its node trace to `agent_runs` (`GET /api/v1/agent-runs` in AI Agent Monitor).
2. **Regional Disease Surveillance (`backend/app/surveillance.py`)**:
   - `GET /api/v1/surveillance` (expert-only, org-scoped) filters consented farms (`notification_preferences.surveillance_consent`), computes pairwise great-circle distances (`haversine_km`), runs deterministic **DBSCAN** (`eps_km`, `min_samples`), and tags clusters as `monitoring_symptom_cluster` unless expert-reviewed replies exist (`expert_verified_cluster`).

---

## 5. Build, Verification & Deployment Pipeline

- **Development & Build**:
  - Frontend: `npm run build` compiles isolated routes in `.next/`; `playwright.config.ts` uses `NEXT_DIST_DIR=.next-e2e` on port `3019` paired with `backend/tests/e2e_server.py` on port `8019`.
  - Backend: `uv run alembic upgrade head` applies schema revisions (`d320785c4e65` -> `a4c9e2d1b7f0`) cleanly across SQLite and PostgreSQL.
- **Automated Test Gates**:
  - `cd backend && uv run python -m pytest -q` (`test_workflow.py`, `test_v2_features.py`)
  - `cd frontend && npm run test:unit` (Vitest)
  - `cd frontend && npm run test:e2e` (Playwright Chromium multi-session mobile + desktop)
- **Containerized Production (`compose.yaml`)**: Orchestrates `postgres:17-alpine` (`db`), `python:3.13-slim` (`backend` running `alembic upgrade head && uvicorn`), and `node:24-alpine` (`frontend` running `next start`) with persistent volumes for PostgreSQL data and `/models`.
