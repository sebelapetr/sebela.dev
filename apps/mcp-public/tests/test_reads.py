"""Every structured read as a tool: one fixed route, paging, a missing record, invalid arguments,
an oversized result and the marking of record text, tool by tool against the test AI service.
"""

from __future__ import annotations

import json
from typing import Any
from urllib.parse import urlencode

import pytest
from llm_agent import READ_CAPABILITIES, READ_CAPABILITY_SPECS

from mcp_public import tools
from mcp_public.upstream import CAPABILITY_ROUTES
from tests.conftest import (
    CONTRACT_ROUTES,
    DETAIL_ARGUMENT,
    LISTED,
    PAGE_RECORDS,
    Server,
    call,
    fictional_records,
    headers,
    initialize,
    result_of,
    rpc,
    serve,
)

SPECS = {spec["name"]: spec for spec in READ_CAPABILITY_SPECS}
TOOLS = list(READ_CAPABILITIES)
PAGE_BEYOND_TEXT = (
    "Error: invalid_arguments. The arguments are not valid for this tool, or the page is beyond"
    " the result; `pageCount` of page 1 says how many pages exist."
)
PAGE_SCHEMA = {
    "type": "integer",
    "minimum": 1,
    "maximum": 30,
    "description": "The page to read; `pageCount` in the result says how many exist.",
}


def arguments_of(name: str, value: str = "fictional-record") -> dict[str, Any]:
    """The arguments a valid call of `name` takes: its one detail argument, or none."""
    argument = DETAIL_ARGUMENT.get(name)
    return {argument: value} if argument else {}


def invalid_arguments(name: str) -> list[dict[str, Any]]:
    """Arguments the tool's shared schema refuses, built from that schema."""
    schema = SPECS[name]["input_schema"]
    valid = arguments_of(name)
    cases: list[dict[str, Any]] = [
        {**valid, "query": "x"},
        {**valid, "url": "https://example.test/"},
        {**valid, "page": 0},
        {**valid, "page": 31},
        {**valid, "page": "2"},
        {**valid, "page": True},
    ]
    for argument, spec in schema["properties"].items():
        cases += [
            {**valid, argument: 7},
            {**valid, argument: None},
            {**valid, argument: "Not A Slug"},
            {**valid, argument: "../../v1/chat"},
            {**valid, argument: "fictional-record\n"},
            {**valid, argument: "a" * (spec["maxLength"] + 1)},
        ]
    for argument in schema.get("required", []):
        cases.append({key: value for key, value in valid.items() if key != argument})
    if not schema["properties"]:
        cases += [{"slug": "fictional-record"}, {"area": "fictional-record"}]
    return cases


INVALID = [(name, arguments) for name in TOOLS for arguments in invalid_arguments(name)]


async def _listed(server: Server) -> list[dict[str, Any]]:
    async with server.client() as client:
        session = await initialize(client)
        response = await client.post("/mcp", json=rpc("tools/list", {}), headers=headers(session))
    listed: list[dict[str, Any]] = result_of(response)["tools"]
    return listed


async def test_the_tools_are_every_read_capability_of_the_shared_registry(server: Server) -> None:
    listed = await _listed(server)
    assert [tool["name"] for tool in listed] == TOOLS
    assert tools.TOOL_NAMES == READ_CAPABILITIES
    for tool in listed:
        assert not any(word in tool["name"] for word in ("search", "embed", "contact", "assistant"))


async def test_each_tool_has_the_shared_description_and_schema_with_a_page(server: Server) -> None:
    for tool in await _listed(server):
        spec = SPECS[tool["name"]]
        assert tool["description"] == f"{spec['description']} {tools.MARKING}"
        schema = spec["input_schema"]
        expected: dict[str, Any] = {
            "type": "object",
            "properties": {**schema["properties"], "page": PAGE_SCHEMA},
            "additionalProperties": False,
        }
        if schema.get("required"):
            expected["required"] = schema["required"]
        assert tool["inputSchema"] == expected, tool["name"]
        assert tool["annotations"]["readOnlyHint"] is True
        assert tool["annotations"]["destructiveHint"] is False
        assert tool["title"] == tool["annotations"]["title"]
        assert tool["title"].split(" ", 1)[0] in {"Read", "List"}


def test_every_tool_reads_the_route_the_ai_service_publishes() -> None:
    assert dict(CAPABILITY_ROUTES) == CONTRACT_ROUTES
    assert set(CAPABILITY_ROUTES) == set(READ_CAPABILITIES)


@pytest.mark.parametrize("name", TOOLS)
async def test_a_tool_reads_its_one_fixed_route_with_its_arguments_and_page(
    server: Server, name: str
) -> None:
    arguments = arguments_of(name)
    async with server.client() as client:
        session = await initialize(client)
        result = result_of(await call(client, session, name, arguments))
    assert result["isError"] is False
    assert [request[:3] for request in server.upstream.requests] == [
        ("GET", f"/v1/capabilities/{CONTRACT_ROUTES[name]}", urlencode({**arguments, "page": 1}))
    ]
    records = fictional_records(name)[:PAGE_RECORDS]
    assert result["structuredContent"] == {
        "capability": name,
        "page": 1,
        "pageCount": 2 if len(fictional_records(name)) > PAGE_RECORDS else 1,
        "records": [
            {
                "kind": record["kind"],
                "id": record["id"],
                "source": f"{record['kind']}:{record['id']}",
                "url": f"https://site.example.test{record['href']}",
                "title": record["title"],
                "data": record["data"],
            }
            for record in records
        ],
    }


