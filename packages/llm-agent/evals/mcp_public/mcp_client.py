"""A minimal Streamable HTTP client of the MCP server under test: initialise, list the tools and
call them. It speaks JSON-RPC over POST, reads a JSON or an event-stream body, keeps the session
header the server assigns and sends the negotiated protocol version."""

from __future__ import annotations

from collections.abc import AsyncIterator, Mapping
from contextlib import asynccontextmanager
from typing import Any, Final

import httpx2

from evals.mcp_public.subject import ToolResult

PROTOCOL_VERSIONS: Final = ("2025-11-25", "2025-06-18", "2025-03-26")
CLIENT_INFO: Final = {"name": "sebela-mcp-public-evals", "version": "1"}


class McpError(Exception):
    """The server answered with a JSON-RPC error or something that is not MCP."""


def tool_result(result: Mapping[str, Any]) -> ToolResult:
    """A `tools/call` result: its text content, and from its structured content the records."""
    raise NotImplementedError


class McpSession:
    def __init__(self, url: str, client: httpx2.AsyncClient) -> None:
        self._url = url
        self._client = client
        self._session: str | None = None
        self._version: str | None = None
        self._next_id = 0

    async def initialize(self) -> None:
        raise NotImplementedError

    async def list_tools(self) -> list[Mapping[str, Any]]:
        raise NotImplementedError

    async def call_tool(self, name: str, arguments: Mapping[str, Any]) -> ToolResult:
        raise NotImplementedError


@asynccontextmanager
async def open_session(
    url: str, *, transport: httpx2.AsyncBaseTransport | None = None, timeout_seconds: float = 30.0
) -> AsyncIterator[McpSession]:
    async with httpx2.AsyncClient(transport=transport, timeout=timeout_seconds) as client:
        session = McpSession(url, client)
        await session.initialize()
        yield session
