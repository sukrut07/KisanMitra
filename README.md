# KisanMitra 2.0

A multilingual, software-first agricultural decision-support platform addressing **PS 03 — Farmers: Climate and Crop Decisions**. KisanMitra unites an editorial 3D agricultural website, an offline-capable mobile PWA for farmers, a QR-paired mobile crop screening flow, and an analytical desktop intelligence dashboard backed by a single authorized FastAPI modular monolith.

## Project Links & Resources

- **GitHub Repository**: https://github.com/sukrut07/KisanMitra
- **Project Drive (Demos, Assets & Presentations)**: https://drive.google.com/drive/folders/11-ON3FBrQvylVQkEfoA5mvLNF5FuuhPI
- **PS 03 Compliance Matrix**: [docs/PS03_COMPLIANCE.md](docs/PS03_COMPLIANCE.md)
- **Model Evaluation & Registry**: [docs/MODEL_EVALUATION.md](docs/MODEL_EVALUATION.md) · [docs/MODEL_REGISTRY.md](docs/MODEL_REGISTRY.md)
- **Architecture & Workflows**: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/ARCHITECTURAL_WORKFLOW.md](docs/ARCHITECTURAL_WORKFLOW.md) · [docs/TECH_STACK.md](docs/TECH_STACK.md)
- **API & Schema**: [docs/API_REFERENCE.md](docs/API_REFERENCE.md) · [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md)
- **Feature Status & Responsible AI**: [docs/FEATURE_STATUS.md](docs/FEATURE_STATUS.md) · [docs/RESPONSIBLE_AI.md](docs/RESPONSIBLE_AI.md) · [docs/INDEX.md](docs/INDEX.md)

---

## Significance & Why KisanMitra Matters

Smallholder farmers face four compounding bottlenecks in climate and crop decisions: generic district-level weather alerts, unverified AI predictions without human accountability, connectivity/literacy barriers, and zero feedback loops to measure whether advisories actually worked. KisanMitra closes all four loops in a single open, auditable system:

```mermaid
flowchart LR
    G1["Generic Weather & Water Advice"] -->|KisanMitra| S1["Farm-Specific Open-Meteo ET0 + FAO-56 Budget + Uncertainty"]
    G2["Unverified Black-Box AI"] -->|KisanMitra| S2["ONNX 0.85 Abstention Gate + Mandatory Expert Review"]
    G3["Connectivity & Language Barriers"] -->|KisanMitra| S3["9 Languages + Voice + Offline IndexedDB + WhatsApp/SMS/HTML"]
    G4["No Outcome Tracking"] -->|KisanMitra| S4["6-Metric PS 03 Impact, Comprehension & Validation Telemetry"]
```

---

## System Architecture

```mermaid
flowchart TB
    subgraph Clients["Client Surfaces (Next.js 16 App Router)"]
        Web["Public Editorial Site (/, /[locale]/*) - Three.js + GSAP"]
        Farmer["Farmer Mobile PWA (/[locale]/farmer) - IndexedDB + Service Worker"]
        Scanner["QR Mobile Crop Scanner (/[locale]/scan) - Camera + Upload"]
        Dash["Expert & FPO Dashboard (/[locale]/dashboard) - Leaflet + Recharts"]
    end

    subgraph Proxy["Routing & Security Layer"]
        Vercel["Vercel Services / Next.js API Rewrite (/api/*)"]
        Auth["Session Cookie Auth + Firebase RS256 + Org/Owner Scoping"]
    end

    subgraph Backend["FastAPI Modular Monolith (backend/app)"]
        API["REST + SSE API (main.py, routes_v2.py)"]
        Agro["Deterministic Agronomy (FAO-56, 26-Crop Catalog, Calendars)"]
        NLP["NLP Query Extractor + Grounded Assistant (nlp.py, agents.py)"]
        Vision["ONNX Leaf Triage (ConCaPlant MobileNetV3, >= 0.85 Gate)"]
        Voice["Voice Pipeline (Web Speech / 16kHz WAV / Optional BHASHINI)"]
        Surv["Haversine DBSCAN Surveillance + Impact Telemetry"]
    end

    subgraph Data["Persistence & External Providers"]
        DB[("SQLite WAL / PostgreSQL + Alembic")]
        OpenMeteo["Open-Meteo Weather & ET0 API"]
        LLM["Optional Gemini / Groq Synthesis + Reviewed Knowledge"]
    end

    Web --> Vercel
    Farmer --> Vercel
    Scanner --> Vercel
    Dash --> Vercel
    Vercel --> Auth --> API
    API --> Agro
    API --> NLP
    API --> Vision
    API --> Voice
    API --> Surv
    Agro --> DB
    NLP --> LLM
    NLP --> Agro
    API --> OpenMeteo
    Surv --> DB
```

