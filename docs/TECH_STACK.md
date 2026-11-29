# KisanMitra 2.0 — Complete Tech Stack

> Every version and usage status below reflects the verified repository configuration (`frontend/package.json`, `backend/pyproject.toml`, `compose.yaml`, Dockerfiles, and installed `.venv` / `node_modules`).

## 1. Runtime, Tooling & Deployment

| Component | Version / Spec | Purpose |
|---|---|---|
| **Node.js** | `v24.13.0` (Docker: `node:24-alpine`) | Frontend build and SSR runtime |
| **npm** | Lockfile `frontend/package-lock.json` | Frontend package management and scripts |
| **Python** | `3.14.2` local (`requires-python >=3.11`, Docker: `python:3.13-slim`) | Backend API, agronomy math, ML scripts |
| **uv** | Lockfile `backend/uv.lock` | Deterministic Python environment & dependency management |
| **Docker Compose** | `compose.yaml` (`postgres:17-alpine`, backend, frontend) | Multi-service production container orchestration |
| **Git** | Standard VCS | Source control |

---

## 2. Frontend Architecture (`frontend/`)

### Core Framework, Styling & Typography
| Technology | Declared | Installed | Role in Project |
|---|---|---|---|
| **Next.js** | `^16.0.0` | `16.4.6` | App Router (`next dev/build --webpack`), RSC/SSR, same-origin `/api/v1/*` proxy rewrite |
| **React & React DOM** | `^19.2.0` | `19.3.1` | UI component rendering across Marketing, Farmer PWA, and Dashboard |
| **TypeScript** | `^5.9.0` | `5.9.3` | Static type checking across all TSX/TS modules |
| **Tailwind CSS** | `^4.1.0` | `4.3.5` | Utility & token stylesheet (`@tailwindcss/postcss` `4.3.5`) |
| **next/font/google** | Built-in | Next `16.4.6` | Self-hosted `Cormorant Garamond`, `Manrope`, `Geist`, `Geist Mono`, `Noto Sans Devanagari` |
| **Lucide React** | `^0.577.0` | `0.577.0` | Consistent vector iconography across all three surfaces |

### 3D Graphics & Scroll Storytelling (Isolated to Marketing Routes Only)
| Technology | Declared | Installed | Role in Project |
|---|---|---|---|
| **Three.js** | `^0.187.0` | `0.187.0` | Procedural 3D farm island geometry, soil strata, root segments, instanced vegetation & rain |
| **React Three Fiber** | `^9.8.2` | `9.8.2` | Declarative single `<Canvas>` WebGL rendering (`FarmCanvas.tsx`, dynamic `ssr: false`) |
| **GSAP + ScrollTrigger** | `^3.15.1` | `3.15.1` | Scroll-synchronized 3D camera rig and layer transitions (`ScrollProvider.tsx`) |
| **Lenis** | `^1.3.29` | `1.3.29` | Smooth scrolling synchronized to `gsap.ticker` |
| **Motion** | `^14.14.0` | `14.14.0` | Lightweight entrance transitions (`Reveal.tsx`) |

### Farmer Mobile PWA & Offline Infrastructure
| Technology | Declared | Installed | Role in Project |
|---|---|---|---|
| **Service Worker (`sw.js`) & Manifest** | Custom Web API | — | App shell & `/offline.html` precaching, installable standalone PWA (`manifest.webmanifest`) |
| **Dexie.js** | `^4.4.7` | `4.4.7` | IndexedDB offline storage (`kisanmitra-offline`) for diary queues & bounded snapshot cache |
| **HTML5 Canvas & Web Speech API** | Browser API | — | Audio recording waveform visualizer, runtime `SpeechRecognition` / `SpeechSynthesis` fallback |
| **Server-Sent Events (`EventSource`)** | Browser API | — | Real-time cookie-authenticated farm event sync with 5s polling fallback |

### Desktop Intelligence Dashboard (`/[locale]/dashboard`)
| Technology | Declared | Installed | Role in Project |
|---|---|---|---|
| **Recharts** | `^3.11.2` | `3.11.2` | Crop distribution and analytical charts |
| **Leaflet** | `^1.9.4` | `1.9.4` | Interactive OpenStreetMap regional farm map and DBSCAN cluster circles (`ssr: false`) |

### Installed Utility / Expansion Packages (`frontend/package.json`)
The following packages are declared and installed in `frontend/package.json` for schema, internationalization, hook, and UI-layer extensions (note: runtime localization currently uses `frontend/app/strings.ts`, `frontend/data/marketingContent.ts`, and `frontend/messages/{en,mr,hi}.json`, while Leaflet and Dexie are used directly via their core APIs):
- **3D / Animation helpers**: `@react-three/drei` (`10.7.9`), `@gsap/react` (`2.1.2`)
- **UI & Theme helpers**: `clsx` (`2.1.1`), `tailwind-merge` (`3.7.1`), `class-variance-authority` (`0.7.1`), `next-themes` (`0.4.6`), `sonner` (`2.0.8`)
- **Data, Validation & Hooks**: `@tanstack/react-query` (`5.108.4`), `zod` (`4.6.7`), `dexie-react-hooks` (`4.4.0`), `react-leaflet` (`5.0.0`), `next-intl` (`4.16.2`)
- **Type definitions**: `@types/node` (`24.19.4`), `@types/react` (`19.3.3`), `@types/three` (`0.187.0`), `@types/leaflet` (`1.9.23`)

---

## 3. Backend API, Database & Domain Services (`backend/`)

