"""MIRRORFRAME configuration. Every value can be overridden with an environment variable."""
import os
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MF_NAMESPACE = "https://mirrorframe.example/schema"


def _bool(name: str, default: bool) -> bool:
    return os.environ.get(name, str(default)).strip().lower() in ("1", "true", "yes", "on")


@dataclass
class Settings:
    # Where the SQLite file and image versions live.
    data_dir: Path = field(default_factory=lambda: Path(os.environ.get("MF_DATA_DIR", ROOT / "storage")))
    # Public base URL of this server; written into every SVG as the viewer reference.
    public_url: str = field(default_factory=lambda: os.environ.get("MF_PUBLIC_URL", "http://127.0.0.1:8000").rstrip("/"))
    frontend_dir: Path = field(default_factory=lambda: ROOT / "frontend")

    max_upload_bytes: int = field(default_factory=lambda: int(os.environ.get("MF_MAX_UPLOAD_BYTES", 10 * 1024 * 1024)))
    max_image_pixels: int = field(default_factory=lambda: int(os.environ.get("MF_MAX_IMAGE_PIXELS", 40_000_000)))
    max_image_side: int = field(default_factory=lambda: int(os.environ.get("MF_MAX_IMAGE_SIDE", 4096)))
    allowed_formats: tuple = ("PNG", "JPEG", "GIF", "WEBP", "BMP")

    session_ttl_seconds: int = field(default_factory=lambda: int(os.environ.get("MF_SESSION_TTL", 12 * 3600)))
    allow_registration: bool = field(default_factory=lambda: _bool("MF_ALLOW_REGISTRATION", True))

    # Rate limits: (max requests, window seconds) per client IP.
    rate_login: tuple = field(default_factory=lambda: (int(os.environ.get("MF_RATE_LOGIN", 10)), 60))
    rate_upload: tuple = field(default_factory=lambda: (int(os.environ.get("MF_RATE_UPLOAD", 30)), 60))

    # Extra origins allowed to call the API from a viewer hosted elsewhere (comma separated).
    cors_origins: tuple = field(default_factory=lambda: tuple(
        o.strip() for o in os.environ.get("MF_CORS_ORIGINS", "").split(",") if o.strip()))

    @property
    def db_path(self) -> Path:
        return Path(self.data_dir) / "mirrorframe.db"

    @property
    def frames_dir(self) -> Path:
        return Path(self.data_dir) / "frames"
