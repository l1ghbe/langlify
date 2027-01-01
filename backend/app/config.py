"""Settings, read once from environment variables."""

import secrets
from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # The only place where the name is written.
    product_name: str = "Langlify"
    database_url: str = "postgresql+psycopg://app:app@localhost:5432/app"
    content_dir: Path = REPO_ROOT / "content"
    static_dir: Path = REPO_ROOT / "frontend" / "dist"
    allowed_hosts: list[str] = ["localhost", "127.0.0.1"]
    # Signs access tokens. Empty: a new one at every start, which is enough for one process, because
    # the browser then quietly gets a new access token. Several processes need the same secret.
    jwt_secret: str = ""
    # Signing in with Google. Empty: the button is not shown.
    google_client_id: str = ""
    google_client_secret: str = ""
    # The address that the browser sees. Google sends people back only to an address it knows, so
    # it is set here and never taken from a request.
    public_url: str = "http://localhost:8000"
    # Turn on wherever the app is opened over HTTPS.
    secure_cookies: bool = False
    # Turn on behind the proxy of a cloud: it names the address of the visitor in a header.
    behind_proxy: bool = False
    # Moves "now" forward, so that returning mistakes can be tried without waiting.
    dev_clock_offset_days: int = 0

    @field_validator("database_url")
    @classmethod
    def name_the_driver(cls, url: str) -> str:
        """Database services show the address without the name of the Python driver."""
        for start in ("postgres://", "postgresql://"):
            if url.startswith(start):
                return "postgresql+psycopg://" + url.removeprefix(start)
        return url


@lru_cache
def get_settings() -> Settings:
    return Settings()


# Made once at the start. Made at the first use, two requests at the same time got two keys,
# and one of the new sessions was lost at once.
_RANDOM_SECRET = secrets.token_urlsafe(48)


def get_jwt_secret() -> str:
    return get_settings().jwt_secret or _RANDOM_SECRET
