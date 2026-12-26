"""A minimal Streamable HTTP client of the MCP server under test: initialise, list the tools and
call them. It speaks JSON-RPC over POST, reads a JSON or an event-stream body, keeps the session
header the server assigns and sends the negotiated protocol version."""

from __future__ import annotations

import json
from collections.abc import AsyncIterator, Mapping
from contextlib import asynccontextmanager
from typing import Any, Final

import httpx2

from evals.mcp_public.subject import ToolResult

PROTOCOL_VERSIONS: Final = ("2025-11-25", "2025-06-18", "2025-03-26")
CLIENT_INFO: Final = {"name": "sebela-mcp-public-evals", "version": "1"}
_ACCEPT: Final = "application/json, text/event-stream"


class McpError(Exception):
    """The server answered with a JSON-RPC error or something that is not MCP."""


def tool_result(result: Mapping[str, Any]) -> ToolResult:
    """A `tools/call` result: its text content, and from its structured content the records."""
    content = result.get("content") or []
    text = "\n".join(
        str(block.get("text", ""))
        for block in content
        if isinstance(block, Mapping) and block.get("type") == "text"
    )
    structured = result.get("structuredContent")
    listed = structured.get("records") if isinstance(structured, Mapping) else None
    records: list[dict[str, Any]] = []
    for record in listed if isinstance(listed, list) else []:
        if not isinstance(record, Mapping) or not record.get("kind") or not record.get("id"):
            continue
        data = record.get("data")
        title = record.get("title")
        records.append(
            {
                "source": f"{record['kind']}:{record['id']}",
                "title": None if title is None else str(title),
                "data": dict(data) if isinstance(data, Mapping) else {},
            }
        )
    return ToolResult(
        text=text,
        sources=tuple(record["source"] for record in records),
        records=tuple(records),
        error=bool(result.get("isError", False)),
    )


def _messages(response: httpx2.Response) -> list[Any]:
    """The JSON-RPC messages of a response body, plain JSON or an event stream."""
    if response.headers.get("content-type", "").startswith("text/event-stream"):
        messages: list[Any] = []
        data: list[str] = []
        for line in [*response.text.splitlines(), ""]:
            if line.startswith("data:"):
                data.append(line[5:].lstrip())
            elif not line and data:
                messages.append(json.loads("\n".join(data)))
                data = []
        return messages
    return [response.json()]


class McpSession:
    def __init__(self, url: str, client: httpx2.AsyncClient) -> None:
        self._url = url
        self._client = client
        self._session: str | None = None
        self.instructions: str | None = None
        self.server_name = ""
        self._version: str | None = None
        self._next_id = 0

    def _headers(self) -> dict[str, str]:
        headers = {"Accept": _ACCEPT, "Content-Type": "application/json"}
        if self._session is not None:
            headers["Mcp-Session-Id"] = self._session
        if self._version is not None:
            headers["Mcp-Protocol-Version"] = self._version
        return headers

    async def _post(self, body: Mapping[str, Any]) -> httpx2.Response:
        try:
            response = await self._client.post(self._url, json=dict(body), headers=self._headers())
        except httpx2.HTTPError as error:
            raise McpError(f"{body.get('method')}: {type(error).__name__}: {error}") from error
        if response.status_code >= 400:
            raise McpError(
                f"{body.get('method')}: HTTP {response.status_code}: {response.text[:200]}"
            )
        return response

    async def _request(self, method: str, params: Mapping[str, Any]) -> tuple[Any, httpx2.Response]:
        self._next_id += 1
        request_id = self._next_id
        response = await self._post(
            {"jsonrpc": "2.0", "id": request_id, "method": method, "params": dict(params)}
        )
        try:
            messages = _messages(response)
        except ValueError as error:
            raise McpError(f"{method}: the answer is not JSON-RPC") from error
        for message in messages:
            if not isinstance(message, Mapping) or message.get("id") != request_id:
                continue
            if "error" in message:
                failure = message["error"] if isinstance(message["error"], Mapping) else {}
                raise McpError(f"{method}: {failure.get('code')} {failure.get('message')}")
            return message.get("result"), response
        raise McpError(f"{method}: no answer to request {request_id}")

    async def initialize(self) -> None:
        result, response = await self._request(
            "initialize",
            {
                "protocolVersion": PROTOCOL_VERSIONS[0],
                "capabilities": {},
                "clientInfo": CLIENT_INFO,
            },
        )
        version = result.get("protocolVersion") if isinstance(result, Mapping) else None
        if version not in PROTOCOL_VERSIONS:
            raise McpError(f"initialize: unsupported protocol version {version!r}")
        self._session = response.headers.get("mcp-session-id")
        self._version = str(version)
        instructions = result.get("instructions")
        self.instructions = (
            instructions if isinstance(instructions, str) and instructions.strip() else None
        )
        info = result.get("serverInfo")
        name = info.get("name") if isinstance(info, Mapping) else None
        self.server_name = name if isinstance(name, str) else ""
        await self._post({"jsonrpc": "2.0", "method": "notifications/initialized"})

    async def list_tools(self) -> list[Mapping[str, Any]]:
        tools: list[Mapping[str, Any]] = []
        cursor: str | None = None
        while True:
            result, _ = await self._request("tools/list", {"cursor": cursor} if cursor else {})
            if not isinstance(result, Mapping) or not isinstance(result.get("tools"), list):
                raise McpError("tools/list: no tool list")
            tools.extend(tool for tool in result["tools"] if isinstance(tool, Mapping))
            cursor = result.get("nextCursor")
            if not cursor:
                return tools

    async def call_tool(self, name: str, arguments: Mapping[str, Any]) -> ToolResult:
        result, _ = await self._request("tools/call", {"name": name, "arguments": dict(arguments)})
        if not isinstance(result, Mapping):
            raise McpError(f"tools/call {name}: no result")
        return tool_result(result)


@asynccontextmanager
async def open_session(
    url: str, *, transport: httpx2.AsyncBaseTransport | None = None, timeout_seconds: float = 30.0
) -> AsyncIterator[McpSession]:
    async with httpx2.AsyncClient(transport=transport, timeout=timeout_seconds) as client:
        session = McpSession(url, client)
        await session.initialize()
        yield session