---

## Farmer-to-Expert & Offline Decision Workflow

```mermaid
sequenceDiagram
    autonumber
    actor F as Farmer (PWA / Mobile)
    participant IDB as Offline Cache (IndexedDB + SW)
    participant API as FastAPI Backend
    participant ML as ONNX Triage + FAO-56
    actor E as Agronomy Expert (Dashboard)

    F->>API: Register farm (nature preset, crop, family & extension contacts)
    API->>ML: Generate crop-stage calendar & Open-Meteo ET0 water budget
    ML-->>F: Localized guidance, alerts & weather-triggered calendar revisions
    F->>IDB: Save structured advisory offline & download native-language report
    F-->>F: Share summary via WhatsApp, SMS, or Web Share with family/extension
    F->>API: Capture leaf photo (live camera / QR / upload) + voice diary
    API->>ML: Run ConCaPlant ONNX inference (softmax >= 0.85 gate)
    ML-->>E: Route preliminary screening + uncertainty to expert review queue
    E->>API: Submit validation verdict (accepted/corrected/rejected) + sources
    API-->>F: Real-time SSE update + comprehension & self-reported impact log
```

---

## AI, Agronomy & Safety Pipeline

```mermaid
flowchart LR
    Input["Farmer Query / Photo / Soil Card"] --> Gate1["Deterministic Parsing (nlp.py / OCR Confirm / Image Quality)"]
    Gate1 --> Tools["FAO-56 Water Budget + 26-Crop Catalog + Weather Cache"]
    Gate1 --> Triage["ONNX Softmax Gate (>= 0.85) or Abstain / Model Unavailable"]
    Tools --> Synth["Grounded Advisory + Source Provenance + Timestamp"]
    Triage --> Review["Mandatory Human Expert Review Queue (No Autonomous Dosages)"]
    Synth --> Out["9-Language UI + Audio Playback + Native Report Download"]
    Review --> Out
```

---

## Additional Core Workflows

### 1. Adaptive Crop Calendar & Weather-Triggered Reassessment

```mermaid
flowchart TD
    Sow["Farm Registered + Crop Sown Date"] --> Stage["Compute Growth Stage & Kc (26-Crop Catalog)"]
    Stage --> Forecast["Fetch Open-Meteo 7-Day Forecast & ET0"]
    Forecast --> Check{"Heavy Rain (>12mm) or Heat Stress?"}
    Check -->|No| Keep["Keep Scheduled Irrigation & Field Tasks"]
    Check -->|Yes| Propose["Create Pending Calendar Revision + Evidence"]
    Propose --> Choice{"Farmer Decision"}
    Choice -->|Confirm| Shift["Update Action Due Date + Log Reason"]
    Choice -->|Reject| KeepOrig["Keep Original Schedule"]
    Shift --> Track["Compute On-Time Completion Rate (PS 03 Telemetry)"]
    Keep --> Track
    KeepOrig --> Track
```

### 2. QR Cross-Device Mobile Scanner & Expert Validation

```mermaid
sequenceDiagram
    autonumber
    actor E as Expert / FPO (Dashboard)
    participant API as FastAPI Scoped Session
    actor P as Farmer Phone (/scan)
    participant ONNX as ConCaPlant MobileNetV3

    E->>API: Generate 6-digit QR pairing token (farm-scoped)
    P->>API: Scan QR or enter 6-digit code
    P->>API: Capture / upload leaf photo + optional voice note
    API->>ONNX: Clean JPEG, center-crop 224x224, run CPU inference
    alt Softmax >= 0.85 & crop prefix matches
        ONNX-->>API: Preliminary label + top-3 candidates + latency (ms)
    else Low confidence / poor lighting / unsupported crop
        ONNX-->>API: Abstain ("uncertain" or "unsupported")
    end
    API-->>E: Push case to Expert Review Queue via SSE
    E->>API: Submit verdict (accepted / corrected / rejected) + source URL
    API-->>P: Deliver verified guidance to Farmer Workspace & Offline Cache
```

### 3. NLP Query Extraction & Grounded Chatbot Pipeline

```mermaid
flowchart TD
    Q["Farmer / Expert Question (9 Languages)"] --> NLP["nlp.py: Extract Crop, Intent, Rainfall, Area, Efficiency"]
    NLP --> Det["Deterministic Tools: FAO-56 Water Budget, Soil Card, Stage Calendar"]
    NLP --> RAG["Reviewed Knowledge Base (Expiry & Provenance Checked)"]
    Det --> Ground["Grounded Context Bundle (No Fabricated Metrics)"]
    RAG --> Ground
    Ground --> LLM{"Gemini / Groq Configured?"}
    LLM -->|Yes| Synth["Structured Synthesis + Citations + Confidence Limits"]
    LLM -->|No| Fallback["Deterministic Grounded Answer + Explicit Provider Status"]
    Synth --> Out["Safe Multilingual Response (No Autonomous Pesticide Dosages)"]
    Fallback --> Out
```

