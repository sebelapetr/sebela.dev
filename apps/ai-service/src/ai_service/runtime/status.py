"""Live statuses of one answer (stub: the implementation follows its failing tests)."""

from __future__ import annotations

import asyncio
from collections.abc import Awaitable, Callable

from llm_agent import ModelFactory
from sebela_api_client.models import ChatStatusReport, ChatStatusReportCode, ChatStatusReportTool

Send = Callable[[ChatStatusReport], Awaitable[bool | None]]


class StatusReporter:
    def __init__(self, grant: str, send: Send, cancel: asyncio.Event) -> None:
        self.sender: asyncio.Task[None] = asyncio.create_task(asyncio.sleep(0))

    def emit(self, code: ChatStatusReportCode, tool: ChatStatusReportTool | None = None) -> None:
        return None

    def close(self) -> None:
        return None


def observed(models: ModelFactory) -> ModelFactory:
    return models
