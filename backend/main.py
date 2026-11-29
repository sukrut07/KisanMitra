"""ASGI entrypoint exposing the FastAPI application for Vercel and Uvicorn."""

from app.main import api, app

__all__ = ["api", "app"]
