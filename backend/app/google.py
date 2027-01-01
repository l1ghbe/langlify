"""Signing in with Google: OAuth 2.0 authorization code flow with PKCE, and OpenID Connect on top.

OAuth gives a code that only this server can exchange. OpenID Connect adds the ID token: a signed
statement of Google about who the person is. No database here."""

import base64
import hashlib
import hmac
import secrets
from dataclasses import dataclass
from functools import lru_cache
from typing import Any
from urllib.parse import urlencode

import httpx
import jwt

from app.config import get_settings

ISSUER = "https://accounts.google.com"
# The older form of the same name. Google says that both are possible.
ISSUERS = (ISSUER, "accounts.google.com")
# From https://accounts.google.com/.well-known/openid-configuration
AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_URL = "https://oauth2.googleapis.com/token"  # noqa: S105
KEYS_URL = "https://www.googleapis.com/oauth2/v3/certs"
CALLBACK_PATH = "/api/auth/google/callback"


class GoogleError(Exception):
    """Google did not answer, or its answer cannot be trusted."""


@dataclass(frozen=True, slots=True)
class Flow:
    """What the browser keeps between leaving for Google and coming back."""

    # Comes back in the address: the answer belongs to this browser.
    state: str
    # Comes back inside the ID token: the token was made for this sign-in.
    nonce: str
    # Its hash goes first, the value itself only with the code. A stolen code is useless.
    verifier: str


@dataclass(frozen=True, slots=True)
class GoogleIdentity:
    # The only thing about a Google account that never changes. An email can change.
    subject: str
    email: str
    is_email_verified: bool
    name: str


def new_flow() -> Flow:
    return Flow(*(secrets.token_urlsafe(32) for _ in range(3)))


def _challenge(verifier: str) -> str:
    digest = hashlib.sha256(verifier.encode()).digest()
    return base64.urlsafe_b64encode(digest).rstrip(b"=").decode()


class Google:
    def __init__(
        self, client_id: str, client_secret: str, public_url: str, http: httpx.Client
    ) -> None:
        self._client_id = client_id
        self._client_secret = client_secret
        self._redirect_uri = public_url.rstrip("/") + CALLBACK_PATH
        self._http = http
        self._keys: jwt.PyJWKSet | None = None

    def address(self, flow: Flow) -> str:
        """Where the browser goes to sign in."""
        query = {
            "client_id": self._client_id,
            "redirect_uri": self._redirect_uri,
            "response_type": "code",
            # Only who it is. No access to mail, files or anything else.
            "scope": "openid email profile",
            "state": flow.state,
            "nonce": flow.nonce,
            "code_challenge": _challenge(flow.verifier),
            "code_challenge_method": "S256",
            "prompt": "select_account",
        }
        return f"{AUTHORIZE_URL}?{urlencode(query)}"

    def identify(self, code: str, flow: Flow) -> GoogleIdentity:
        """Exchanges the code and reads the ID token. The access token is not kept: not needed."""
        sent = {
            "grant_type": "authorization_code",
            "code": code,
            "client_id": self._client_id,
            "client_secret": self._client_secret,
            "redirect_uri": self._redirect_uri,
            "code_verifier": flow.verifier,
        }
        answer = self._ask("POST", TOKEN_URL, sent)
        return self._read(answer.get("id_token"), flow.nonce)

    def _ask(self, method: str, url: str, sent: dict[str, str] | None = None) -> dict[str, Any]:
        try:
            response = self._http.request(method, url, data=sent)
            response.raise_for_status()
            answer = response.json()
        except (httpx.HTTPError, ValueError) as error:
            # The name only: the message could hold the code or the secret.
            raise GoogleError(type(error).__name__) from None
        if not isinstance(answer, dict):
            raise GoogleError("not an object")
        return answer

    def _key(self, kid: str) -> jwt.PyJWK:
        """Google changes its keys from time to time, so an unknown one is asked for again."""
        for is_fresh in (False, True):
            if is_fresh or self._keys is None:
                self._keys = jwt.PyJWKSet.from_dict(self._ask("GET", KEYS_URL))
            for key in self._keys.keys:
                if key.key_id == kid:
                    return key
        raise GoogleError("unknown key")

    def _read(self, token: object, nonce: str) -> GoogleIdentity:
        if not isinstance(token, str):
            raise GoogleError("no ID token")
        try:
            claims = jwt.decode(
                token,
                self._key(str(jwt.get_unverified_header(token).get("kid"))),
                # Never taken from the token itself: it could ask for no signature at all.
                algorithms=["RS256"],
                # The token was made for this app, not for some other one.
                audience=self._client_id,
                issuer=ISSUERS,
                # The clocks of two computers are never quite the same.
                leeway=30,
                options={"require": ["sub", "aud", "iss", "exp", "iat", "nonce"]},
            )
        except jwt.PyJWTError as error:
            raise GoogleError(type(error).__name__) from None
        if not hmac.compare_digest(str(claims["nonce"]).encode(), nonce.encode()):
            raise GoogleError("another nonce")
        email = str(claims.get("email", "")).strip().lower()
        return GoogleIdentity(
            subject=str(claims["sub"]),
            email=email,
            # Google sends true, or "true" as text.
            is_email_verified=bool(email) and claims.get("email_verified") in (True, "true"),
            name=str(claims.get("given_name") or claims.get("name") or email.split("@")[0])[:60],
        )


@lru_cache
def get_google() -> Google | None:
    """None: the keys are not set, and there is no such button."""
    settings = get_settings()
    if not (settings.google_client_id and settings.google_client_secret):
        return None
    return Google(
        settings.google_client_id,
        settings.google_client_secret,
        settings.public_url,
        httpx.Client(timeout=10, follow_redirects=False),
    )
