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
    allowed_origins: str = ""
    pitchiq_api_key: str = ""
    rate_limit: str = "120/minute"

    # Optional AI Cricket Assistant (backend-only secrets, never sent to browser)
    llm_provider: str = "gemini"  # gemini | anthropic | openai
    llm_api_key: str = ""
    gemini_api_key: str = ""
    anthropic_api_key: str = ""
    llm_model: str = ""

    # Paths
    data_dir: Path = ROOT_DIR / "data"
    artifacts_dir: Path = ROOT_DIR / "ml" / "artifacts"
    figures_dir: Path = ROOT_DIR / "notebook" / "figures"

    @property
    def cors_origin_list(self) -> List[str]:
        raw = self.allowed_origins.strip() or self.cors_origins
        return [o.strip().rstrip("/") for o in raw.split(",") if o.strip()]

    @property
    def effective_llm_api_key(self) -> str:
        if self.llm_api_key.strip():
            return self.llm_api_key.strip()
        if self.gemini_api_key.strip():
            return self.gemini_api_key.strip()
        if self.anthropic_api_key.strip():
            return self.anthropic_api_key.strip()
        return ""

    @property
    def effective_llm_provider(self) -> str:
        if self.llm_api_key.strip():
            return self.llm_provider.strip().lower()
        if self.gemini_api_key.strip():
            return "gemini"
        if self.anthropic_api_key.strip():
            return "anthropic"
        return self.llm_provider.strip().lower()

    @property
    def assistant_enabled(self) -> bool:
        return bool(self.effective_llm_api_key)


settings = Settings()
