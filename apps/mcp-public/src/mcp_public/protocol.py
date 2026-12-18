"""The MCP methods over JSON-RPC: initialisation and sessions, ping, the tool listing and calls.

This is the subset of MCP a read-only tool server needs, written out rather than taken from an
SDK so every input is checked here and every answer is a plain JSON body: `initialize`, `ping`,
`tools/list` and `tools/call`, plus notifications and client responses, which are accepted and
ignored. Anything else is "method not found" without echoing the method. The HTTP transport rules
(Host, Origin, rates, body size, content types) belong to `app`.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from importlib import metadata
from typing import Any, Final

from mcp_public import tools
from mcp_public.config import Settings
from mcp_public.limits import RateLimiter, Refusal, Sessions
from mcp_public.upstream import CapabilityReader, ReadError

#: The session-based (legacy) revisions this server speaks, the preferred one first. 2025-03-26
#: is left out because it requires JSON-RPC batches, which this server refuses; the session-less
#: 2026-07-28 revision is not spoken (see AGENTS.md, Protocol revisions).
SUPPORTED_VERSIONS: Final = ("2025-11-25", "2025-06-18")
PREFERRED_VERSION: Final = SUPPORTED_VERSIONS[0]
SERVER_NAME: Final = "sebela-public"

PARSE_ERROR: Final = -32700
INVALID_REQUEST: Final = -32600
METHOD_NOT_FOUND: Final = -32601
INVALID_PARAMS: Final = -32602
SERVER_ERROR: Final = -32000
SESSION_NOT_FOUND: Final = -32001

_log = logging.getLogger("mcp_public")

type RequestId = str | int | None


@dataclass(frozen=True)
class Reply:
    """What the transport sends back: a status, an optional JSON body and extra headers."""

    status: int
    body: dict[str, Any] | None = None
    headers: dict[str, str] = field(default_factory=dict)


def failure(
    status: int,
    code: int,
    message: str,
    *,
    id: RequestId = None,
    data: dict[str, Any] | None = None,
    headers: dict[str, str] | None = None,
) -> Reply:
    """A JSON-RPC error reply; `data` carries this server's stable refusal code."""
    error: dict[str, Any] = {"code": code, "message": message}
    if data is not None:
        error["data"] = data
    return Reply(status, {"jsonrpc": "2.0", "id": id, "error": error}, headers or {})


def refused(refusal: Refusal, *, id: RequestId = None) -> Reply:
    """The reply to a bounded resource being exhausted, logged by kind and never by client."""
    _log.info("refused: %s", refusal.code)
    data: dict[str, Any] = {"code": refusal.code}
    headers: dict[str, str] = {}
    if refusal.retry_after is not None:
        data["retryAfter"] = refusal.retry_after
        headers["retry-after"] = str(refusal.retry_after)
    return failure(
        refusal.status, SERVER_ERROR, "Request refused", id=id, data=data, headers=headers
    )


