import os
from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import List, Optional
import secrets
import warnings


class Settings(BaseSettings):
    PROJECT_NAME: str = "MediSaarth AI Healthcare Platform"
    API_V1_STR: str = "/api/v1"

    # JWT — MUST be overridden via .env in production
    SECRET_KEY: str = "medisource-dev-secret-key-final-year-capstone-jwt"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480  # 8 hours

    # Ed25519 Digital Signature Keys (base64-encoded) — set via .env
    # Generate with: python -c "from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey; import base64; k=Ed25519PrivateKey.generate(); print(base64.b64encode(k.private_bytes_raw()).decode())"
    ED25519_PRIVATE_KEY_B64: Optional[str] = None
    ED25519_PUBLIC_KEY_B64: Optional[str] = None

    DATABASE_URL: str = "sqlite:///./medisource.db"

    # Google Gemini AI Integration
    GEMINI_API_KEY: Optional[str] = None
    GEMINI_MODEL: str = "gemini-flash-latest"

    # Upload directory — resolved to absolute path
    UPLOAD_DIR: str = "./uploads"

    CHROMA_PERSIST_DIR: str = "./chroma_db"

    # Dataset metadata
    INTERACTION_DATASET_VERSION: str = "1.0.0-seed-2026"
    INTERACTION_DATASET_SOURCE: str = "MediSaarth Clinical Seed Data (Academic Prototype)"
    MEDICINE_CATALOGUE_VERSION: str = "1.0.0-seed-2026"
    MEDICINE_CATALOGUE_SOURCE: str = "MediSaarth Academic Formulary (Indicative Pricing)"

    # CORS — comma-separated list of allowed origins
    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173"

    # Rate limiting (login attempts per minute per IP)
    LOGIN_RATE_LIMIT: int = 10

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="allow"
    )

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def upload_dir_abs(self) -> str:
        return os.path.abspath(self.UPLOAD_DIR)

    @property
    def BASE_DIR(self) -> str:
        return os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


settings = Settings()

# Warn if SECRET_KEY is the insecure default
if settings.SECRET_KEY == "medisource-dev-secret-key-final-year-capstone-jwt":
    warnings.warn(
        "[MediSaarth] SECRET_KEY is using the insecure development default. "
        "Set SECRET_KEY in your .env file for any non-development environment.",
        UserWarning,
        stacklevel=2
    )

# Ensure uploads directories exist (using absolute path)
_upload_abs = settings.upload_dir_abs
os.makedirs(_upload_abs, exist_ok=True)
os.makedirs(os.path.join(_upload_abs, "prescriptions"), exist_ok=True)
os.makedirs(os.path.join(_upload_abs, "signed_rx"), exist_ok=True)