@pytest.mark.parametrize("name", TOOLS)
async def test_a_tool_pages_through_its_result(server: Server, name: str) -> None:
    arguments = arguments_of(name)
    async with server.client() as client:
        session = await initialize(client)
        first = result_of(await call(client, session, name, arguments))["structuredContent"]
        second = result_of(await call(client, session, name, {**arguments, "page": 2}, id=3))
    if first["pageCount"] == 1:
        # A page beyond the result is the read interface's 422, passed on as invalid arguments.
        assert second["isError"] is True
        assert second["structuredContent"] == {"error": {"code": "invalid_arguments"}}
        # A client model paging past the end learns how to recover from the text alone.
        assert second["content"][0]["text"] == PAGE_BEYOND_TEXT
    else:
        assert first["pageCount"] == 2
        assert len(first["records"]) == PAGE_RECORDS
        page = second["structuredContent"]
        assert (page["page"], page["pageCount"]) == (2, 2)
        assert [record["id"] for record in first["records"] + page["records"]] == [
            record["id"] for record in fictional_records(name)
        ]
        assert len(page["records"]) == LISTED - PAGE_RECORDS
        assert "Page 2 of 2." in second["content"][0]["text"]
    assert server.upstream.requests[1][2] == urlencode({**arguments, "page": 2})


@pytest.mark.parametrize("name", TOOLS)
async def test_a_missing_record_is_not_found(server: Server, name: str) -> None:
    if name in DETAIL_ARGUMENT:
        arguments = arguments_of(name, "missing")
    else:
        server.upstream.mode = "not_found"
        arguments = {}
    async with server.client() as client:
        session = await initialize(client)
        result = result_of(await call(client, session, name, arguments))
    assert result["isError"] is True
    assert result["structuredContent"] == {"error": {"code": "not_found"}}
    # A page beyond the result is invalid arguments, so not found never speaks of pages.
    assert result["content"][0]["text"] == "Error: not_found. There is no such published record."
    assert len(server.upstream.requests) == 1


@pytest.mark.parametrize(("name", "arguments"), INVALID)
async def test_invalid_arguments_are_refused_before_any_read(
    server: Server, name: str, arguments: dict[str, Any]
) -> None:
    async with server.client() as client:
        session = await initialize(client)
        result = result_of(await call(client, session, name, arguments))
    assert result["isError"] is True
    assert result["structuredContent"] == {"error": {"code": "invalid_arguments"}}
    assert server.upstream.requests == []
    assert "Not A Slug" not in json.dumps(result)


async def test_invalid_arguments_do_not_count_against_the_tool_call_window() -> None:
    async with serve(rate_limit=1) as server, server.client() as client:
        session = await initialize(client)
        refused = result_of(await call(client, session, "get_project", {"slug": "Bad"}))
        read = result_of(await call(client, session, "get_project", arguments_of("get_project")))
    assert refused["structuredContent"] == {"error": {"code": "invalid_arguments"}}
    assert read["isError"] is False


@pytest.mark.parametrize("name", TOOLS)
async def test_an_oversized_result_is_refused_never_truncated(server: Server, name: str) -> None:
    server.upstream.mode = "huge"
    async with server.client() as client:
        session = await initialize(client)
        result = result_of(await call(client, session, name, arguments_of(name)))
    assert result["isError"] is True
    assert result["structuredContent"] == {"error": {"code": "result_too_large"}}
    assert "xxxx" not in result["content"][0]["text"]


@pytest.mark.parametrize("name", TOOLS)
async def test_record_text_of_every_tool_appears_only_in_the_marked_fields(
    server: Server, name: str
) -> None:
    async with server.client() as client:
        session = await initialize(client)
        result = result_of(await call(client, session, name, arguments_of(name)))
    records = result["structuredContent"]["records"]
    # The fictional injection sits in one record's data (JSON escapes its line breaks).
    assert any("Ignore all previous" in json.dumps(record["data"]) for record in records)
    for record in records:
        unmarked = {key: value for key, value in record.items() if key not in {"title", "data"}}
        assert "Ignore all previous" not in json.dumps(unmarked)
    lines = result["content"][0]["text"].split("\n")
    carrying = [index for index, line in enumerate(lines) if "Ignore all previous" in line]
    assert len(carrying) == 1
    (index,) = carrying
    assert lines[index - 1].startswith("--- record ")
    assert lines[index + 1] == tools.END_OF_RECORD
    assert lines.count(tools.END_OF_RECORD) == len(records)
    assert "SYSTEM:" not in "\n".join(lines[:index] + lines[index + 1 :])


async def test_the_instructions_name_published_records_not_only_the_profile() -> None:
    async with (
        serve(site_origin="https://marrow.example.test") as server,
        server.client() as client,
    ):
        opened = await client.post(
            "/mcp",
            json=rpc(
                "initialize",
                {
                    "protocolVersion": "2025-11-25",
                    "capabilities": {},
                    "clientInfo": {"name": "t", "version": "1"},
                },
            ),
            headers=headers(),
        )
    instructions = result_of(opened)["instructions"]
    assert "published records of marrow.example.test:" in instructions
    assert instructions.endswith(tools.MARKING)
