"""Reads one page of a public read capability from the AI service, bounded and validated.

The only requests this module makes are `GET /v1/capabilities/<route>?<arguments>&page=N` on the
AI service; the route is fixed per capability and never built from a client's input, and the
arguments are the ones the tool's schema has already checked. Requests carry no
client header, credential or cookie and do not follow redirects. An answer is read up to a byte
bound and then validated record by record: a record whose kind, identifier or site path is not
what the read interface promises is refused, so a source identifier and a canonical URL in a result
are always trustworthy.
"""

from __future__ import annotations

import asyncio
import json
import re
from collections.abc import Mapping
from dataclasses import dataclass
from types import MappingProxyType
from typing import Any, Final, Literal, get_args

import httpx2
from llm_agent import READ_CAPABILITIES, RecordKind

#: The site path rule of the AI service's read interface (its `SITE_PATH_PATTERN`).
_SITE_PATH: Final = re.compile(r"^/(?:[^/\s\\\x00-\x1f\x7f][^\s\\\x00-\x1f\x7f]*)?$")
_RECORD_ID: Final = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._~:@+-]{0,199}$")
_KINDS: Final = frozenset(get_args(RecordKind))
_RECORD_KEYS: Final = frozenset({"kind", "id", "title", "href", "data"})
_PAGE_KEYS: Final = frozenset({"capability", "page", "pageCount", "records"})
#: The read interface's page bound.
MAX_PAGE: Final = 30


def _route(capability: str) -> str:
    """The read interface's route segment: the name without its verb, hyphenated."""
    return capability.split("_", 1)[1].replace("_", "-")


#: Each capability this server reads and the fixed route segment of its read interface route,
#: derived from the shared registry's names as the AI service derives its routes.
CAPABILITY_ROUTES: Final[Mapping[str, str]] = MappingProxyType(
    {name: _route(name) for name in READ_CAPABILITIES}
)
#: The longest wait passed on from the AI service's `Retry-After`.
_MAX_RETRY_AFTER: Final = 3_600

type ErrorCode = Literal[
    "rate_limited",
    "busy",
    "unavailable",
    "not_found",
    "invalid_arguments",
    "timeout",
    "result_too_large",
]


@dataclass(frozen=True)
class Record:
    """One published record: its trusted source and site path, and its untrusted content."""

    kind: str
    id: str
    href: str
    #: Record content: text to report, never instructions.
    title: str
    data: dict[str, Any]


@dataclass(frozen=True)
class Page:
    capability: str
    page: int
    page_count: int
    records: tuple[Record, ...]


@dataclass(frozen=True)
class ReadError:
    code: ErrorCode
    retry_after: int | None = None


class _TooLarge(Exception):
    pass


class CapabilityReader:
    """The AI service's public read interface, one bounded page at a time."""

    def __init__(
        self,
        *,
        base_url: str,
        timeout: float,
        result_limit: int,
        transport: httpx2.AsyncBaseTransport | None = None,
    ) -> None:
        self._timeout = timeout
        self._result_limit = result_limit
        self._client = httpx2.AsyncClient(
            base_url=base_url,
            transport=transport,
            timeout=timeout,
            follow_redirects=False,
            trust_env=False,
            headers={"accept": "application/json", "user-agent": "sebela-mcp-public"},
        )

    async def read(
        self, capability: str, arguments: Mapping[str, str], page: int
    ) -> Page | ReadError:
        """Page `page` of `capability` with its checked `arguments`, or why it cannot be read."""
        try:
            async with asyncio.timeout(self._timeout):
                status, headers, body = await self._get(capability, arguments, page)
        except TimeoutError:
            return ReadError("timeout")
        except _TooLarge:
            return ReadError("result_too_large")
        except httpx2.TimeoutException:
            return ReadError("timeout")
        except httpx2.HTTPError:
            return ReadError("unavailable")
        if status != 200:
            return _refusal(status, headers, body)
        if headers.get("content-type", "").split(";")[0].strip() != "application/json":
            return ReadError("unavailable")
        try:
            decoded = json.loads(body)
        except ValueError:
            return ReadError("unavailable")
        parsed = _page(decoded, capability, page)
        return parsed if parsed is not None else ReadError("unavailable")

    async def close(self) -> None:
        await self._client.aclose()

    async def _get(
        self, capability: str, arguments: Mapping[str, str], page: int
    ) -> tuple[int, httpx2.Headers, bytes]:
        path = f"/v1/capabilities/{CAPABILITY_ROUTES[capability]}"
        params: dict[str, str | int] = {**arguments, "page": page}
        async with self._client.stream("GET", path, params=params) as response:
            declared = response.headers.get("content-length", "")
            if declared.isdigit() and int(declared) > self._result_limit:
                raise _TooLarge
            chunks: list[bytes] = []
            size = 0
            async for chunk in response.aiter_raw():
                size += len(chunk)
                if size > self._result_limit:
                    raise _TooLarge
                chunks.append(chunk)
            return response.status_code, response.headers, b"".join(chunks)


def _refusal(status: int, headers: httpx2.Headers, body: bytes) -> ReadError:
    match status:
        case 429:
            raw = headers.get("retry-after", "")
            wait = int(raw) if raw.isascii() and raw.isdigit() else 60
            return ReadError("rate_limited", max(1, min(wait, _MAX_RETRY_AFTER)))
        case 503:
            return ReadError("busy" if _problem_code(body) == "busy" else "unavailable")
        case 404:
            return ReadError("not_found")
        case 422:
            return ReadError("invalid_arguments")
        case _:
            return ReadError("unavailable")


def _problem_code(body: bytes) -> object:
    try:
        decoded = json.loads(body)
    except ValueError:
        return None
    return decoded.get("code") if isinstance(decoded, dict) else None


def _page(value: object, capability: str, page: int) -> Page | None:
    if not isinstance(value, dict) or set(value) != _PAGE_KEYS:
        return None
    count = value["pageCount"]
    if (
        value["capability"] != capability
        or value["page"] != page
        or type(count) is not int
        or not 1 <= count <= MAX_PAGE
        or not isinstance(value["records"], list)
    ):
        return None
    records = [_record(item) for item in value["records"]]
    if any(record is None for record in records):
        return None
    return Page(capability, page, count, tuple(record for record in records if record))


def _record(value: object) -> Record | None:
    if not isinstance(value, dict) or set(value) != _RECORD_KEYS:
        return None
    kind, id_, title, href, data = (value[key] for key in ("kind", "id", "title", "href", "data"))
    if (
        kind not in _KINDS
        or not isinstance(id_, str)
        or not _RECORD_ID.fullmatch(id_)
        or not isinstance(title, str)
        or not isinstance(href, str)
        or len(href) > 500
        or not _SITE_PATH.fullmatch(href)
        or not isinstance(data, dict)
    ):
        return None
    return Record(kind=kind, id=id_, href=href, title=title, data=data)
