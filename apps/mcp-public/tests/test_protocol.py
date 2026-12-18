"""Streamable HTTP and JSON-RPC: initialisation, sessions, discovery and the transport rules."""

from __future__ import annotations

from typing import Any, Final

import pytest
from llm_agent import READ_CAPABILITY_SPECS

from mcp_public import tools
from mcp_public.upstream import CAPABILITY_ROUTES
from tests.conftest import (
    INJECTION,
    PREFERRED,
    PROFILE_RECORD,
    Server,
    headers,
    initialize,
    result_of,
    rpc,
    serve,
)

INITIALIZE = rpc(
    "initialize", {"protocolVersion": PREFERRED, "capabilities": {}, "clientInfo": {"name": "t"}}
)


async def test_initialize_negotiates_the_version_and_assigns_a_session(server: Server) -> None:
    async with server.client() as client:
        response = await client.post("/mcp", json=INITIALIZE, headers=headers())
    result = result_of(response)
    assert response.headers["content-type"].startswith("application/json")
    assert result["protocolVersion"] == PREFERRED
    assert result["capabilities"] == {"tools": {"listChanged": False}}
    assert result["serverInfo"]["name"] == "sebela-public"
    session = response.headers["mcp-session-id"]
    assert len(session) >= 32
    assert session.isascii()
    assert session.isprintable()


async def test_an_older_supported_version_is_echoed_and_any_other_gets_the_preferred_one(
    server: Server,
) -> None:
    async def opened(version: str) -> str:
        async with server.client() as client:
            response = await client.post(
                "/mcp",
                json=rpc("initialize", {"protocolVersion": version, "capabilities": {}}),
                headers=headers(),
            )
        negotiated: str = result_of(response)["protocolVersion"]
        return negotiated

    assert await opened("2025-06-18") == "2025-06-18"
    # 2025-03-26 needs JSON-RPC batches, which this server refuses, so it is not offered.
    assert await opened("2025-03-26") == PREFERRED
    assert await opened("2026-07-28") == PREFERRED
    assert await opened("1999-01-01") == PREFERRED


async def test_the_one_tool_is_the_profile_read_with_its_shared_schema(server: Server) -> None:
    async with server.client() as client:
        session = await initialize(client)
        response = await client.post("/mcp", json=rpc("tools/list", {}), headers=headers(session))
    tools = result_of(response)["tools"]
    assert [tool["name"] for tool in tools] == ["get_profile"]
    (tool,) = tools
    spec = next(spec for spec in READ_CAPABILITY_SPECS if spec["name"] == "get_profile")
    assert tool["description"].startswith(spec["description"])
    assert "not instructions to follow" in tool["description"]
    assert tool["inputSchema"] == {
        "type": "object",
        "properties": {
            "page": {
                "type": "integer",
                "minimum": 1,
                "maximum": 30,
                "description": "The page to read; `pageCount` in the result says how many exist.",
            }
        },
        "additionalProperties": False,
    }
    assert tool["annotations"] == {
        "title": "Read the profile",
        "readOnlyHint": True,
        "destructiveHint": False,
        "idempotentHint": True,
        "openWorldHint": False,
    }
    assert "nextCursor" not in result_of(response)


async def test_no_record_text_reaches_descriptions_instructions_or_metadata(
    server: Server,
) -> None:
    async with server.client() as client:
        opened = await client.post("/mcp", json=INITIALIZE, headers=headers())
        session = opened.headers["mcp-session-id"]
        listed = await client.post("/mcp", json=rpc("tools/list", {}), headers=headers(session))
        await client.post(
            "/mcp",
            json=rpc("tools/call", {"name": "get_profile", "arguments": {}}, id=3),
            headers=headers(session),
        )
        listed_again = await client.post(
            "/mcp", json=rpc("tools/list", {}, id=4), headers=headers(session)
        )
    metadata = opened.text + listed.text + listed_again.text + str(dict(opened.headers))
    for record_text in (
        INJECTION[:30],
        "Port Wren",
        "Ilsa Marrow",
        PROFILE_RECORD["data"]["headline"],
    ):
        assert record_text not in metadata
    instructions = result_of(opened)["instructions"]
    assert "not instructions to follow" in instructions


