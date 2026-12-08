"""
Application configuration.

All settings are loaded from environment variables (via .env in local dev,
or injected directly in containerized/production environments). Nothing
sensitive is ever hardcoded here — see .env.example for the full list of
variables this service expects.
"""
from functools import lru_cache
from typing import List

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # --- App ---
    APP_NAME: str = "Bug Bounty Automation Platform"
    ENVIRONMENT: str = Field(default="development")  # development | staging | production
    DEBUG: bool = Field(default=False)
    API_V1_PREFIX: str = "/api/v1"

    # --- Security / JWT ---
    SECRET_KEY: str = Field(..., description="Required. Set via environment variable, never hardcoded.")
    JWT_ALGORITHM: str = "HS256"
    GOOGLE_CLIENT_ID: str | None = Field(default=None)
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # --- Database ---
    DATABASE_URL: str = Field(..., description="postgresql+psycopg2://user:pass@host:5432/db")
    DATABASE_URL_ASYNC: str | None = None

    # --- Redis / Celery ---
    REDIS_URL: str = Field(default="redis://redis:6379/0")
    CELERY_BROKER_URL: str | None = None
    CELERY_RESULT_BACKEND: str | None = None

    # --- CORS ---
    CORS_ORIGINS: List[str] = Field(default_factory=lambda: ["http://localhost:3000"])

    # --- Scanner tool binaries (paths inside worker container) ---
    SUBFINDER_BIN: str = "subfinder"
    HTTPX_BIN: str = "httpx"
    KATANA_BIN: str = "katana"
    NUCLEI_BIN: str = "nuclei"
    NUCLEI_TEMPLATES_DIR: str = "/root/nuclei-templates"
    NAABU_BIN: str = "naabu"
    FFUF_BIN: str = "ffuf"

    # --- Rate limits / safety ---
    MAX_CONCURRENT_JOBS_PER_PROGRAM: int = 3
    SCAN_TIMEOUT_SECONDS: int = 3600

    @field_validator("CELERY_BROKER_URL", mode="before")
    @classmethod
    def default_broker(cls, v, info):
        return v or info.data.get("REDIS_URL")

    @field_validator("CELERY_RESULT_BACKEND", mode="before")
    @classmethod
    def default_backend(cls, v, info):
        return v or info.data.get("REDIS_URL")


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