class Protocol:
    """Answers one JSON-RPC message of one client."""

    def __init__(
        self,
        settings: Settings,
        sessions: Sessions,
        reader: CapabilityReader,
        reads: RateLimiter,
    ) -> None:
        self._settings = settings
        self._sessions = sessions
        self._reader = reader
        self._reads = reads
        self._instructions = (
            f"Read-only access to the published profile of {tools.site_name(settings.site_origin)}."
            " Every record in a result carries its source identifier and its canonical URL on the"
            f" website; cite them. {tools.MARKING}"
        )
        self._in_flight = 0
        try:
            self._version = metadata.version("mcp-public")
        except metadata.PackageNotFoundError:
            self._version = "0.0.0"

    async def handle(
        self, message: object, *, client: str, session: str | None, version: str | None
    ) -> Reply:
        """The reply to `message`, sent by `client` with the given session and version headers."""
        if not _valid_envelope(message):
            return failure(400, INVALID_REQUEST, "Invalid Request")
        assert isinstance(message, dict)
        id: RequestId = message.get("id")
        if version is not None and version not in SUPPORTED_VERSIONS:
            # Not -32022: that is the session-less revision's own error and tells a client that
            # speaks both eras not to fall back to initialize, which is all this server offers.
            return failure(
                400,
                INVALID_REQUEST,
                "Unsupported protocol version",
                id=id,
                data={
                    "code": "unsupported_protocol_version",
                    "supported": list(SUPPORTED_VERSIONS),
                },
            )
        method = message.get("method")
        params: dict[str, Any] = message.get("params") or {}
        if method == "initialize" and "id" in message:
            return self._initialize(params, client=client, id=id)
        if session is None:
            return failure(400, INVALID_REQUEST, "Missing session", id=id)
        if not self._sessions.use(session, client):
            return failure(404, SESSION_NOT_FOUND, "Session not found", id=id)
        if method is None or "id" not in message:
            # A notification or a response to the server: nothing to answer.
            return Reply(202)
        match method:
            case "ping":
                return _answer(id, {})
            case "tools/list":
                return _answer(id, {"tools": tools.listing()})
            case "tools/call":
                return await self._call(params, client=client, id=id)
            case _:
                return failure(200, METHOD_NOT_FOUND, "Method not found", id=id)

    def close(self, session: str, client: str) -> bool:
        """Ends `session` of `client`; false when it has no such open session."""
        return self._sessions.close(session, client)

    def _initialize(self, params: dict[str, Any], *, client: str, id: RequestId) -> Reply:
        requested = params.get("protocolVersion")
        if not isinstance(requested, str):
            return failure(200, INVALID_PARAMS, "Invalid params", id=id)
        opened = self._sessions.open(client)
        if isinstance(opened, Refusal):
            return refused(opened, id=id)
        negotiated = requested if requested in SUPPORTED_VERSIONS else PREFERRED_VERSION
        reply = _answer(
            id,
            {
                "protocolVersion": negotiated,
                "capabilities": {"tools": {"listChanged": False}},
                "serverInfo": {"name": SERVER_NAME, "version": self._version},
                "instructions": self._instructions,
            },
        )
        return Reply(reply.status, reply.body, {"mcp-session-id": opened})

    async def _call(self, params: dict[str, Any], *, client: str, id: RequestId) -> Reply:
        name = params.get("name")
        if not isinstance(name, str):
            return failure(200, INVALID_PARAMS, "Invalid params", id=id)
        if name not in tools.TOOL_NAMES:
            return failure(200, INVALID_PARAMS, "Unknown tool", id=id)
        page = tools.page_argument(params.get("arguments", {}))
        if page is None:
            return _answer(id, tools.error(ReadError("invalid_arguments")))
        limited = self._reads.admit(client)
        if limited is not None:
            return refused(limited, id=id)
        if self._in_flight >= self._settings.max_concurrent:
            return refused(Refusal("busy", 503), id=id)
        self._in_flight += 1
        try:
            read = await self._reader.read(name, page)
        finally:
            self._in_flight -= 1
        if isinstance(read, ReadError):
            _log.info("tool error: %s", read.code)
            return _answer(id, tools.error(read))
        return _answer(id, tools.result(read, self._settings.site_origin))


def _answer(id: RequestId, result: dict[str, Any]) -> Reply:
    return Reply(200, {"jsonrpc": "2.0", "id": id, "result": result})


def _valid_envelope(message: object) -> bool:
    if not isinstance(message, dict) or message.get("jsonrpc") != "2.0":
        return False
    if "id" in message:
        id = message["id"]
        if isinstance(id, bool) or not isinstance(id, str | int) or len(str(id)) > 200:
            return False
    if "params" in message and not isinstance(message["params"], dict):
        return False
    if "method" in message:
        return isinstance(message["method"], str)
    # A client's response to the server: an id and a result or an error.
    return "id" in message and ("result" in message or "error" in message)
