"""Central configuration, read once from environment variables / .env."""
from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")


def _bool(name: str, default: bool) -> bool:
    return os.getenv(name, str(default)).strip().lower() in ("1", "true", "yes", "on")


def _resolve_path(value: str) -> Path:
    path = Path(value)
    return path if path.is_absolute() else (BASE_DIR / path).resolve()


_INSECURE_SECRETS = {"", "change-me", "change-me-to-a-long-random-string"}


def _require_secret(name: str, min_length: int = 32) -> str:
    value = os.getenv(name, "").strip()
    if value in _INSECURE_SECRETS or len(value) < min_length:
        raise RuntimeError(
            f"CRITICAL: {name} must be set to a random string of at least {min_length} characters."
        )
    return value


class Settings:
    DATABASE_URL: str = os.getenv("DATABASE_URL", "").strip() or f"sqlite:///{(BASE_DIR / 'tracemark.db').as_posix()}"
    CORS_ORIGINS: list[str] = [
        o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",") if o.strip()
    ]
    PUBLIC_BASE_URL: str = os.getenv("PUBLIC_BASE_URL", "").strip().rstrip("/")
    STORAGE_DIR: Path = _resolve_path(os.getenv("STORAGE_DIR", "./storage"))
    MAX_UPLOAD_BYTES: int = int(float(os.getenv("MAX_UPLOAD_MB", "50")) * 1024 * 1024)

    FINGERPRINT_SECRET: str = _require_secret("FINGERPRINT_SECRET", min_length=32)
    MIN_MATCH_CONFIDENCE: float = float(os.getenv("MIN_MATCH_CONFIDENCE", "70"))

    RAZORPAY_WEBHOOK_SECRET: str = os.getenv("RAZORPAY_WEBHOOK_SECRET", "").strip()
    DEFAULT_DOCUMENT_ID: str = os.getenv("DEFAULT_DOCUMENT_ID", "").strip()
    ALLOW_SIMULATION: bool = _bool("ALLOW_SIMULATION", True)

    REVOKE_WEBHOOK_URL: str = os.getenv("REVOKE_WEBHOOK_URL", "").strip()
    REVOKE_WEBHOOK_TOKEN: str = os.getenv("REVOKE_WEBHOOK_TOKEN", "").strip()

    RESEND_API_KEY: str = os.getenv("RESEND_API_KEY", "").strip()
    RESEND_FROM: str = os.getenv("RESEND_FROM", "TraceMark <onboarding@resend.dev>").strip()
    WHATSAPP_TOKEN: str = os.getenv("WHATSAPP_TOKEN", "").strip()
    WHATSAPP_PHONE_NUMBER_ID: str = os.getenv("WHATSAPP_PHONE_NUMBER_ID", "").strip()

    @property
    def masters_dir(self) -> Path:
        return self.STORAGE_DIR / "masters"

    @property
    def deliveries_dir(self) -> Path:
        return self.STORAGE_DIR / "deliveries"


settings = Settings()
settings.masters_dir.mkdir(parents=True, exist_ok=True)
settings.deliveries_dir.mkdir(parents=True, exist_ok=True)
