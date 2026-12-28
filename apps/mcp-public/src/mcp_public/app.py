"""The public MCP server as an ASGI application: `POST`/`DELETE /mcp` and `GET /health`.

The protocol is the official SDK's (`server`), answering with JSON only (no event stream). This
module is the guard in front of it. Each `/mcp` request passes, in order: the Host check (DNS
rebinding), the Origin check (browsers), the per-client request window, the method (`GET` and the
rest are refused here, so no event stream is ever opened), a date-shaped `MCP-Protocol-Version`,
the media types and the declared body size (refused here, since the SDK would open a session
before refusing them), and the per-client bound on requests in flight. A `POST` body is then read
here, bounded, and must be one JSON-RPC message with an identifier-shaped method and a short id, so
the SDK never answers with a validation error that quotes the request. A legacy request without a
session that is not `initialize` is refused here, since the SDK would open a session before
refusing it; an `initialize` (which opens a legacy session) counts against the client's own
initialize window, and one asking for a revision that requires batches (`2025-03-26`, `2024-11-05`)
is answered with `2025-11-25`, since batches are refused here. A request whose id is already in
flight in its session is refused, since the SDK would leave the first one waiting for ever. Only
then does the SDK see the request, and the whole of it is given up at a time bound, so its place in
flight is always freed; its client key travels to the tool handlers in the ASGI scope's state.
Every refusal here is a JSON-RPC error whose `data.code` is stable; the SDK's own refusals carry
its codes.
"""

from __future__ import annotations

import asyncio
import json
import logging
import re
import time
from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager, suppress
from typing import Any, Final, TypeGuard
from urllib.parse import urlsplit

import httpx2
from llm_agent import normalized_site_origin
from mcp.server.streamable_http import check_accept_headers
from mcp.server.streamable_http_manager import StreamableHTTPSessionManager
from mcp.server.transport_security import TransportSecuritySettings
from mcp_types.version import HANDSHAKE_PROTOCOL_VERSIONS
from starlette.applications import Starlette
from starlette.datastructures import Headers
from starlette.requests import Request
from starlette.responses import JSONResponse, Response
from starlette.routing import Route
from starlette.types import Message, Receive, Scope, Send

from mcp_public import server
from mcp_public.config import Settings
from mcp_public.limits import ClientKeys, InFlight, RateLimiter, Refusal
from mcp_public.upstream import CapabilityReader

#: JSON-RPC "parse error", for a body that is not JSON.
PARSE_ERROR: Final = -32700
#: JSON-RPC "invalid request", for refusals of the transport.
INVALID_REQUEST: Final = -32600
#: The JSON-RPC server error code of a bounded resource being exhausted.
SERVER_ERROR: Final = -32000

