"""Settings, read once from environment variables."""

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # The only place where the name is written.
    product_name: str = "Language App"
    database_url: str = "postgresql+psycopg://app:app@localhost:5432/app"
    content_dir: Path = REPO_ROOT / "content"
    static_dir: Path = REPO_ROOT / "frontend" / "dist"
    allowed_hosts: list[str] = ["localhost", "127.0.0.1"]
    # Moves "now" forward, so that returning mistakes can be tried without waiting.
    dev_clock_offset_days: int = 0


@lru_cache
def get_settings() -> Settings:
    return Settings()
