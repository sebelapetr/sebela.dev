"""The public MCP server as an ASGI application: `POST`/`DELETE /mcp` and `GET /health`.

The transport is MCP Streamable HTTP answering with JSON only (no event stream). Each `/mcp`
request passes, in order: the Host check (DNS rebinding), the Origin check (browsers), the
per-client request window, the method, the content types and the body bound; only then is the body
parsed and handed to `protocol`, which also holds the narrower per-client limit on tool calls.
Every refusal is a JSON-RPC error whose `data.code` is stable.
"""

from __future__ import annotations

import json
import time
from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager
from typing import Any
from urllib.parse import urlsplit

import httpx2
from llm_agent import normalized_site_origin
from starlette.applications import Starlette
from starlette.requests import Request
from starlette.responses import JSONResponse, Response
from starlette.routing import Route
from starlette.types import Receive, Scope, Send

from mcp_public.config import Settings
from mcp_public.limits import ClientKeys, RateLimiter, Sessions
from mcp_public.protocol import (
    INVALID_REQUEST,
    PARSE_ERROR,
    SESSION_NOT_FOUND,
    Protocol,
    Reply,
    failure,
    refused,
)
from mcp_public.upstream import CapabilityReader

_JSON_ACCEPTED = frozenset({"application/json", "application/*", "*/*"})


def create_app(
    settings: Settings,
    *,
    upstream: httpx2.AsyncBaseTransport | None = None,
    clock: Callable[[], float] | None = None,
) -> Starlette:
    """The server for `settings`; `upstream` and `clock` replace the network and time in tests."""
    now = clock or time.monotonic
    reader = CapabilityReader(
        base_url=settings.ai_service_url,
        timeout=settings.timeout_s,
        result_limit=settings.result_limit_bytes,
        transport=upstream,
    )
    endpoint = _Endpoint(
        settings,
        Protocol(
            settings,
            Sessions(
                limit=settings.max_sessions,
                per_client=settings.max_sessions_per_client,
                idle=settings.session_idle_s,
                clock=now,
            ),
            reader,
            RateLimiter(
                limit=settings.rate_limit,
                window=settings.rate_window_s,
                max_tracked=settings.rate_max_tracked,
                clock=now,
            ),
        ),
        RateLimiter(
            limit=settings.request_rate_limit,
            window=settings.request_rate_window_s,
            max_tracked=settings.rate_max_tracked,
            clock=now,
        ),
    )

    @asynccontextmanager
    async def lifespan(_: Starlette) -> AsyncIterator[None]:
        yield
        await reader.close()

    return Starlette(
        routes=[Route("/health", _health, methods=["GET"]), Route("/mcp", endpoint)],
        lifespan=lifespan,
    )


async def _health(_: Request) -> Response:
    return JSONResponse({"status": "ok"})


class _Endpoint:
    def __init__(self, settings: Settings, protocol: Protocol, rate: RateLimiter) -> None:
        self._settings = settings
        self._protocol = protocol
        self._rate = rate
        self._host = (urlsplit(settings.base_url).netloc or "").lower()
        self._clients = ClientKeys(settings.trusted_proxies)

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        request = Request(scope, receive)
        reply = await self._reply(request)
        await _send(reply).__call__(scope, receive, send)

    async def _reply(self, request: Request) -> Reply:
        if request.headers.get("host", "").lower() != self._host:
            return _forbidden("forbidden_host")
        origin = request.headers.get("origin")
        if origin is not None and not self._origin_allowed(origin):
            return _forbidden("forbidden_origin")
        client = self._clients.key(
            request.client.host if request.client else None,
            request.headers.getlist("x-forwarded-for"),
        )
        refusal = self._rate.admit(client)
        if refusal is not None:
            return refused(refusal)
        session = request.headers.get("mcp-session-id")
        version = request.headers.get("mcp-protocol-version")
        match request.method:
            case "POST":
                return await self._post(request, client, session, version)
            case "DELETE":
                return self._delete(client, session)
            case _:
                return failure(
                    405, INVALID_REQUEST, "Method not allowed", headers={"allow": "POST, DELETE"}
                )

    async def _post(
        self, request: Request, client: str, session: str | None, version: str | None
    ) -> Reply:
        if _media_type(request.headers.get("content-type", "")) != "application/json":
            return failure(415, INVALID_REQUEST, "Content-Type must be application/json")
        accepted = {_media_type(part) for part in request.headers.get("accept", "").split(",")}
        if not accepted & _JSON_ACCEPTED:
            return failure(406, INVALID_REQUEST, "Accept must allow application/json")
        body = await self._body(request)
        if body is None:
            return _too_large()
        try:
            message: Any = json.loads(body)
        except (ValueError, RecursionError):
            return failure(400, PARSE_ERROR, "Parse error")
        return await self._protocol.handle(message, client=client, session=session, version=version)

    def _delete(self, client: str, session: str | None) -> Reply:
        if session is None:
            return failure(400, INVALID_REQUEST, "Missing session")
        if not self._protocol.close(session, client):
            return failure(404, SESSION_NOT_FOUND, "Session not found")
        return Reply(204)

    async def _body(self, request: Request) -> bytes | None:
        limit = self._settings.body_limit_bytes
        declared = request.headers.get("content-length", "")
        if declared.isascii() and declared.isdigit() and int(declared) > limit:
            return None
        chunks: list[bytes] = []
        size = 0
        async for chunk in request.stream():
            size += len(chunk)
            if size > limit:
                return None
            chunks.append(chunk)
        return b"".join(chunks)

    def _origin_allowed(self, origin: str) -> bool:
        try:
            return normalized_site_origin(origin) in self._settings.allowed_origins
        except ValueError:
            return False


def _too_large() -> Reply:
    return failure(
        413, INVALID_REQUEST, "Request body too large", data={"code": "payload_too_large"}
    )


def _forbidden(code: str) -> Reply:
    return failure(403, INVALID_REQUEST, "Forbidden", data={"code": code})


def _media_type(value: str) -> str:
    return value.split(";")[0].strip().lower()


def _send(reply: Reply) -> Response:
    if reply.body is None:
        return Response(status_code=reply.status, headers=reply.headers)
    return JSONResponse(reply.body, status_code=reply.status, headers=reply.headers)