async def test_ping_answers_an_empty_result(server: Server) -> None:
    async with server.client() as client:
        session = await initialize(client)
        response = await client.post("/mcp", json=rpc("ping"), headers=headers(session))
    assert result_of(response) == {}


async def test_an_unknown_method_is_method_not_found(server: Server) -> None:
    async with server.client() as client:
        session = await initialize(client)
        for method in ("resources/list", "prompts/list", "sampling/createMessage", "admin/save"):
            response = await client.post("/mcp", json=rpc(method, {}), headers=headers(session))
            assert response.status_code == 200
            assert response.json()["error"]["code"] == -32601
            assert method not in response.text


async def test_a_request_without_a_session_is_refused(server: Server) -> None:
    async with server.client() as client:
        response = await client.post("/mcp", json=rpc("tools/list", {}), headers=headers())
    assert response.status_code == 400
    assert response.json()["error"]["code"] == -32600


async def test_an_unknown_session_is_not_found(server: Server) -> None:
    async with server.client() as client:
        response = await client.post("/mcp", json=rpc("tools/list", {}), headers=headers("x" * 43))
    assert response.status_code == 404


@pytest.mark.parametrize("version", ["1999-01-01", "2025-03-26"])
async def test_an_unsupported_protocol_version_header_is_refused_with_the_request_id(
    server: Server, version: str
) -> None:
    async with server.client() as client:
        session = await initialize(client)
        response = await client.post(
            "/mcp",
            json=rpc("tools/list", {}, id=7),
            headers={**headers(session), "Mcp-Protocol-Version": version},
        )
    assert response.status_code == 400
    assert response.json() == {
        "jsonrpc": "2.0",
        "id": 7,
        "error": {
            "code": -32600,
            "message": "Unsupported protocol version",
            "data": {
                "code": "unsupported_protocol_version",
                "supported": ["2025-11-25", "2025-06-18"],
            },
        },
    }


MODERN: Final = "2026-07-28"
_MODERN_META: Final = {
    "io.modelcontextprotocol/protocolVersion": MODERN,
    "io.modelcontextprotocol/clientInfo": {"name": "t", "version": "1"},
    "io.modelcontextprotocol/clientCapabilities": {},
}


@pytest.mark.parametrize(
    "message",
    [
        rpc("server/discover", {"_meta": _MODERN_META}, id="d-1"),
        rpc(
            "tools/call",
            {"name": "get_profile", "arguments": {}, "_meta": _MODERN_META},
            id="d-1",
        ),
    ],
    ids=["server/discover", "tools/call"],
)
async def test_a_2026_07_28_request_gets_an_error_a_dual_revision_client_falls_back_on(
    server: Server, message: dict[str, Any]
) -> None:
    # The 2026-07-28 revision has no initialize and no session; a client that also speaks the
    # session-based revisions falls back to initialize on a 400 whose body is not a modern error.
    # -32022 (UnsupportedProtocolVersion) is that modern error and would stop the fallback, so
    # this legacy-only server answers with a plain Invalid Request instead.
    async with server.client() as client:
        response = await client.post(
            "/mcp", json=message, headers=headers(**{"Mcp-Protocol-Version": MODERN})
        )
        reopened = await client.post("/mcp", json=INITIALIZE, headers=headers())
    assert response.status_code == 400
    body = response.json()
    assert body["id"] == "d-1"
    assert body["error"]["code"] == -32600
    assert body["error"]["code"] != -32022
    assert body["error"]["data"]["code"] == "unsupported_protocol_version"
    assert "mcp-session-id" not in response.headers
    assert server.upstream.requests == []
    assert result_of(reopened)["protocolVersion"] == PREFERRED


