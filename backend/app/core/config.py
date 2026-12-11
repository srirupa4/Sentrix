import os
from pathlib import Path
from typing import List
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "SafeGrid AI"
    APP_VERSION: str = "2.0.0"
    APP_ENV: str = Field(default="development")
    ENVIRONMENT: str = Field(default="development")
    DEBUG: bool = True

    # Security & Secrets (loaded from env; dev fallback only in development)
    APP_SECRET_KEY: str = Field(default="")
    SECRET_KEY: str = Field(default="safegrid-dev-only-secret-change-in-production")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24
    EVIDENCE_TOKEN_TTL_SECONDS: int = 900

    # Database
    DATABASE_URL: str = "sqlite:///./safegrid.db"

    # Redis & Celery
    REDIS_URL: str = "redis://localhost:6379/0"
    CELERY_ALWAYS_EAGER: bool = False

    # AI Engine Configuration
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"
    AI_WEIGHTS_DIR: str = "./ai/models/weights"
    UCF_CRIME_ROOT_DIR: str = "./ai/datasets/raw/ucf_crime"
    UCF_CRIME_MANIFEST_PATH: str = "./ai/datasets/manifests/ucf_crime_manifest.json"

    # Storage Configuration
    STORAGE_DIR: str = "./storage"
    VIDEO_STORAGE_PATH: str = "./storage/videos"
    EVIDENCE_STORAGE_PATH: str = "./storage/evidence"
    RETENTION_DAYS: int = 30
    MAX_UPLOAD_SIZE_MB: int = 500
    MAX_DURATION_SECONDS: int = 1800
    ALLOWED_VIDEO_EXTENSIONS: List[str] = ["mp4", "mov", "webm", "avi", "mkv"]

    # Automation (n8n)
    N8N_WEBHOOK_URL: str = ""
    APP_PUBLIC_URL: str = ""  # Public frontend origin used to build reviewer links
    N8N_WEBHOOK_SECRET: str = "safegrid-n8n-dev-webhook-secret"
    N8N_MAX_RETRIES: int = 3

    # Network
    HOST: str = "0.0.0.0"
    PORT: int = 8000

    # System Notices & Disclaimers
    CORE_LIMITATION_NOTICE: str = (
        "AI identifies. Humans decide. SafeGrid records the evidence and decision. "
        "AI flags possible incidents. People verify evidence. Authorized responders decide what happens next."
    )
    AI_EVIDENCE_DISCLAIMER: str = (
        "AI-generated observation, may be wrong. Requires human review; model confidence is not proof."
    )
    CAMERA_STREAM_NOTICE: str = "Sample video, no live camera connected."
    ALARM_SIMULATION_NOTICE: str = "SIMULATED, no real alarm or emergency service is connected."

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def effective_secret_key(self) -> str:
        if self.APP_SECRET_KEY and self.APP_SECRET_KEY != "replace_with_generated_secret":
            return self.APP_SECRET_KEY
        return self.SECRET_KEY


settings = Settings()

# Ensure storage and AI artifact directories exist
for _dir in [
    settings.STORAGE_DIR,
    settings.VIDEO_STORAGE_PATH,
    settings.EVIDENCE_STORAGE_PATH,
    os.path.join(settings.STORAGE_DIR, "thumbnails"),
    settings.AI_WEIGHTS_DIR,
    os.path.dirname(settings.UCF_CRIME_MANIFEST_PATH),
]:
    Path(_dir).mkdir(parents=True, exist_ok=True)
