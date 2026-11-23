"""Cấu hình đọc từ biến môi trường / backend/.env (xem .env.example)."""

from functools import lru_cache
from pathlib import Path

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = BACKEND_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", env_file_encoding="utf-8", extra="ignore")

    rpc_url: str = "http://127.0.0.1:8545"
    chain_id: int = 31337

    pinata_jwt: SecretStr | None = None
    pinata_gateway: str = "https://gateway.pinata.cloud/ipfs/"
    max_upload_mb: int = 10
    # Thời hạn chữ ký ví cho upload IPFS (RBAC — app/services/upload_auth.py)
    upload_auth_ttl_seconds: int = 300

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
