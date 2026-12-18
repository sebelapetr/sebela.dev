"""Chat parity: every public MCP tool returns the records the chat's in-process read returns.

The built API runs as its e2e server on a temporary database filled from the fictional profile
fixture; the AI service runs as its own process with the fictional model; this server runs in
process over the AI service's real read interface. Each tool is paged to its end and compared with
`read_tool` over the same API, the read the chat agent's tools make, and with the chat agent's own
tool result. Hosts come from the checkout's environment files; every port is free and chosen at run
time. It needs the running Postgres.
"""

from __future__ import annotations

import ipaddress
import json
import os
import re
import secrets
import shutil
import signal
import socket
import subprocess
import sys
import threading
import time
from collections.abc import AsyncIterator, Iterator, Mapping
from dataclasses import dataclass
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

import httpx2
import pytest
from llm_agent import READ_CAPABILITIES, ApiContentReader, read_tool, versions
from llm_agent.observability.tracing import Tracer
from llm_agent.reliability.timeouts import Deadline
from llm_agent.tools.registry import PAGE_TOKENS, TOOLS, Tools

from tests.conftest import Server, call, initialize, result_of, serve

ROOT = Path(__file__).resolve().parents[4]
API_FOLDER = ROOT / "apps" / "api"
SERVICE_FOLDER = ROOT / "apps" / "ai-service"
SEED_FOLDER = ROOT / "packages" / "llm-agent" / "evals" / "datasets" / "fixtures" / "profile"
SITE_ORIGIN = "https://site.example.test"

#: Each tool's arguments over the fictional profile fixture.
ARGUMENTS: dict[str, dict[str, str]] = {
    "get_project": {"slug": "support-answer-engine"},
    "get_exploration": {"slug": "reranking-trial"},
    "get_roadmap_area": {"area": "agent-systems"},
}
#: The reads of one record, whose case study the chat tool fits into its page budget (#579).
DETAIL_READS = frozenset({"get_project", "get_exploration"})
#: Inherited settings the AI service never receives: its own (given explicitly), the provider's
#: and every database setting, since Python has no database access.
_NOT_INHERITED = ("AI_SERVICE_", "LLM_AGENT_", "ANTHROPIC_", "DATABASE_", "POSTGRES_", "MCP_")


def _environment_files() -> list[dict[str, str]]:
    """The checkout's `.env.local`, `.env` and `.env.example`, in the order they take precedence."""
    files = []
    for name in (".env.local", ".env", ".env.example"):
        path = ROOT / name
        values: dict[str, str] = {}
        if path.is_file():
            for line in path.read_text(encoding="utf-8").splitlines():
                match = re.match(r"^\s*([A-Za-z_]\w*)\s*=\s*(.*?)\s*$", line)
                if match and not line.lstrip().startswith("#"):
                    values[match[1]] = match[2].strip("'\"")
        files.append(values)
    return files


def setting(name: str) -> str:
    """A setting from the process environment, then the checkout's files; never a default."""
    for source in (os.environ, *_environment_files()):
        found = source.get(name)
        if found is not None and found.strip():
            return found.strip()
    raise RuntimeError(f"{name} is not set; it is documented in .env.example")


def free_port(host: str) -> int:
    try:
        unspecified = ipaddress.ip_address(host).is_unspecified
    except ValueError:
        unspecified = False
    if not host or unspecified:
        raise RuntimeError("the test stack binds a named interface, never all of them")
    family = socket.AF_INET6 if ":" in host else socket.AF_INET
    with socket.socket(family, socket.SOCK_STREAM) as probe:
        probe.bind((host, 0))
        return int(probe.getsockname()[1])


def address(host: str, port: int) -> str:
    shown = f"[{host}]" if ":" in host else host
    return f"http://{shown}:{port}"