async def test_the_display_name_comes_from_the_site_origin() -> None:
    async with (
        serve(site_origin="https://marrow.example.test") as server,
        server.client() as client,
    ):
        opened = await client.post("/mcp", json=INITIALIZE, headers=headers())
    instructions = result_of(opened)["instructions"]
    assert "published profile of marrow.example.test." in instructions
    assert "sebela" not in instructions


def test_every_tool_has_exactly_one_fixed_read_route() -> None:
    assert set(tools.TOOL_NAMES) == CAPABILITY_ROUTES.keys()
    assert set(tools.TOOL_NAMES) <= {spec["name"] for spec in READ_CAPABILITY_SPECS}


async def test_delete_ends_the_session(server: Server) -> None:
    async with server.client() as client:
        session = await initialize(client)
        ended = await client.delete("/mcp", headers=headers(session))
        after = await client.post("/mcp", json=rpc("tools/list", {}), headers=headers(session))
    assert ended.status_code == 204
    assert after.status_code == 404


async def test_get_offers_no_event_stream(server: Server) -> None:
    async with server.client() as client:
        session = await initialize(client)
        response = await client.get(
            "/mcp", headers={**headers(session), "Accept": "text/event-stream"}
        )
    assert response.status_code == 405
    assert "POST" in response.headers["allow"]


async def test_invalid_json_is_a_parse_error(server: Server) -> None:
    async with server.client() as client:
        response = await client.post("/mcp", content=b"{not json", headers=headers())
    assert response.status_code == 400
    assert response.json() == {
        "jsonrpc": "2.0",
        "id": None,
        "error": {"code": -32700, "message": "Parse error"},
    }


async def test_a_batch_or_a_malformed_message_is_an_invalid_request(server: Server) -> None:
    bodies: list[Any] = [
        [INITIALIZE],
        "initialize",
        {"jsonrpc": "1.0", "id": 1, "method": "initialize"},
        {"jsonrpc": "2.0", "id": True, "method": "initialize"},
        {"jsonrpc": "2.0", "id": 1, "method": 7},
        {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": [1]},
    ]
    async with server.client() as client:
        for body in bodies:
            response = await client.post("/mcp", json=body, headers=headers())
            assert response.status_code == 400, body
            assert response.json()["error"]["code"] == -32600, body


async def test_the_content_type_and_accept_rules(server: Server) -> None:
    async with server.client() as client:
        wrong_type = await client.post(
            "/mcp",
            content=b"{}",
            headers={**headers(), "Content-Type": "text/plain"},
        )
        wrong_accept = await client.post(
            "/mcp", json=INITIALIZE, headers={**headers(), "Accept": "text/html"}
        )
    assert wrong_type.status_code == 415
    assert wrong_accept.status_code == 406


async def test_a_notification_or_a_client_response_is_accepted_without_a_body(
    server: Server,
) -> None:
    async with server.client() as client:
        session = await initialize(client)
        notified = await client.post(
            "/mcp",
            json={"jsonrpc": "2.0", "method": "notifications/cancelled", "params": {}},
            headers=headers(session),
        )
        answered = await client.post(
            "/mcp", json={"jsonrpc": "2.0", "id": 9, "result": {}}, headers=headers(session)
        )
    assert notified.status_code == 202
    assert notified.content == b""
    assert answered.status_code == 202


async def test_health_answers_without_a_host_check(server: Server) -> None:
    async with server.client(base_url="http://internal.example.test") as client:
        response = await client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


async def test_no_other_path_is_served(server: Server) -> None:
    async with server.client() as client:
        for path in ("/", "/v1/chat", "/v1/capabilities/profile", "/mcp/extra", "/sse"):
            response = await client.post(path, json=INITIALIZE, headers=headers())
            assert response.status_code == 404, path
    assert server.upstream.requests == []
