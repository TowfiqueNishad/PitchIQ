"""Application configuration loaded from environment variables / backend/.env."""
from __future__ import annotations

from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_DIR = Path(__file__).resolve().parent.parent
BACKEND_DIR = Path(__file__).resolve().parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=[str(BACKEND_DIR / ".env"), str(ROOT_DIR / ".env")],
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "PitchIQ API"
    app_version: str = "1.0.0"
    api_prefix: str = "/api/v1"

    database_url: str = f"sqlite:///{(BACKEND_DIR / 'pitchiq.db').as_posix()}"
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    pitchiq_api_key: str = ""
    rate_limit: str = "120/minute"

    # Optional AI Cricket Assistant
    llm_provider: str = "gemini"  # gemini | anthropic | openai
    llm_api_key: str = ""
    llm_model: str = ""

    # Paths
    data_dir: Path = ROOT_DIR / "data"
    artifacts_dir: Path = ROOT_DIR / "ml" / "artifacts"
    figures_dir: Path = ROOT_DIR / "notebook" / "figures"

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def assistant_enabled(self) -> bool:
        return bool(self.llm_api_key and self.llm_api_key.strip())


settings = Settings()