---

## AI Models & Observed Benchmark Analysis

### Model & Deterministic Engine Inventory

| Component | Engine / Artifact | Scope | Safety Gate / Fallback |
|---|---|---|---|
| **Leaf Disease Triage** | `ConCaPlant-d76fe187` (MobileNetV3 ONNX, 3×224×224 RGB) | 15 classes (`10` tomato, `3` potato, `2` bell-pepper) | Softmax `>= 0.85` + crop-prefix check; abstains below threshold or reports `model_unavailable` |
| **Crop Water & Stage** | `FAO-56-v1` (Deterministic Python) | All 26 catalog crops (vegetables, grains, pulses, fruits) | Uses Open-Meteo ET0 + `Kc` + soil/irrigation efficiency; marks `cached`/`stale` > 24h |
| **Disease Surveillance** | Haversine DBSCAN (Deterministic Python) | Regional consented case coordinates | Flags spatial clusters for expert investigation only |
| **NLP & Assistant** | `nlp.py` + `agents.py` + optional Gemini/Groq | Intent, unit, crop & parameter extraction + synthesis | Grounded strictly in verified farm records; reports `provider_unavailable` if keys absent |
| **Voice I/O** | Web Speech API + 16 kHz mono PCM WAV + optional BHASHINI | 9 regional languages | Editable transcript before saving; `provider_unavailable` when BHASHINI unset |

### Observed Benchmark Results (`ConCaPlant-d76fe187` on CPU ONNX Runtime)

All measurements below are directly observed from [docs/MODEL_EVALUATION.md](docs/MODEL_EVALUATION.md) (`ml/evaluate_pilot.py`, verified `2026-11-29` on CPU ONNX Runtime):

| Benchmark Input | Dataset / Source | Observed Top Score | Latency (CPU) | System Decision |
|---|---|---:|---:|---|
| Tomato Early Blight | PlantVillage (HTTPS JPEG) | `91.0%` | `2.88–11.09 ms` | Preliminary label issued -> Expert review |
| Potato Late Blight | PlantVillage (Original) | `93.9%` | `2.88–11.09 ms` | Preliminary label issued -> Expert review |
| Bell Pepper Bacterial Spot | PlantVillage (Original) | `93.2%` | `2.88–11.09 ms` | Preliminary label issued -> Expert review |
| Healthy Bell Pepper | PlantVillage (Original) | `90.6%` | `2.88–11.09 ms` | Preliminary label issued -> Expert review |
| Tomato Early Blight (Field) | Cropped PlantDoc (Held-out) | `48.2%` | `6.15 ms` | **Abstained** (`< 85%` gate) -> Expert review |
| Potato Late Blight (Field) | Cropped PlantDoc (Held-out) | `62.6%` | `5.14 ms` | **Abstained** (`< 85%` gate) -> Expert review |
| Non-plant Calibration Grid | Synthetic Control | `18.9%` | — | **Abstained** (`uncertain`) |
| Underexposed Leaf Fixture | Quality Control | — | — | **Abstained** (`image_quality`) |
| Onion Plot Photo | Unsupported Crop Control | — | — | **Rejected** (`unsupported` crop) |

```mermaid
xychart-beta
    title "ConCaPlant ONNX Top Softmax Score vs 85% Abstention Gate"
    x-axis ["Tomato EB (PV)", "Potato LB (PV)", "Pepper BS (PV)", "Healthy Pepper (PV)", "Potato LB (Field)", "Tomato EB (Field)", "Non-Plant Grid"]
    y-axis "Confidence (%)" 0 --> 100
    bar [91.0, 93.9, 93.2, 90.6, 62.6, 48.2, 18.9]
    line [85, 85, 85, 85, 85, 85, 85]
```

> **Evaluation Scope & Honesty Note**: On the 11 labeled PlantVillage demo samples, all 11 produced matching preliminary labels with `2.88–11.09 ms` CPU inference latency. On the 2 held-out Cropped PlantDoc field images, the `85%` abstention gate intentionally abstained (`0/2` coverage, `2/2` abstention) rather than emitting low-confidence field diagnoses. Independent Maharashtra field accuracy validation remains open; every uploaded photo is routed to human agronomy expert review.

---

## Surfaces & Key Capabilities

