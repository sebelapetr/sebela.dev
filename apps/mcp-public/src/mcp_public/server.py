"""The MCP server itself: the official SDK's low-level server with this server's one tool.

The SDK (`mcp`, pinned exactly) speaks the protocol: the current revision without sessions and the
session-based legacy revisions, on one endpoint. This module only answers its two handlers. The
listing is `tools.listing()`; a call checks the tool name and the arguments, then the client's read
rate and the overall number of reads in flight, and only then reads its one fixed upstream path.

A handler never raises for a client's mistake: the SDK turns an unexpected exception into a
generic internal error, so an unknown tool is an `MCPError` (invalid params) raised before anything
is forwarded, and every other failure is a tool result with `isError` and a stable code. The
transport bounds (Host, Origin, request rates, in-flight requests, body size) belong to `app`,
which hands each request's client key to the handlers in the ASGI scope's state.
"""

from __future__ import annotations

import logging
from importlib import metadata
from typing import Any, Final

from mcp import types
from mcp.server.context import ServerRequestContext
from mcp.server.lowlevel import Server
from mcp.shared.exceptions import MCPError

from mcp_public import tools
from mcp_public.config import Settings
from mcp_public.limits import RateLimiter
from mcp_public.upstream import CapabilityReader, ReadError

SERVER_NAME: Final = "sebela-public"
#: The key under the ASGI scope's `state` where `app` puts the request's client key.
CLIENT_STATE: Final = "client"
#: JSON-RPC "invalid params", the SDK's answer to a tool this server does not have.
INVALID_PARAMS: Final = -32602

_log = logging.getLogger("mcp_public")


def build(settings: Settings, reader: CapabilityReader, reads: RateLimiter) -> Server[Any]:
    """The SDK server answering `tools/list` and `tools/call` for `settings`."""
    in_flight = 0

    async def list_tools(
        _: ServerRequestContext[Any, Any], __: types.PaginatedRequestParams | None
    ) -> types.ListToolsResult:
        return types.ListToolsResult(tools=_TOOLS)

    async def call_tool(
        ctx: ServerRequestContext[Any, Any], params: types.CallToolRequestParams
    ) -> types.CallToolResult:
        nonlocal in_flight
        if params.name not in tools.TOOL_NAMES:
            raise MCPError(INVALID_PARAMS, "Unknown tool")
        checked = tools.checked_arguments(
            params.name, {} if params.arguments is None else params.arguments
        )
        if checked is None:
            return _result(tools.error(ReadError("invalid_arguments")))
        arguments, page = checked
        limited = reads.admit(_client(ctx))
        if limited is not None:
            _log.info("refused: %s", limited.code)
            return _result(tools.error(ReadError("rate_limited", limited.retry_after)))
        if in_flight >= settings.max_concurrent:
            _log.info("refused: busy")
            return _result(tools.error(ReadError("busy")))
        in_flight += 1
        try:
            read = await reader.read(params.name, arguments, page)
        finally:
            in_flight -= 1
        if isinstance(read, ReadError):
            _log.info("tool error: %s", read.code)
            return _result(tools.error(read))
        return _result(tools.result(read, settings.site_origin))

    return Server(
        SERVER_NAME,
        version=_version(),
        instructions=(
            f"Read-only access to the published records of {tools.site_name(settings.site_origin)}:"
            " the profile, experience, projects and case studies, explorations, services,"
            " technologies, education, current focus, the learning roadmap and diary, books and"
            " events; each tool reads one of them a page at a time."
            " Every record in a result carries its source identifier and its canonical URL on the"
            f" website; cite them. {tools.MARKING}"
        ),
        on_list_tools=list_tools,
        on_call_tool=call_tool,
    )


_TOOLS: Final = [
    types.Tool(
        name=entry["name"],
        title=entry["title"],
        description=entry["description"],
        input_schema=entry["inputSchema"],
        annotations=types.ToolAnnotations(
            title=entry["annotations"]["title"],
            read_only_hint=entry["annotations"]["readOnlyHint"],
            destructive_hint=entry["annotations"]["destructiveHint"],
            idempotent_hint=entry["annotations"]["idempotentHint"],
            open_world_hint=entry["annotations"]["openWorldHint"],
        ),
    )
    for entry in tools.listing()
]


def _client(ctx: ServerRequestContext[Any, Any]) -> str:
    """The client key `app` stored for this request; every request passes `app` first."""
    state = getattr(ctx.request, "scope", {}).get("state", {})
    key = state.get(CLIENT_STATE)
    if not isinstance(key, str):
        raise RuntimeError("request did not pass the guard")
    return key


def _result(body: dict[str, Any]) -> types.CallToolResult:
    return types.CallToolResult(
        content=[types.TextContent(type="text", text=part["text"]) for part in body["content"]],
        structured_content=body["structuredContent"],
        is_error=body["isError"],
    )


def _version() -> str:
    try:
        return metadata.version("mcp-public")
    except metadata.PackageNotFoundError:
        return "0.0.0"
