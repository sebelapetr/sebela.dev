"""What a public request can never reach: generation, writes, conversations, credentials, originals.

Every test watches the test AI service's request log: the only requests the MCP server ever makes
are `GET /v1/capabilities/<route>` of the tool called, without a credential, a cookie or a
forwarded client header.
"""

from __future__ import annotations

import dataclasses
from urllib.parse import urlencode

import pytest
from llm_agent import READ_CAPABILITIES

from mcp_public.config import Settings
from tests.conftest import (
    CONTRACT_ROUTES,
    DETAIL_ARGUMENT,
    Server,
    call,
    headers,
    initialize,
    modern,
    result_of,
)

FORBIDDEN_TOOLS = (
    "generate",
    "chat",
    "ask",
    "create_conversation",
    "continue_conversation",
    "delete_conversation",
    "list_conversations",
    "save",
    "upload",
    "delete",
    "get_contact",
    "read_original",
    "get_source_original",
    "list_api_keys",
    "search",
    "search_knowledge",
    "embed",
    "get_embedding",
    "../../v1/chat",
    "/v1/chat",
    "http://ai.example.test/v1/chat",
    "profile",
    "GET_PROFILE",
    "get_profile ",
    "x" * 5000,
)


@pytest.mark.parametrize("name", FORBIDDEN_TOOLS)
async def test_an_unknown_tool_fails_without_forwarding_anything(server: Server, name: str) -> None:
    async with server.client() as client:
        session = await initialize(client)
        response = await call(client, session, name, {})
    assert response.status_code == 200
    error = response.json()["error"]
    assert error["code"] == -32602
    assert error["message"] == "Unknown tool"
    assert name not in response.text
    assert server.upstream.requests == []


@pytest.mark.parametrize("name", ["generate", "../../v1/chat", "GET_PROFILE"])
async def test_an_unknown_tool_of_the_current_revision_fails_without_forwarding(
    server: Server, name: str
) -> None:
    async with server.client() as client:
        response = await client.post("/mcp", **modern("tools/call", {"name": name}))
    assert response.json()["error"]["code"] == -32602
    assert server.upstream.requests == []


@pytest.mark.parametrize("name", [None, 7, ["get_profile"], {"name": "get_profile"}])
async def test_a_tool_name_that_is_not_a_string_is_invalid(server: Server, name: object) -> None:
    async with server.client() as client:
        session = await initialize(client)
        response = await client.post(
            "/mcp",
            json={"jsonrpc": "2.0", "id": 5, "method": "tools/call", "params": {"name": name}},
            headers=headers(session),
        )
    assert response.json()["error"]["code"] == -32602
    assert server.upstream.requests == []


@pytest.mark.parametrize("name", READ_CAPABILITIES)
async def test_the_only_upstream_request_is_the_tool_s_public_read_without_credentials(
    server: Server, name: str
) -> None:
    argument = DETAIL_ARGUMENT.get(name)
    arguments = {argument: "fictional-record"} if argument else {}
    async with server.client() as client:
        session = await initialize(client)
        result_of(
            await client.post(
                "/mcp",
                json={
                    "jsonrpc": "2.0",
                    "id": 2,
                    "method": "tools/call",
                    "params": {"name": name, "arguments": arguments},
                },
                headers={
                    **headers(session),
                    "Authorization": "Bearer visitor-supplied-token",
                    "Cookie": "session=visitor",
                    "X-Forwarded-For": "198.51.100.1",
                },
            )
        )
    assert len(server.upstream.requests) == 1
    method, path, query, sent = server.upstream.requests[0]
    expected_query = urlencode({**arguments, "page": 1})
    assert (method, path, query) == (
        "GET",
        f"/v1/capabilities/{CONTRACT_ROUTES[name]}",
        expected_query,
    )
    for header in ("authorization", "cookie", "x-forwarded-for", "mcp-session-id", "origin"):
        assert header not in sent
    assert "visitor" not in str(sent)


async def test_a_tool_call_needs_an_open_session(server: Server) -> None:
    async with server.client() as client:
        response = await call(client, "y" * 43)
    assert response.status_code == 404
    assert server.upstream.requests == []


def test_the_settings_hold_no_credential() -> None:
    names = {setting.name for setting in dataclasses.fields(Settings)}
    for word in ("key", "token", "secret", "password", "credential", "database", "storage"):
        assert not any(word in name for name in names), word


def test_settings_from_the_environment_never_read_a_credential() -> None:
    env = {
        "MCP_PUBLIC_HOST": "mcp.example.test",
        "MCP_PUBLIC_PORT": "1",
        "MCP_PUBLIC_AI_SERVICE_URL": "http://ai.example.test",
        "MCP_PUBLIC_BASE_URL": "https://mcp.example.test",
        "MCP_PUBLIC_SITE_ORIGIN": "https://site.example.test",
    }
    read: list[str] = []

    class Watched(dict[str, str]):
        def get(self, key: str, default: object = None) -> object:  # type: ignore[override]
            read.append(key)
            return super().get(key, default)

        def __getitem__(self, key: str) -> str:
            read.append(key)
            return super().__getitem__(key)

        def __contains__(self, key: object) -> bool:
            read.append(str(key))
            return super().__contains__(key)

    Settings.from_env(Watched(env))
    assert read
    assert all(key.startswith("MCP_PUBLIC_") for key in read)
