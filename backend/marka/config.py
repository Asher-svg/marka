"""Runtime configuration, read once from environment variables.

Everything has a working default so `uvicorn marka.main:app` runs on a fresh
laptop. Set MARKA_* variables (or a backend/.env file) to change behaviour.
"""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent


def _load_dotenv() -> None:
    env = BACKEND_DIR / ".env"
    if not env.exists():
        return
    for line in env.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


_load_dotenv()


def _float(name: str, default: float) -> float:
    try:
        return float(os.environ.get(name, default))
    except ValueError:
        return default


@dataclass(frozen=True)
class Settings:
    data_dir: Path = field(
        default_factory=lambda: Path(os.environ.get("MARKA_DATA_DIR", BACKEND_DIR / "data"))
    )
    database_url: str = os.environ.get("MARKA_DATABASE_URL", "")
    # "auto": Claude when a key exists, else the local Ollama model if it is
    # running, else the offline baseline.
    provider: str = os.environ.get("MARKA_PROVIDER", "auto")
    model: str = os.environ.get("MARKA_MODEL", "claude-opus-5-5")
    # Local open-source vision model served by Ollama (no API key needed).
    local_url: str = os.environ.get("MARKA_LOCAL_URL", "http://127.0.0.1:11434")
    local_model: str = os.environ.get("MARKA_LOCAL_MODEL", "qwen2.5vl:3b")
    # One pass per answer by default: a 3B model takes ~3 min per pass on 8 GB.
    local_samples: int = int(os.environ.get("MARKA_LOCAL_SAMPLES", "1"))
    local_confidence_cap: float = _float("MARKA_LOCAL_CONFIDENCE_CAP", 0.7)
    # How many independent gradings are compared for the consistency signal.
    samples: int = int(os.environ.get("MARKA_SAMPLES", "2"))
    review_threshold: float = _float("MARKA_REVIEW_THRESHOLD", 0.75)
    ocr_engine: str = os.environ.get("MARKA_OCR", "auto")  # auto | rapidocr | trocr | none
    secret: str = os.environ.get("MARKA_SECRET", "marka-dev-secret-change-me")
    cors_origins: tuple[str, ...] = tuple(
        o.strip()
        for o in os.environ.get(
            "MARKA_CORS",
            "http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:5174,http://localhost:5174",
        ).split(",")
        if o.strip()
    )

    @property
    def db_url(self) -> str:
        return self.database_url or f"sqlite:///{self.data_dir / 'marka.db'}"

    @property
    def uploads(self) -> Path:
        return self.data_dir / "uploads"


settings = Settings()
settings.data_dir.mkdir(parents=True, exist_ok=True)
settings.uploads.mkdir(parents=True, exist_ok=True)
