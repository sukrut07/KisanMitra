# Deployment & Local Execution

## Local Development

1. **Backend**:
   ```sh
   cd backend
   uv sync --extra vision
   uv run alembic upgrade head
   uv run python -m app.expert reviewer
   uv run uvicorn app.main:api --host 127.0.0.1 --port 8010
   ```
2. **Frontend**:
   ```sh
   cd frontend
   npm ci
   API_ORIGIN=http://127.0.0.1:8010 npm run dev -- --hostname 0.0.0.0 --port 3000
   ```
   Or build and run production mode:
   ```sh
   API_ORIGIN=http://127.0.0.1:8010 npm run build
   npm run start -- --hostname 0.0.0.0 --port 3000
   ```

## Containers (`compose.yaml`)
- Copy `.env.example` to `.env`, set `POSTGRES_PASSWORD`, and run `docker compose up --build`.
- Provision initial expert: `docker compose exec backend python -m app.expert reviewer`.
- Production checklist: TLS reverse proxy in front of Next.js, `APP_ENV=production`, managed secrets, regular PostgreSQL backups, and reverse-proxy rate limiting on `/api/v1/login` and `/api/v1/observations`.
