"""HTTP routes for accounts. Both tokens live in cookies that a script cannot read."""

from typing import Annotated

from fastapi import APIRouter, Cookie, Request, Response
from fastapi.responses import JSONResponse

from app.api.deps import ACCESS_COOKIE, NowDep, SecretDep, SessionDep, SettingsDep, UserDep
from app.api.schemas import AppOut, DeleteIn, MeOut, PasswordIn, SignInIn, SignUpIn
from app.config import Settings
from app.security import ACCESS_LIFETIME, new_access_token
from app.services.accounts import (
    REFRESH_LIFETIME,
    EmailTakenError,
    OpenSession,
    TooManyFailuresError,
    WrongPasswordError,
    change_password,
    close_session_of,
    delete_account,
    open_session,
    refresh,
    sign_in,
    sign_up,
)

router = APIRouter(prefix="/api")

REFRESH_COOKIE = "refresh"
# The browser sends the refresh token only where it is needed.
REFRESH_PATH = "/api/auth"

RefreshCookie = Annotated[str | None, Cookie(alias=REFRESH_COOKIE)]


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


def _clear_cookies(response: Response) -> None:
    response.delete_cookie(ACCESS_COOKIE, path="/api")
    response.delete_cookie(REFRESH_COOKIE, path=REFRESH_PATH)


@router.get("/app")
def read_app(settings: SettingsDep) -> AppOut:
    """What the sign-in screen needs before it knows anybody."""
    return AppOut(product_name=settings.product_name)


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
        delete_account(session, user, sent.password)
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
