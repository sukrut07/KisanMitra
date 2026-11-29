FROM python:3.13-slim
WORKDIR /srv
COPY --from=ghcr.io/astral-sh/uv:0.9.27 /uv /usr/local/bin/uv
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --extra vision
COPY app app
COPY migrations migrations
COPY alembic.ini .
ENV PATH="/srv/.venv/bin:$PATH"
CMD ["sh","-c","alembic upgrade head && exec uvicorn app.main:api --host 0.0.0.0 --port 8000"]
