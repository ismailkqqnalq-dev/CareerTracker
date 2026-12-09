"""Single-origin ASGI entrypoint serving the built React SPA and /api backend."""

from __future__ import annotations

import os
from pathlib import Path

from fastapi.responses import FileResponse, JSONResponse
from starlette.datastructures import MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.main import app as _api_app

CONTENT_SECURITY_POLICY = (
    "default-src 'self'; "
    "script-src 'self'; "
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
    "font-src 'self' https://fonts.gstatic.com; "
    "img-src 'self' data: blob:; "
    "connect-src 'self'; "
    "object-src 'none'; "
    "base-uri 'self'; "
    "frame-ancestors 'none'; "
    "form-action 'self'"
)

_BLOCKED_DOC_PATHS = frozenset({"/docs", "/redoc", "/openapi.json"})
_BLOCKED_DOC_PREFIXES = ("/docs/", "/redoc/")


def _is_production() -> bool:
    return os.getenv("APP_ENV", "").strip().casefold() == "production"


def _common_security_headers() -> dict[str, str]:
    headers = {
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Referrer-Policy": "no-referrer",
        "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    }
    if _is_production():
        headers["Strict-Transport-Security"] = "max-age=31536000"
    return headers


def _apply_common_security_headers(headers: MutableHeaders) -> None:
    for name, value in _common_security_headers().items():
        headers[name] = value


def _is_blocked_doc_path(path: str) -> bool:
    return path in _BLOCKED_DOC_PATHS or path.startswith(_BLOCKED_DOC_PREFIXES)


def _strip_api_prefix(scope: Scope) -> tuple[Scope, str]:
    path = scope.get("path", "")
    stripped = path[4:] or "/"
    forwarded_scope = dict(scope)
    forwarded_scope["path"] = stripped
    raw_path = scope.get("raw_path")
    if isinstance(raw_path, bytes):
        if raw_path == b"/api":
            forwarded_scope["raw_path"] = b"/"
        elif raw_path.startswith(b"/api/"):
            forwarded_scope["raw_path"] = raw_path[4:]
        else:
            forwarded_scope["raw_path"] = stripped.encode("utf-8")
    return forwarded_scope, stripped


def _json_error(
    status_code: int,
    detail: str,
    extra_headers: dict[str, str] | None = None,
) -> JSONResponse:
    headers = {
        **_common_security_headers(),
        "Cache-Control": "no-store",
        **(extra_headers or {}),
    }
    return JSONResponse(status_code=status_code, content={"detail": detail}, headers=headers)


async def _handle_api(
    scope: Scope,
    receive: Receive,
    send: Send,
    api_app: ASGIApp,
) -> None:
    forwarded_scope, stripped = _strip_api_prefix(scope)
    if _is_blocked_doc_path(stripped):
        await _json_error(404, "Not found")(scope, receive, send)
        return

    async def send_with_security_headers(message: Message) -> None:
        if message["type"] == "http.response.start":
            headers = MutableHeaders(scope=message)
            _apply_common_security_headers(headers)
        await send(message)

    await api_app(forwarded_scope, receive, send_with_security_headers)


async def _handle_frontend(
    scope: Scope,
    receive: Receive,
    send: Send,
    resolved_dist: Path,
) -> None:
    method = scope.get("method", "GET").upper()
    if method not in {"GET", "HEAD"}:
        await _json_error(405, "Method not allowed", {"Allow": "GET, HEAD"})(
            scope, receive, send
        )
        return

    rel = scope.get("path", "").lstrip("/")
    if "\x00" in rel or "\\" in rel:
        await _json_error(404, "Not found")(scope, receive, send)
        return

    if rel:
        candidate = (resolved_dist / rel).resolve()
        if not candidate.is_relative_to(resolved_dist):
            await _json_error(404, "Not found")(scope, receive, send)
            return
        if candidate.is_file():
            is_hashed_asset = candidate.relative_to(resolved_dist).parts[:1] == ("assets",)
            headers = {
                **_common_security_headers(),
                "Cache-Control": (
                    "public, max-age=31536000, immutable"
                    if is_hashed_asset
                    else "no-store"
                ),
            }
            if candidate.suffix.casefold() == ".html":
                headers["Content-Security-Policy"] = CONTENT_SECURITY_POLICY
            await FileResponse(candidate, headers=headers)(scope, receive, send)
            return

    index_file = resolved_dist / "index.html"
    if index_file.is_file():
        headers = {
            **_common_security_headers(),
            "Content-Security-Policy": CONTENT_SECURITY_POLICY,
            "Cache-Control": "no-store",
        }
        await FileResponse(index_file, headers=headers)(scope, receive, send)
        return

    await _json_error(404, "Frontend build not found")(scope, receive, send)


def create_render_app(
    frontend_dist: Path | None = None,
    api_app: ASGIApp = _api_app,
) -> ASGIApp:
    """Create a single-origin ASGI app routing /api/* to FastAPI and static/SPA otherwise."""
    resolved_dist = (
        frontend_dist
        if frontend_dist is not None
        else Path(os.getenv("FRONTEND_DIST_DIR", "frontend/dist"))
    ).resolve()

    async def render_app(scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await api_app(scope, receive, send)
            return

        path = scope.get("path", "")
        if path == "/api" or path.startswith("/api/"):
            await _handle_api(scope, receive, send, api_app)
            return

        await _handle_frontend(scope, receive, send, resolved_dist)

    return render_app


app = create_render_app()