class Process:
    """A child process whose output is drained into a log, ready once a line matches."""

    def __init__(self, args: list[str], cwd: Path, env: Mapping[str, str]) -> None:
        self.lines: list[str] = []
        self._ready = threading.Event()
        self._pattern: re.Pattern[str] | None = None
        self.match: re.Match[str] | None = None
        self.process = subprocess.Popen(
            args,
            cwd=cwd,
            env=dict(env),
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
        )
        threading.Thread(target=self._drain, daemon=True).start()

    def _drain(self) -> None:
        assert self.process.stdout is not None
        for line in self.process.stdout:
            self.lines.append(line.rstrip())
            if self._pattern is not None and self.match is None:
                self.match = self._pattern.search(line)
                if self.match is not None:
                    self._ready.set()
        self._ready.set()

    def wait_for(self, pattern: str, timeout_s: float = 120.0) -> re.Match[str]:
        self._pattern = re.compile(pattern)
        for line in list(self.lines):
            self.match = self.match or self._pattern.search(line)
        if self.match is None:
            self._ready.wait(timeout_s)
        if self.match is None:
            self.stop()
            raise RuntimeError("the process did not start:\n" + "\n".join(self.lines[-40:]))
        return self.match

    def stop(self) -> None:
        if self.process.poll() is None:
            self.process.send_signal(signal.SIGTERM)
            try:
                self.process.wait(timeout=30)
            except subprocess.TimeoutExpired:
                self.process.kill()
                self.process.wait(timeout=10)


def _wait_healthy(service: Process, url: str) -> None:
    deadline = time.monotonic() + 60
    while time.monotonic() < deadline:
        if service.process.poll() is not None:
            break
        try:
            if httpx2.get(f"{url}/health", timeout=2).status_code == 200:
                return
        except httpx2.TransportError:
            pass
        time.sleep(0.2)
    service.stop()
    raise RuntimeError("the AI service did not start:\n" + "\n".join(service.lines[-40:]))


def _chat_settings(relay_token: str) -> dict[str, str]:
    """Every visitor chat setting, which the AI service's address switches on.

    Given here, so the API starts the same with no environment files, as in CI, and whatever a
    worktree's files say. No test opens a conversation, so Turnstile is never asked.
    """
    return {
        "API_CHAT_ALLOWED_ORIGINS": SITE_ORIGIN,
        "API_CHAT_COOKIE_SECURE": "false",
        "API_CHAT_RELAY_TOKEN": relay_token,
        "API_CHAT_FINGERPRINT_KEY": secrets.token_urlsafe(32),
        "API_CHAT_RETENTION_DAYS": "",
        "API_CHAT_MODEL": versions().main_model,
        "API_CHAT_EFFORT": versions().main_effort,
        "API_CHAT_PRICING_VERSION": versions().pricing,
        "API_TURNSTILE_SECRET_KEY": secrets.token_urlsafe(24),
        "API_TURNSTILE_EXPECTED_HOSTNAME": urlsplit(SITE_ORIGIN).hostname or "",
        "API_TURNSTILE_VERIFY_URL": "",
    }


@dataclass(frozen=True)
class Stack:
    api_url: str
    service_url: str
    #: The AI service's own credentials; no MCP result may ever carry them.
    secrets: tuple[str, ...]


@pytest.fixture(scope="module")
def stack() -> Iterator[Stack]:
    scratch = ROOT / ".tmp" / f"mcp-public-parity-{secrets.token_hex(4)}"
    scratch.mkdir(parents=True)
    token, control_token = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
    relay_token = secrets.token_urlsafe(32)
    service_host = setting("AI_SERVICE_HOST")
    service_url = address(service_host, free_port(service_host))
    started: list[Process] = []
    try:
        api = Process(
            [
                "node",
                "--env-file-if-exists=../../.env.example",
                "--env-file-if-exists=../../.env",
                "--env-file-if-exists=../../.env.local",
                "--import",
                "tsx",
                "src/cli/e2e-server.ts",
                str(SEED_FOLDER),
            ],
            API_FOLDER,
            {
                **os.environ,
                "API_PORT": "0",
                "API_AI_SERVICE_URL": service_url,
                "API_AI_SERVICE_TOKEN": token,
                "API_AI_CONTROL_TOKEN": control_token,
                **_chat_settings(relay_token),
                "API_WEB_INVALIDATION_URL": "",
                "API_WEB_INVALIDATION_SECRET": "",
                "API_E2E_KEY_FILE": "",
                "API_E2E_KEYS_FILE": "",
                "API_E2E_STORAGE_ROOT": str(scratch / "storage"),
            },
        )
        started.append(api)
        api_url = api.wait_for(r"e2e API listening on (http://\S+)")[1]
        kept = {k: v for k, v in os.environ.items() if not k.startswith(_NOT_INHERITED)}
        service = Process(
            [sys.executable, "-m", "ai_service"],
            SERVICE_FOLDER,
            {
                **kept,
                "AI_SERVICE_HOST": service_host,
                "LLM_AGENT_PORT": service_url.rsplit(":", 1)[1],
                "AI_SERVICE_API_URL": api_url,
                "AI_SERVICE_TOKEN": token,
                "AI_SERVICE_CONTROL_TOKEN": control_token,
                "AI_SERVICE_MODEL": "fake",
            },
        )
        started.append(service)
        _wait_healthy(service, service_url)
        yield Stack(api_url, service_url, (token, control_token, relay_token))
    finally:
        for process in reversed(started):
            process.stop()
        shutil.rmtree(scratch, ignore_errors=True)