- **Public Editorial Website**: `http://localhost:3000` (and `/[locale]/technology`, `/crops`, `/features`, `/impact`, `/for-farmers`, `/for-organizations`, `/about`) with scroll-driven 3D soil/canopy storytelling and non-WebGL fallbacks.
- **Farmer Mobile PWA**: `http://localhost:3000/en/farmer`, `/mr/farmer`, `/hi/farmer` (+ `gu`, `pa`, `kn`, `ta`, `te`, `bn`) featuring:
  - Nature-based **Register your farm** presets (Vegetable Market Garden, Polyhouse, Irrigated Field Crop, Rainfed, Orchard) with attached farmer, family member, and extension worker contacts.
  - Localized Open-Meteo weather outlook, deterministic FAO-56 water planner, adaptable crop-stage calendar (add custom tasks, reschedule with reason, skip, accept/reject weather shifts), and Soil Health Card confirmation.
  - **Offline-friendly saved advisories** (IndexedDB + `localStorage` + Service Worker) with 1-click **WhatsApp**, **SMS**, **Web Share**, **Clipboard**, `.txt` export, and **native-language `.html` printable report downloads**.
  - Voice-first farm diary (Web Speech fallback + 16 kHz mono PCM WAV) and comprehension / self-reported impact logging.
- **Expert Intelligence Dashboard**: `http://localhost:3000/en/dashboard` with interactive pointer-tracked dotted workspace background, regional Leaflet cluster map, **Recharts Spider (Radar) Charts** for multi-axis farm readiness & PS 03 impact telemetry, integrated Mobile Connect & Crop Disease Scanner, 26-crop **Vegetable & Crop Intelligence** library, farm simulator, Haversine DBSCAN disease surveillance, registered contact management, native-language farm report downloads, and expert validation workflows.
- **Mobile QR Crop Scanner**: `http://localhost:3000/en/scan` with camera/upload screening, ConCaPlant ONNX leaf triage (`tomato`, `potato`, `pepper`), preliminary advisories, and expert case sync.
- **NLP + Grounded Farm Chatbot**: Floating drawer and inline assistant across Farmer & Dashboard workspaces powered by [backend/app/nlp.py](backend/app/nlp.py), deterministic FAO-56 & agronomy tools ([backend/app/agents.py](backend/app/agents.py)), reviewed knowledge retrieval ([backend/app/knowledge.py](backend/app/knowledge.py)), and optional Gemini / Groq synthesis grounded strictly in verified farm facts.
- **One-Click Live Demo & Firebase Auth**: Instant seeded 5-farm end-to-end preview workspace (`POST /api/v1/auth/demo-preview`) alongside scrypt account login and optional Firebase Google Sign-In (`POST /api/v1/auth/firebase`).
- **FastAPI Interactive API Docs**: `http://localhost:8010/docs`

## Supported Languages

English (`en`), Marathi (`mr`), Hindi (`hi`), Gujarati (`gu`), Punjabi (`pa`), Kannada (`kn`), Tamil (`ta`), Telugu (`te`), and Bengali (`bn`) with localized UI catalogs and `Noto Sans` / `Noto Sans Devanagari` typography.

## Local Setup

Install Python 3.11+, `uv`, and Node.js 22.12+ / 24 (`npm`). Local verification ran on Python 3.14.2 and Node 24.13.0.

Backend, from the project root:

```sh
cd backend
uv sync --extra vision
uv run alembic upgrade head
uv run python -m app.expert reviewer
DEMO_MODE=true DEMO_DATABASE_URL=sqlite:///kisanmitra-demo.db VISION_MODEL_PATH=../models/conc/model.onnx uv run uvicorn app.main:api --host 127.0.0.1 --port 8010
```

Frontend, in a second terminal:

```sh
cd frontend
npm ci
API_ORIGIN=http://127.0.0.1:8010 npm run dev -- --hostname 0.0.0.0 --port 3000
```

## Vercel Multi-Service Deployment

Root [vercel.json](vercel.json) configures Vercel Services with two deployable services:

- `backend` (`root: "backend"`, `framework: "fastapi"`, `entrypoint: "main:app"`) exposed on `/api/(.*)`
- `frontend` (`root: "frontend"`, `framework: "nextjs"`) exposed on `/(.*)`

For production serverless deployment on Vercel, set `DATABASE_URL` to a managed PostgreSQL database (for example Neon/Supabase/Vercel Postgres) plus optional `GEMINI_API_KEY` / `GROQ_API_KEY` / `PUBLIC_APP_URL` and Firebase Auth (`NEXT_PUBLIC_FIREBASE_*`, `FIREBASE_PROJECT_ID`) environment variables.

See [.env.example](.env.example) for database, `VISION_MODEL_PATH`, `GROQ_*`, `GEMINI_*`, `BHASHINI_*`, and `KNOWLEDGE_PATH` configuration.

## Verification Commands

```sh
cd backend && uv run python -m pytest -q
cd ../frontend && npm run test:unit && npm run build && npm run test:e2e
```
