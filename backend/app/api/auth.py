"""HTTP routes for accounts. Both tokens live in cookies that a script cannot read."""

import hmac
import logging
import re
from dataclasses import asdict
from datetime import timedelta
from typing import Annotated, cast

from fastapi import APIRouter, Cookie, Depends, Request, Response
from fastapi.responses import JSONResponse, RedirectResponse

from app.api.deps import ACCESS_COOKIE, NowDep, SecretDep, SessionDep, SettingsDep, UserDep
from app.api.schemas import AppOut, DeleteIn, JoinIn, MeOut, PasswordIn, SignInIn, SignUpIn
from app.config import Settings
from app.content import BaseLanguage
from app.google import ISSUERS, Flow, Google, GoogleError, get_google, new_flow
from app.security import ACCESS_LIFETIME, new_access_token, seal, unseal
from app.services.accounts import (
    REFRESH_LIFETIME,
    EmailTakenError,
    OpenSession,
    PasswordNeededError,
    TooManyFailuresError,
    UnconfirmedEmailError,
    WrongPasswordError,
    change_password,
    close_session_of,
    delete_account,
    join_google,
    open_session,
    refresh,
    sign_in,
    sign_in_with_google,
    sign_up,
)

router = APIRouter(prefix="/api")

REFRESH_COOKIE = "refresh"
# The browser sends the refresh token only where it is needed.
REFRESH_PATH = "/api/auth"

RefreshCookie = Annotated[str | None, Cookie(alias=REFRESH_COOKIE)]

# Between leaving for Google and coming back. And after that, if the password is needed once.
GOOGLE_COOKIE = "google"
GOOGLE_LIFETIME = timedelta(minutes=10)
GoogleCookie = Annotated[str | None, Cookie(alias=GOOGLE_COOKIE)]
GoogleDep = Annotated[Google | None, Depends(get_google)]
_SCREEN = re.compile(r"/(?!api(/|$))([a-z0-9-]+(/[a-z0-9-]+)*/?)?")

log = logging.getLogger(__name__)


def _problem(status: int, code: str) -> JSONResponse:
    """Returned, not raised: an error that is raised would also undo what was just saved."""
    return JSONResponse({"detail": code}, status_code=status)


def _set_cookies(
    response: Response, opened: OpenSession, now: NowDep, secret: str, settings: Settings
) -> None:
    access = new_access_token(opened.user.id, opened.session_id, now, secret)
    for name, value, lifetime, path in (
        (ACCESS_COOKIE, access, ACCESS_LIFETIME, "/api"),
        (REFRESH_COOKIE, opened.refresh_token, REFRESH_LIFETIME, REFRESH_PATH),
    ):
        response.set_cookie(
            name,
            value,
            max_age=int(lifetime.total_seconds()),
            path=path,
            httponly=True,
            secure=settings.secure_cookies,
            samesite="lax",
        )


def _keep_for_google(response: Response, sealed: str, settings: Settings) -> None:
    response.set_cookie(
        GOOGLE_COOKIE,
        sealed,
        max_age=int(GOOGLE_LIFETIME.total_seconds()),
        path=REFRESH_PATH,
        httponly=True,
        secure=settings.secure_cookies,
        # Not strict: Google sends the browser back from another site.
        samesite="lax",
    )


def _clear_cookies(response: Response) -> None:
    response.delete_cookie(ACCESS_COOKIE, path="/api")
    response.delete_cookie(REFRESH_COOKIE, path=REFRESH_PATH)


@router.get("/app")
def read_app(settings: SettingsDep, google: GoogleDep) -> AppOut:
    """What the sign-in screen needs before it knows anybody."""
    return AppOut(product_name=settings.product_name, has_google=google is not None)


@router.post("/auth/sign-up", status_code=201, response_model=MeOut)
def create_account(
    sent: SignUpIn,
    response: Response,
    session: SessionDep,
    settings: SettingsDep,
    secret: SecretDep,
    now: NowDep,
) -> MeOut | JSONResponse:
    try:
        opened = sign_up(session, sent.name, sent.email, sent.password, sent.base_language, now)
    except EmailTakenError:
        return _problem(409, "email_taken")
    _set_cookies(response, opened, now, secret, settings)
    return MeOut.of(opened.user, settings.product_name)


@router.post("/auth/sign-in", response_model=MeOut)
def open_account(
    sent: SignInIn,
    response: Response,
    session: SessionDep,
    settings: SettingsDep,
    secret: SecretDep,
    now: NowDep,
) -> MeOut | JSONResponse:
    try:
        opened = sign_in(session, sent.email, sent.password, now)
    except TooManyFailuresError:
        return _problem(429, "too_many_failures")
    except WrongPasswordError:
        return _problem(401, "wrong_password")
    _set_cookies(response, opened, now, secret, settings)
    return MeOut.of(opened.user, settings.product_name)


@router.get("/auth/google", response_model=None)
def go_to_google(
    google: GoogleDep,
    settings: SettingsDep,
    secret: SecretDep,
    now: NowDep,
    language: BaseLanguage = "en",
    to: str = "/",
) -> Response:
    """The browser opens this address itself, it is not a request of a script."""
    if google is None:
        return _problem(404, "no_google")
    flow = new_flow()
    # Only a screen of this app: a link must not lead to another site after signing in.
    screen = to if _SCREEN.fullmatch(to) else "/"
    kept = {**asdict(flow), "language": language, "to": screen}
    response = RedirectResponse(google.address(flow), status_code=303)
    _keep_for_google(response, seal("flow", kept, now, GOOGLE_LIFETIME, secret), settings)
    return response


