"""The public MCP server as an ASGI application."""

from __future__ import annotations

from collections.abc import Callable

import httpx2
from starlette.applications import Starlette

from mcp_public.config import Settings


def create_app(
    settings: Settings,
    *,
    upstream: httpx2.AsyncBaseTransport | None = None,
    clock: Callable[[], float] | None = None,
) -> Starlette:
    raise NotImplementedError
