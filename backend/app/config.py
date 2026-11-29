"""Centralized environment-backed settings for KisanMitra backend."""

from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


_BACKEND_DIR = Path(__file__).resolve().parents[1]
_REPO_ROOT = _BACKEND_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(str(_REPO_ROOT / ".env"), str(_BACKEND_DIR / ".env")),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    public_app_url: str = ""
    demo_mode: bool = False
    demo_database_url: str = "sqlite:///kisanmitra-demo.db"
    database_url: str = "sqlite:///kisanmitra.db"
    app_env: str = "development"
    vision_model_path: str = ""
    knowledge_path: str = ""

    groq_api_key: str = ""
    groq_model: str = ""
    gemini_api_key: str = ""
    gemini_model: str = ""

    bhashini_user_id: str = ""
    bhashini_api_key: str = ""
    bhashini_pipeline_id: str = ""
    bhashini_inference_url: str = "https://dhruva-api.bhashini.gov.in/services/inference/pipeline"

    surveillance_eps_km: float = 25.0
    surveillance_min_samples: int = 2

    firebase_project_id: str = ""
    firebase_web_api_key: str = ""


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