### Web API, Validation & Configuration
| Package | Installed Version | Role in Project |
|---|---|---|
| **FastAPI** | `0.165.0` | Modular monolith REST + SSE API (`/api/v1/*`, Swagger at `/docs`) |
| **Uvicorn** | `0.55.0` | ASGI HTTP server |
| **Starlette** | `1.10.0` | Underlying ASGI routing, `StreamingResponse` (SSE), `TestClient` |
| **Pydantic** | `2.14.4` | Request/response validation, JSON schemas, agent output validation |
| **Pydantic Settings** | `2.16.3` | Typed `.env` settings (`backend/app/config.py`) |
| **python-dotenv** | `1.2.4` | `.env` file loading |
| **python-multipart** | `0.0.34` | Multipart image & Soil Health Card PDF upload parsing |
| **HTTPX** | `0.29.0` | Outbound async/sync HTTP calls to Open-Meteo, Groq, Gemini, BHASHINI |

### Persistence, Migrations & Security
| Technology / Package | Installed Version | Role in Project |
|---|---|---|
| **SQLAlchemy Core** | `2.1.9` | Relational tables, farm-scoped/org-scoped queries (`backend/app/db.py`) |
| **Alembic** | `1.20.1` | Versioned additive schema migrations (`backend/migrations/versions/`) |
| **SQLite** | Python built-in | Zero-config local & isolated test database (`sqlite:///kisanmitra.db`) |
| **PostgreSQL + psycopg** | `postgres:17-alpine` / `psycopg 3.3.9` | Production relational database via `compose.yaml` |
| **hashlib `scrypt` & SHA-256** | Python stdlib (`hmac`, `secrets`) | Salted password hashing and `HttpOnly`, `SameSite=Strict` session digests |

---

## 4. AI, ML, Agronomy, Vision & OCR Stack

| Component | Technology / Version | Role in Project |
|---|---|---|
| **Crop Disease Vision Inference** | **ONNX Runtime** `1.32.0` (`[project.optional-dependencies].vision`) | CPU inference on pinned `ConCaPlant-d76fe187` MobileNetV3 ONNX checkpoint (`models/conc/model.onnx`) covering Tomato, Potato & Bell Pepper (15 classes) |
| **Model Training Pipeline (`ml/train.py`)** | **PyTorch** + **torchvision** (EfficientNet-B0, invoked via `uv run --with`) | Group-split manifest validation, duplicate detection, temperature scaling, TorchScript export & field evaluation |
| **Image Processing** | **Pillow** `13.0.0` | Upload format/dimension verification, EXIF stripping, JPEG normalization, contrast quality gates |
| **Geospatial Disease Clustering** | **NumPy** `2.5.5` + Python math (`surveillance.py`) | Exact great-circle **Haversine DBSCAN** clustering over consented farm coordinates |
| **Irrigation & Crop Math** | Deterministic Python (`intelligence.py`, `agronomy.py`, `twin.py`) | **FAO-56** crop evapotranspiration (`ETc = ET0 × Kc`), stage calendars, Climate-to-Action reassessment, crop rotation |
| **Soil Health Card OCR** | **pypdfium2** `5.15.2` + **Tesseract OCR** `5.5.2` (Leptonica `1.87.0`) | First-page PDF rasterization and bounded text extraction (`eng` installed locally; manual verification UI) |
| **Agent Harness & RAG** | Structured Python pipeline (`agents.py`, `knowledge.py`) | Multi-node read-only workflow over curated ICAR/IMD/FAO JSON catalog + DB excerpts, prompt-injection neutralization |
| **Optional MCP Server** | **Model Context Protocol Python SDK** (`mcp` via `uv run --with mcp`) | Optional `FastMCP` tool server (`backend/app/mcp_server.py`) |

---

## 5. External Services & Optional Cloud Providers

| Provider | Protocol / Integration | Purpose & Fallback Behavior |
|---|---|---|
| **Open-Meteo Forecast API** | HTTPS REST (`intelligence.py`) | Live 7-day weather & FAO ET₀; 30-min cache + 24h bounded stale fallback (`503` if uncached & unreachable) |
| **Groq API** *(optional)* | HTTPS Chat Completions JSON mode (`GROQ_API_KEY` + `GROQ_MODEL`) | Optional LLM intent routing; falls back cleanly to deterministic local keyword routing |
| **Google Gemini API** *(optional)* | HTTPS `generateContent` JSON mode (`GEMINI_API_KEY` + `GEMINI_MODEL`) | Optional LLM intent routing; falls back cleanly to deterministic local keyword routing |
| **BHASHINI** *(optional)* | Server-side Dhruva inference REST (`BHASHINI_*`) | Optional regional ASR/TTS (`en`, `mr`, `hi`); returns `provider_unavailable` for browser Web Speech / text fallback when unconfigured |
| **OpenStreetMap** | Leaflet raster tile layer (`tile.openstreetmap.org`) | Geospatial context layer in Desktop Intelligence Dashboard |

---

## 6. Testing & Verification Stack

| Tool | Installed Version | Scope |
|---|---|---|
| **Pytest** | `9.2.0` (`[dependency-groups].dev`) | 17 backend API, auth/isolation, OCR/diary, ONNX vision, DBSCAN, Twin & SSE tests (`backend/tests/`) |
| **Vitest** | `5.1.2` (`@testing-library/react` `16.3.3`, `jest-dom` `8.0.0`) | Frontend localization & crop-scoping unit tests (`frontend/tests/unit.test.ts`) |
| **Playwright** | `1.65.1` (`@playwright/test`, Chromium) | Multi-session mobile (`390×844`) & desktop E2E journeys, offline reload, live Open-Meteo, reduced-motion checks (`frontend/tests/journey.spec.ts`) |
