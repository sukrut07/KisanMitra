# KisanMitra 2.0

A multilingual, software-first agricultural decision-support platform addressing **PS 03 — Farmers: Climate and Crop Decisions**. KisanMitra unites an editorial 3D agricultural website, an offline-capable mobile PWA for farmers, a mobile QR crop screening flow, and an analytical desktop intelligence dashboard backed by a single authorized FastAPI backend.

## Surfaces & Key Capabilities

- **Public Editorial Website**: `http://localhost:3000` (and `/[locale]/technology`, `/crops`, `/features`, `/impact`, `/for-farmers`, `/for-organizations`, `/about`)
- **Farmer Mobile PWA**: `http://localhost:3000/en/farmer`, `/mr/farmer`, `/hi/farmer` (+ `gu`, `pa`, `kn`, `ta`, `te`, `bn`) with weather outlook, FAO-56 water planner, crop calendar, Soil Health Card entry, voice diary, and offline queueing
- **Expert Intelligence Dashboard**: `http://localhost:3000/en/dashboard` with regional Leaflet cluster map, integrated Mobile Connect & Crop Disease Scanner, crop analytics, farm simulator, disease surveillance, knowledge library, and expert review workflows
- **Mobile QR Crop Scanner**: `http://localhost:3000/en/scan` with camera/upload screening, ConCaPlant ONNX leaf triage, preliminary advisories, and expert case sync
- **NLP + Grounded Farm Chatbot**: Floating drawer and inline assistant across Farmer & Dashboard workspaces powered by [backend/app/nlp.py](backend/app/nlp.py) (entity/unit/rainfall/efficiency/crop extraction), deterministic FAO-56 & agronomy tools ([backend/app/agents.py](backend/app/agents.py)), reviewed knowledge retrieval ([backend/app/knowledge.py](backend/app/knowledge.py)), and optional Gemini / Groq synthesis grounded strictly in verified farm facts
- **One-Click Live Demo & Firebase Auth**: Instant seeded 3-farm preview workspace (`POST /api/v1/auth/demo-preview`) alongside scrypt account login and optional Firebase Google Sign-In (`POST /api/v1/auth/firebase`)
- **FastAPI Interactive API Docs**: `http://localhost:8010/docs`

## Supported Languages

English (`en`), Marathi (`mr`), Hindi (`hi`), Gujarati (`gu`), Punjabi (`pa`), Kannada (`kn`), Tamil (`ta`), Telugu (`te`), and Bengali (`bn`) with localized UI catalogs and `Noto Sans Devanagari` typography.

## Local setup

Install Python 3.11+, `uv`, and Node.js 22.12+ / 24 (`npm`). Local verification ran on Python 3.14.2 and Node 24.13.0.

Backend, from the project root:

```sh
cd backend
uv sync --extra vision
uv run alembic upgrade head
uv run python -m app.expert reviewer
uv run uvicorn app.main:api --host 127.0.0.1 --port 8010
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

See [.env.example](.env.example) for database, `VISION_MODEL_PATH`, `GROQ_*`, `GEMINI_*`, `BHASHINI_*`, and `KNOWLEDGE_PATH` configuration, [docs/PROBLEM_STATEMENT_MASTER.md](docs/PROBLEM_STATEMENT_MASTER.md), [docs/ARCHITECTURAL_WORKFLOW.md](docs/ARCHITECTURAL_WORKFLOW.md), [docs/TECH_STACK.md](docs/TECH_STACK.md), and [docs/INDEX.md](docs/INDEX.md).

## Verification commands

```sh
cd backend && uv run python -m pytest -q
cd ../frontend && npm run test:unit && npm run build && npm run test:e2e
```
