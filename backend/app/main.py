"""Builds the web application."""

from collections.abc import Awaitable, Callable

from fastapi import FastAPI, Request, Response
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException
from starlette.types import Scope

from app.api.auth import is_from_another_site
from app.api.auth import router as auth_router
from app.api.routes import router
from app.config import get_settings
from app.limits import Limiter, address_of, is_body_too_large, limits_of
from app.services.practice import NotFoundError

SECURITY_HEADERS = {
    "Content-Security-Policy": (
        "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"
    ),
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin",
}

ASSET_CACHE = "public, max-age=31536000, immutable"


class InterfaceFiles(StaticFiles):
    """The built interface. An address of a screen, like /pl/case/genitive, is not a file: the
    page itself decides what to show there.

    The name of a file in assets/ changes with its content, so a browser may keep it for ever. The
    page names those files, so a browser asks for it every time and gets a new version at once."""

    async def get_response(self, path: str, scope: Scope) -> Response:
        response = await self.find(path, scope)
        is_asset = path.startswith("assets/")
        response.headers["Cache-Control"] = ASSET_CACHE if is_asset else "no-cache"
        return response

    async def find(self, path: str, scope: Scope) -> Response:
        try:
            return await super().get_response(path, scope)
        except HTTPException as error:
            is_screen = not path.startswith("api/") and "." not in path.rsplit("/", 1)[-1]
            if error.status_code != 404 or not is_screen:
                raise
            return await super().get_response("index.html", scope)


def create_app() -> FastAPI:
    settings = get_settings()
    # The built-in docs page loads scripts from a CDN, which the policy above forbids.
    app = FastAPI(title=settings.product_name, docs_url=None, redoc_url=None)
    # Rejects requests that reach the local app through somebody else's domain name.
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=settings.allowed_hosts)
    app.add_middleware(GZipMiddleware, minimum_size=1000, compresslevel=6)

    limiter = Limiter()

    def refuse(request: Request) -> Response | None:
        address = address_of(request, settings.behind_proxy)
        seconds = limiter.wait(address, limits_of(request.method, request.url.path))
        if seconds is not None:
            return JSONResponse(
                {"detail": "too_many_requests"},
                status_code=429,
                headers={"Retry-After": str(seconds)},
            )
        if is_body_too_large(request):
            return JSONResponse({"detail": "Too large"}, status_code=413)
        if is_from_another_site(request):
            return JSONResponse({"detail": "Another site"}, status_code=403)
        return None

    @app.middleware("http")
    async def add_security_headers(
        request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        response = refuse(request) or await call_next(request)
        response.headers.update(SECURITY_HEADERS)
        return response

    @app.exception_handler(NotFoundError)
    def not_found(_request: Request, _error: NotFoundError) -> JSONResponse:
        return JSONResponse({"detail": "Not found"}, status_code=404)

    app.include_router(auth_router)
    app.include_router(router)
    if settings.static_dir.is_dir():
        app.mount("/", InterfaceFiles(directory=settings.static_dir, html=True))
    return app


app = create_app()