@pytest.fixture
async def public(stack: Stack) -> AsyncIterator[Server]:
    """This server over the stack's AI service, with room for every page of every tool."""
    async with serve(
        network=True, ai_service_url=stack.service_url, site_origin=SITE_ORIGIN, rate_limit=1000
    ) as running:
        yield running


async def mcp_records(server: Server, name: str, arguments: dict[str, str]) -> list[Any]:
    """Every record of one tool, page by page, as an MCP client receives them."""
    records: list[Any] = []
    async with server.client() as client:
        session = await initialize(client)
        page, page_count = 1, 1
        while page <= page_count:
            result = result_of(
                await call(client, session, name, {**arguments, "page": page}, id=page + 1)
            )
            assert result["isError"] is False, (name, result)
            content = result["structuredContent"]
            assert (content["capability"], content["page"]) == (name, page)
            page_count = content["pageCount"]
            records.extend(content["records"])
            page += 1
    return records


async def chat_records(stack: Stack, name: str, arguments: dict[str, str]) -> tuple[Any, Any]:
    """The same read through `read_tool` and through the chat agent's tool, over the real API.

    `list_technologies` is a read capability the chat agent has no tool for (the website's
    technology catalogue); its chat side is `read_tool` alone and the second value is None.
    """
    async with ApiContentReader(stack.api_url) as content:
        pages = [await read_tool(content, name, arguments, page=1)]
        while pages[-1].page < pages[-1].page_count:
            pages.append(await read_tool(content, name, arguments, page=pages[-1].page + 1))
        if name not in TOOLS:
            return _records(pages), None
        budget = PAGE_TOKENS if name in DETAIL_READS else 50000
        tools = Tools(
            content, tracer=Tracer(), deadline=Deadline(60), call_s=5.0, result_tokens=budget
        )
        try:
            model = json.loads(await tools.call(name, arguments))
        finally:
            await tools.close()
    return _records(pages), model.get("records", [model])


def _records(pages: list[Any]) -> list[dict[str, Any]]:
    """`read_tool` pages as the typed records an MCP result carries."""
    return [
        {
            "kind": record.kind,
            "id": record.record_id,
            "source": f"{record.kind}:{record.record_id}",
            "url": f"{SITE_ORIGIN}{record.href}",
            "title": record.title,
            "data": record.data,
        }
        for page in pages
        for record in page.records
    ]


@pytest.mark.parametrize("name", READ_CAPABILITIES)
async def test_a_tool_returns_the_records_of_the_chat_read_over_the_real_api(
    stack: Stack, public: Server, name: str
) -> None:
    arguments = ARGUMENTS.get(name, {})
    served = await mcp_records(public, name, arguments)
    expected, chat = await chat_records(stack, name, arguments)
    assert served, name
    assert served == expected
    if chat is not None:
        assert [(r["kind"], r["data"]) for r in served] == [(r["kind"], r["data"]) for r in chat]
    text = json.dumps(served)
    for secret in stack.secrets:
        assert secret not in text


@pytest.mark.parametrize("name", sorted(ARGUMENTS))
async def test_a_missing_record_of_the_real_read_interface_is_not_found(
    public: Server, name: str
) -> None:
    (argument,) = ARGUMENTS[name]
    async with public.client() as client:
        session = await initialize(client)
        result = result_of(await call(client, session, name, {argument: "no-such-record"}))
    assert result["isError"] is True
    assert result["structuredContent"] == {"error": {"code": "not_found"}}


async def test_a_page_beyond_the_real_result_is_invalid_arguments(public: Server) -> None:
    async with public.client() as client:
        session = await initialize(client)
        result = result_of(await call(client, session, "get_profile", {"page": 2}))
    assert result["isError"] is True
    assert result["structuredContent"] == {"error": {"code": "invalid_arguments"}}
