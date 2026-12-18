"""The public MCP server as an ASGI application: `POST`/`DELETE /mcp` and `GET /health`.

The protocol is the official SDK's (`server`), answering with JSON only (no event stream). This
module is the guard in front of it. Each `/mcp` request passes, in order: the Host check (DNS
rebinding), the Origin check (browsers), the per-client request window, the method (`GET` and the
rest are refused here, so no event stream is ever opened), the media types (refused here, since
the SDK would open a session before refusing them), the declared body size, and the
per-client bound on requests in flight; only then does the SDK read, bound and parse the body. The
request's client key travels to the tool handlers in the ASGI scope's state. Every refusal here is
a JSON-RPC error whose `data.code` is stable; the SDK's own refusals carry its codes.
"""

from __future__ import annotations

import logging
import time
from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager
from typing import Any, Final
from urllib.parse import urlsplit

import httpx2
from llm_agent import normalized_site_origin
from mcp.server.streamable_http import check_accept_headers
from mcp.server.streamable_http_manager import StreamableHTTPSessionManager
from mcp.server.transport_security import TransportSecuritySettings
from starlette.applications import Starlette
from starlette.datastructures import Headers
from starlette.requests import Request
from starlette.responses import JSONResponse, Response
from starlette.routing import Route
from starlette.types import Receive, Scope, Send

from mcp_public import server
from mcp_public.config import Settings
from mcp_public.limits import ClientKeys, InFlight, RateLimiter, Refusal
from mcp_public.upstream import CapabilityReader

#: JSON-RPC "invalid request", for refusals of the transport.
INVALID_REQUEST: Final = -32600
#: The JSON-RPC server error code of a bounded resource being exhausted.
SERVER_ERROR: Final = -32000

_log = logging.getLogger("mcp_public")


def create_app(
    settings: Settings,
    *,
    upstream: httpx2.AsyncBaseTransport | None = None,
    clock: Callable[[], float] | None = None,
) -> Starlette:
    """The server for `settings`; `upstream` and `clock` replace the network and time in tests.

    `clock` drives this server's own rate windows; the SDK closes idle sessions on real time.
    """
    now = clock or time.monotonic
    reader = CapabilityReader(
        base_url=settings.ai_service_url,
        timeout=settings.timeout_s,
        result_limit=settings.result_limit_bytes,
        transport=upstream,
    )
    sessions = StreamableHTTPSessionManager(
        server.build(
            settings,
            reader,
            RateLimiter(
                limit=settings.rate_limit,
                window=settings.rate_window_s,
                max_tracked=settings.rate_max_tracked,
                clock=now,
            ),
        ),
        json_response=True,
        # The guard checks Host and Origin itself, normalised; the SDK's check is exact-string.
        security_settings=TransportSecuritySettings(enable_dns_rebinding_protection=False),
        session_idle_timeout=settings.session_idle_s,
        max_request_body_size=settings.body_limit_bytes,
        max_sessions=settings.max_sessions,
    )
    guard = _Guard(
        settings,
        sessions,
        RateLimiter(
            limit=settings.request_rate_limit,
            window=settings.request_rate_window_s,
            max_tracked=settings.rate_max_tracked,
            clock=now,
        ),
        InFlight(per_client=settings.max_in_flight_per_client),
    )

    @asynccontextmanager
    async def lifespan(_: Starlette) -> AsyncIterator[None]:
        try:
            async with sessions.run():
                yield
        finally:
            await reader.close()

    return Starlette(
        routes=[Route("/health", _health, methods=["GET"]), Route("/mcp", guard)],
        lifespan=lifespan,
    )


async def _health(_: Request) -> Response:
    return JSONResponse({"status": "ok"})


class _Guard:
    """The bounds checked before the SDK sees a request; see the module description."""

    def __init__(
        self,
        settings: Settings,
        sessions: StreamableHTTPSessionManager,
        rate: RateLimiter,
        in_flight: InFlight,
    ) -> None:
        self._settings = settings
        self._sessions = sessions
        self._rate = rate
        self._in_flight = in_flight
        self._host = (urlsplit(settings.base_url).netloc or "").lower()
        self._clients = ClientKeys(settings.trusted_proxies)

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        request = Headers(scope=scope)
        refusal = self._refusal(scope, request)
        if refusal is not None:
            await refusal(scope, receive, send)
            return
        peer = scope.get("client")
        client = self._clients.key(peer[0] if peer else None, request.getlist("x-forwarded-for"))
        limited = self._rate.admit(client) or self._shape(scope, request)
        if limited is None:
            limited = self._in_flight.admit(client)
            if limited is None:
                try:
                    state = {**scope.get("state", {}), server.CLIENT_STATE: client}
                    await self._sessions.handle_request({**scope, "state": state}, receive, send)
                finally:
                    self._in_flight.release(client)
                return
        reply = _refused(limited) if isinstance(limited, Refusal) else limited
        await reply(scope, receive, send)

    def _shape(self, scope: Scope, request: Headers) -> Response | None:
        """The method, media types and declared size, refused before the SDK opens a session."""
        if scope["method"] not in {"POST", "DELETE"}:
            return _failure(
                405,
                INVALID_REQUEST,
                "Method not allowed",
                {"code": "method_not_allowed"},
                {"allow": "POST, DELETE"},
            )
        if scope["method"] == "POST":
            accepts_json, _ = check_accept_headers(Request(scope))
            if not accepts_json:
                return _failure(406, INVALID_REQUEST, "Not acceptable", {"code": "not_acceptable"})
            media = request.get("content-type", "").split(";")[0].strip().lower()
            if media != "application/json":
                return _failure(
                    415,
                    INVALID_REQUEST,
                    "Unsupported media type",
                    {"code": "unsupported_media_type"},
                )
        if _declared_size(request) > self._settings.body_limit_bytes:
            return _failure(
                413, INVALID_REQUEST, "Request body too large", {"code": "payload_too_large"}
            )
        return None

    def _refusal(self, scope: Scope, request: Headers) -> Response | None:
        if request.get("host", "").lower() != self._host:
            return _forbidden("forbidden_host")
        origin = request.get("origin")
        if origin is not None and not self._origin_allowed(origin):
            return _forbidden("forbidden_origin")
        return None

    def _origin_allowed(self, origin: str) -> bool:
        try:
            return normalized_site_origin(origin) in self._settings.allowed_origins
        except ValueError:
            return False


def _declared_size(request: Headers) -> int:
    declared = request.get("content-length", "")
    return int(declared) if declared.isascii() and declared.isdigit() else 0


def _failure(
    status: int,
    code: int,
    message: str,
    data: dict[str, Any],
    headers: dict[str, str] | None = None,
) -> Response:
    """A JSON-RPC error reply whose `data.code` is this server's stable refusal code."""
    body = {"jsonrpc": "2.0", "id": None, "error": {"code": code, "message": message, "data": data}}
    return JSONResponse(body, status_code=status, headers=headers)


def _forbidden(code: str) -> Response:
    _log.info("refused: %s", code)
    return _failure(403, INVALID_REQUEST, "Forbidden", {"code": code})


def _refused(refusal: Refusal) -> Response:
    """The reply to a bounded resource being exhausted, logged by kind and never by client."""
    _log.info("refused: %s", refusal.code)
    data: dict[str, Any] = {"code": refusal.code}
    headers: dict[str, str] = {}
    if refusal.retry_after is not None:
        data["retryAfter"] = refusal.retry_after
        headers["retry-after"] = str(refusal.retry_after)
    return _failure(refusal.status, SERVER_ERROR, "Request refused", data, headers)