#: A method name the SDK may repeat in an error: an identifier path such as `tools/call`.
_METHOD: Final = re.compile(r"[A-Za-z][A-Za-z0-9_]*(?:/[A-Za-z][A-Za-z0-9_]*){0,3}")
#: The longest method name accepted.
_METHOD_MAX: Final = 64
#: The longest string id echoed; integer ids are bounded to 64 bits.
_ID_MAX: Final = 64
#: Handshake revisions the SDK would agree to that require JSON-RPC batches, which the guard
#: refuses: an `initialize` asking for one is answered with `_LATEST_LEGACY`, and a request naming
#: one in its version header is refused.
_BATCH_ERA: Final = frozenset({"2024-11-05", "2025-03-26"})
_LATEST_LEGACY: Final = "2025-11-25"
#: A protocol version the SDK may repeat in an error: a date.
_VERSION: Final = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}")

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
        RateLimiter(
            limit=settings.initialize_rate_limit,
            window=settings.initialize_rate_window_s,
            max_tracked=settings.rate_max_tracked,
            clock=now,
        ),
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
        initializes: RateLimiter,
    ) -> None:
        self._settings = settings
        self._sessions = sessions
        self._rate = rate
        self._in_flight = in_flight
        self._initializes = initializes
        self._host = (urlsplit(settings.base_url).netloc or "").lower()
        self._clients = ClientKeys(settings.trusted_proxies)
        #: The requests handed to the SDK in legacy sessions: session id and the id's text. One
        #: given up at its time bound leaves at once, though the SDK may still finish its read.
        self._answering: set[tuple[str, str]] = set()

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
                    await self._bounded(scope, receive, send, client)
                finally:
                    self._in_flight.release(client)
                return
        reply = _refused(limited) if isinstance(limited, Refusal) else limited
        await reply(scope, receive, send)

    async def _bounded(self, scope: Scope, receive: Receive, send: Send, client: str) -> None:
        """Forwards the request within its time bound, so whatever holds it up frees its place."""
        started = False

        async def tracked(message: Message) -> None:
            nonlocal started
            started = True
            await send(message)

        try:
            async with asyncio.timeout(self._settings.timeout_s + self._settings.grace_s) as bound:
                await self._forward(scope, receive, tracked, client)
        except TimeoutError:
            if not bound.expired():
                raise
            _log.warning("given up: timeout")
            if not started:
                # A client that reads nothing must not hold the place through its refusal either.
                with suppress(TimeoutError):
                    async with asyncio.timeout(self._settings.grace_s):
                        await _timed_out()(scope, receive, send)

    async def _forward(self, scope: Scope, receive: Receive, send: Send, client: str) -> None:
        """Reads and checks a `POST` body, then hands the request, with its client key, to the SDK.

        The body is read here, bounded, so a message the SDK would refuse with a validation error
        that quotes it is refused instead with a fixed error that copies none of it. An `initialize`
        opens a legacy session, so it also counts against the client's initialize window: one
        client then holds at most that window's share of the overall session cap.
        """
        request = Headers(scope=scope)
        version = request.get("mcp-protocol-version")
        legacy = version is None or version in HANDSHAKE_PROTOCOL_VERSIONS
        session = request.get("mcp-session-id") if legacy else None
        sessionless = legacy and session is None
        if scope["method"] == "DELETE" and sessionless:
            await _missing_session()(scope, receive, send)
            return
        if scope["method"] == "POST":
            body = await _read_body(receive, self._settings.body_limit_bytes)
            if body is None:
                await _payload_too_large()(scope, receive, send)
                return
            message = _message(body)
            if isinstance(message, Response):
                await message(scope, receive, send)
                return
            initializing = message.get("method") == "initialize" and "id" in message
            if sessionless and not initializing:
                # The SDK would open a session for it and then refuse it as missing one.
                await _missing_session()(scope, receive, send)
                return
            if initializing:
                limited = self._initializes.admit(client)
                if limited is not None:
                    await _refused(limited)(scope, receive, send)
                    return
                params = message.get("params")
                if isinstance(params, dict) and params.get("protocolVersion") in _BATCH_ERA:
                    params["protocolVersion"] = _LATEST_LEGACY
                    body = json.dumps(message).encode()
            receive = _replay(body, receive)
            if session is not None and "method" in message and "id" in message:
                # The SDK keys a session's requests by the id's text, so 2 and "2" are the same.
                answering = (session, str(message["id"]))
                if answering in self._answering:
                    await _duplicate_id()(scope, receive, send)
                    return
                self._answering.add(answering)
                try:
                    await self._handle(scope, receive, send, client)
                finally:
                    self._answering.discard(answering)
                return
        await self._handle(scope, receive, send, client)

    async def _handle(self, scope: Scope, receive: Receive, send: Send, client: str) -> None:
        """Hands the request to the SDK with its client key in the scope's state."""
        state = {**scope.get("state", {}), server.CLIENT_STATE: client}
        await self._sessions.handle_request({**scope, "state": state}, receive, send)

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
        version = request.get("mcp-protocol-version")
        if version is not None and (_VERSION.fullmatch(version) is None or version in _BATCH_ERA):
            return _failure(
                400,
                INVALID_REQUEST,
                "Invalid protocol version",
                {"code": "invalid_protocol_version"},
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
            return _payload_too_large()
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


async def _read_body(receive: Receive, limit: int) -> bytes | None:
    """The whole request body, or None once it grows past `limit` bytes."""
    chunks: list[bytes] = []
    size = 0
    while True:
        message = await receive()
        if message["type"] != "http.request":
            return b"".join(chunks)
        chunk: bytes = message.get("body", b"")
        size += len(chunk)
        if size > limit:
            return None
        chunks.append(chunk)
        if not message.get("more_body", False):
            return b"".join(chunks)


def _replay(body: bytes, receive: Receive) -> Receive:
    """A `receive` that yields `body` once and then waits on the client as before."""
    sent = False

    async def replayed() -> Message:
        nonlocal sent
        if sent:
            return await receive()
        sent = True
        return {"type": "http.request", "body": body, "more_body": False}

    return replayed


def _message(body: bytes) -> dict[str, Any] | Response:
    """The one well-formed JSON-RPC message `body` holds, or a fixed refusal of it.

    Nesting too deep for the decoder is a parse error like any other undecodable body.
    """
    try:
        message = json.loads(body)
    except (ValueError, RecursionError):
        return _failure(400, PARSE_ERROR, "Parse error", {"code": "parse_error"})
    if not _is_message(message):
        return _failure(400, INVALID_REQUEST, "Invalid request", {"code": "invalid_request"})
    return message


def _is_message(message: object) -> TypeGuard[dict[str, Any]]:
    """One JSON-RPC 2.0 request, notification or response; never a batch."""
    if not isinstance(message, dict) or message.get("jsonrpc") != "2.0":
        return False
    if "id" in message and not _is_id(message["id"]):
        return False
    if "method" in message:
        method, params = message["method"], message.get("params", {})
        return (
            isinstance(method, str)
            and len(method) <= _METHOD_MAX
            and _METHOD.fullmatch(method) is not None
            and isinstance(params, dict)
            and not {"result", "error"} & message.keys()
        )
    if "id" not in message or len({"result", "error"} & message.keys()) != 1:
        return False
    if "result" in message:
        return isinstance(message["result"], dict)
    error = message["error"]
    return (
        isinstance(error, dict)
        and _is_id(error.get("code"))
        and not isinstance(error.get("code"), str)
        and isinstance(error.get("message"), str)
    )


def _is_id(value: object) -> bool:
    """A string of at most `_ID_MAX` characters or a 64-bit integer, short enough to echo."""
    if isinstance(value, str):
        return len(value) <= _ID_MAX
    return isinstance(value, int) and not isinstance(value, bool) and -(2**63) <= value < 2**63


def _missing_session() -> Response:
    return _failure(400, INVALID_REQUEST, "Missing session", {"code": "missing_session"})


def _duplicate_id() -> Response:
    return _failure(400, INVALID_REQUEST, "Duplicate request id", {"code": "duplicate_request_id"})


def _timed_out() -> Response:
    return _failure(504, SERVER_ERROR, "Request timed out", {"code": "timeout"})


def _payload_too_large() -> Response:
    return _failure(413, INVALID_REQUEST, "Request body too large", {"code": "payload_too_large"})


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