def _back(screen: str, problem: str | None = None) -> RedirectResponse:
    """To the screen the person wanted. The sign-in screen reads the problem from the address."""
    address = f"{screen}?google={problem}" if problem else screen
    response = RedirectResponse(address, status_code=303)
    # One sign-in, one use.
    response.delete_cookie(GOOGLE_COOKIE, path=REFRESH_PATH)
    return response


@router.get("/auth/google/callback", response_model=None)
def come_back_from_google(
    session: SessionDep,
    google: GoogleDep,
    settings: SettingsDep,
    secret: SecretDep,
    now: NowDep,
    kept: GoogleCookie = None,
    code: str = "",
    state: str = "",
    iss: str = "",
    error: str = "",
) -> Response:
    data = unseal("flow", kept, now, secret) if kept else None
    if google is None or data is None:
        return _back("/", "failed")
    screen = data["to"]
    flow = Flow(data["state"], data["nonce"], data["verifier"])
    # Not started in this browser: somebody tries to sign a stranger in to their own account.
    if not hmac.compare_digest(state.encode(), flow.state.encode()):
        return _back("/", "failed")
    if error:
        return _back(screen, "cancelled" if error == "access_denied" else "failed")
    if iss and iss not in ISSUERS:
        return _back(screen, "failed")
    try:
        identity = google.identify(code, flow)
    except GoogleError as problem:
        log.warning("Google sign-in failed: %s", problem)
        return _back(screen, "failed")
    try:
        language = cast(BaseLanguage, data["language"])
        opened = sign_in_with_google(session, identity, language, now)
    except UnconfirmedEmailError:
        return _back(screen, "unconfirmed")
    except EmailTakenError:
        return _back(screen, "taken")
    except PasswordNeededError:
        response = _back(screen, "password")
        who = {"email": identity.email, "subject": identity.subject}
        _keep_for_google(response, seal("join", who, now, GOOGLE_LIFETIME, secret), settings)
        return response
    response = _back(screen)
    _set_cookies(response, opened, now, secret, settings)
    return response


@router.post("/auth/google/join", response_model=MeOut)
def join_google_account(
    sent: JoinIn,
    response: Response,
    session: SessionDep,
    settings: SettingsDep,
    secret: SecretDep,
    now: NowDep,
    kept: GoogleCookie = None,
) -> MeOut | JSONResponse:
    """The password of the old account, once. Who came from Google is known from the cookie."""
    who = unseal("join", kept, now, secret) if kept else None
    if who is None:
        return _problem(409, "google_again")
    try:
        opened = join_google(session, who["email"], who["subject"], sent.password, now)
    except TooManyFailuresError:
        return _problem(429, "too_many_failures")
    except WrongPasswordError:
        return _problem(401, "wrong_password")
    except EmailTakenError:
        return _problem(409, "google_again")
    response.delete_cookie(GOOGLE_COOKIE, path=REFRESH_PATH)
    _set_cookies(response, opened, now, secret, settings)
    return MeOut.of(opened.user, settings.product_name)


@router.post("/auth/refresh", status_code=204, response_model=None)
def refresh_tokens(
    session: SessionDep,
    settings: SettingsDep,
    secret: SecretDep,
    now: NowDep,
    token: RefreshCookie = None,
) -> Response:
    opened = refresh(session, token, now) if token else None
    if opened is None:
        problem = _problem(401, "signed_out")
        _clear_cookies(problem)
        return problem
    response = Response(status_code=204)
    _set_cookies(response, opened, now, secret, settings)
    return response


@router.post("/auth/sign-out", status_code=204, response_model=None)
def close_account_session(session: SessionDep, token: RefreshCookie = None) -> Response:
    if token:
        close_session_of(session, token)
    response = Response(status_code=204)
    _clear_cookies(response)
    return response


@router.post("/auth/password", status_code=204, response_model=None)
def set_password(
    sent: PasswordIn,
    session: SessionDep,
    user: UserDep,
    settings: SettingsDep,
    secret: SecretDep,
    now: NowDep,
) -> Response:
    try:
        change_password(session, user, sent.current, sent.new)
    except WrongPasswordError:
        return _problem(422, "wrong_password")
    # This device stays signed in, all others have to sign in again.
    response = Response(status_code=204)
    _set_cookies(response, open_session(session, user, now), now, secret, settings)
    return response


@router.post("/auth/delete-account", status_code=204, response_model=None)
def remove_account(sent: DeleteIn, session: SessionDep, user: UserDep) -> Response:
    try:
        delete_account(session, user, sent.password, sent.email)
    except WrongPasswordError:
        return _problem(422, "wrong_password")
    response = Response(status_code=204)
    _clear_cookies(response)
    return response


def is_from_another_site(request: Request) -> bool:
    """A browser names the page that sends a change. Another site must not do it for the user."""
    origin = request.headers.get("origin")
    if request.method in {"GET", "HEAD", "OPTIONS"} or origin is None:
        return False
    return origin.split("://", 1)[-1] != request.headers.get("host")
