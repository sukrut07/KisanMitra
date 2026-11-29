# KisanMitra 2.0

A multilingual, software-first agricultural decision-support ecosystem addressing **PS 03 — Farmers: Climate and Crop Decisions**. KisanMitra unites an editorial 3D agricultural website, an offline-capable mobile PWA for farmers, and an analytical desktop intelligence dashboard backed by a single authorized FastAPI backend.

## Open the local surfaces

- **Public Website**: `http://localhost:3000` (and `/[locale]/technology`, `/crops`, `/features`, `/impact`, `/for-farmers`, `/for-organizations`, `/about`)
- **Marathi Farmer Mobile PWA**: `http://localhost:3000/mr/farmer` (also `/en/farmer`, `/hi/farmer`)
- **English Expert Intelligence Dashboard**: `http://localhost:3000/en/dashboard`
- **FastAPI Interactive API Docs**: `http://localhost:8010/docs`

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

See [.env.example](.env.example) for database, `VISION_MODEL_PATH`, `GROQ_*`, `GEMINI_*`, `BHASHINI_*`, and `KNOWLEDGE_PATH` configuration, [docs/PROBLEM_STATEMENT_MASTER.md](docs/PROBLEM_STATEMENT_MASTER.md) for the complete problem statement and architectural analogy, [docs/ARCHITECTURAL_WORKFLOW.md](docs/ARCHITECTURAL_WORKFLOW.md) for the end-to-end architecture and workflow diagrams, [docs/TECH_STACK.md](docs/TECH_STACK.md) for the complete technology inventory, and [docs/INDEX.md](docs/INDEX.md) for architecture, agronomy, and responsible AI documentation.

## Verification commands

```sh
cd backend && uv run python -m pytest -q
cd ../frontend && npm run test:unit && npm run build && npm run test:e2e
```
