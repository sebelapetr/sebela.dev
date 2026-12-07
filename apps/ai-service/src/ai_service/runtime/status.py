"""Live statuses of one answer: each step is posted to the API's status route as it is reached.

`observed` wraps the model factory the agent is built with. While an answer runs, `Generations`
binds the operation's `StatusReporter` (`StatusReporter.bound`) and every model attempt of that
answer is observed: before it, `checking` (a Security call), `thinking` (a Main decision) or
`retrying` (an attempt after a failed one, or a second Security call after an invalid verdict);
after a Main reply, one `reading` per tool call whose name is in the fixed registry
(`ChatStatusReportTool`; any other name is dropped), or `verifying` when the reply asks for no
tool (the Output Guard runs next). `Generations` adds `received` before the agent runs and `done`
after it, unless the answer was stopped. A compaction binds no reporter and so posts nothing:
the API refuses a compaction's grant on the status route and no visitor waits on a compaction.

A status body is built only from enumerations and the operation's own grant
(`ChatStatusReport`). The answer's language (`answer_language`, the agent's own decision on the
agent's own input) is named on the first status and again on each next one until one is
recorded, so the API learns it once per answer. No model text, thinking, tool argument or result,
classifier reason, prompt or guard detail can reach a status. The model input is passed through
unchanged.

Statuses are best-effort and never fail the answer: they are queued and posted in order by the
reporter's own task. Before the result is reported, `flush` waits for the queued ones for at most
one post's bound, so the website, which drops a status that arrives after the answer, sees the
whole journey; a slow or hanging status route delays the result by at most that bound.
A post that fails is dropped and the next is tried; a refusal (the API answers `recorded: false`
or a 4xx) ends the operation's statuses. Nothing is posted once the operation is cancelled (a
Stop, a shutdown), nothing beyond `MAX_STATUSES`, and after `close` the queue drains for at most
`_DRAIN_S`.
"""

from __future__ import annotations

import asyncio
import contextvars
import time
from collections.abc import Awaitable, Callable, Iterator, Sequence
from contextlib import contextmanager
from typing import Final

from langchain_core.messages import AIMessage, BaseMessage
from llm_agent import ChatExchange, ChatModel, ContextSummary, ModelCall, ModelFactory

# The agent's own language decision, the one source of it. Private import: a temporary exception,
# owner approval pending (packages/llm-agent/AGENTS.md, Public interface); follow-up: export it
# from `llm_agent`. Exporting it now would mark the llm-agent evals affected (a paid CI run); the
# model input is unchanged either way.
from llm_agent.guardrails.input import select_language
from sebela_api_client.models import (
    ChatStatusReport,
    ChatStatusReportCode,
    ChatStatusReportLanguage,
    ChatStatusReportTool,
)
from sebela_api_client.types import UNSET

#: Posts one status; True recorded, False refused (no more statuses), None not delivered.
Send = Callable[[ChatStatusReport], Awaitable[bool | None]]

#: The most statuses one answer posts (the API's and the website's own cap).
MAX_STATUSES: Final = 64
#: How long the queue may still drain after the answer ended.
_DRAIN_S: Final = 5.0

_TOOLS: Final = {tool.value: tool for tool in ChatStatusReportTool}
_current: contextvars.ContextVar[StatusReporter | None] = contextvars.ContextVar(
    "ai_service_status", default=None
)


class StatusReporter:
    """The ordered, best-effort statuses of one answer; create it inside the running loop."""

    def __init__(
        self,
        grant: str,
        send: Send,
        cancel: asyncio.Event,
        *,
        language: ChatStatusReportLanguage | None = None,
    ) -> None:
        self._grant = grant
        #: Named on each post until one is recorded, so the API learns it once per answer.
        self._language = language
        self._send = send
        self._cancel = cancel
        self._queue: asyncio.Queue[ChatStatusReport | None] = asyncio.Queue()
        self._emitted = 0
        self._closed_at: float | None = None
        self._security_calls = 0
        self._failed = False
        #: The task that posts the queued statuses; it ends after `close` or a refusal.
        self.sender: asyncio.Task[None] = asyncio.create_task(self._post_all())

    def emit(self, code: ChatStatusReportCode, tool: ChatStatusReportTool | None = None) -> None:
        """Queues one status; ignored once closed, cancelled or at the cap."""
        if self._closed_at is not None or self._cancel.is_set() or self._emitted >= MAX_STATUSES:
            return
        self._emitted += 1
        named = UNSET if tool is None else tool
        report = ChatStatusReport(grant=self._grant, code=code, tool=named)
        self._queue.put_nowait(report)

    def close(self) -> None:
        """Accepts no more statuses; the queued ones still drain for a bounded time."""
        if self._closed_at is None:
            self._closed_at = time.monotonic()
            self._queue.put_nowait(None)

    async def flush(self, timeout_s: float) -> None:
        """Closes, then waits up to `timeout_s` for the queued statuses to be posted.

        The sender is not cancelled when the bound passes: what is left keeps draining for the
        rest of `_DRAIN_S` in the background, and the website drops what arrives late.
        """
        self.close()
        await asyncio.wait({self.sender}, timeout=timeout_s)

    @contextmanager
    def bound(self) -> Iterator[None]:
        """Observes the model attempts made inside this block (and the tasks it starts)."""
        token = _current.set(self)
        try:
            yield
        finally:
            _current.reset(token)

    def model_attempt(self, stage: str) -> None:
        retry = self._failed or (stage == "security" and self._security_calls > 0)
        self._failed = False
        if stage == "security":
            self._security_calls += 1
        if retry:
            self.emit(ChatStatusReportCode.RETRYING)
        elif stage == "security":
            self.emit(ChatStatusReportCode.CHECKING)
        else:
            self.emit(ChatStatusReportCode.THINKING)

    def model_replied(self, stage: str, reply: BaseMessage) -> None:
        if stage != "main":
            return
        calls = reply.tool_calls if isinstance(reply, AIMessage) else []
        if not calls:
            self.emit(ChatStatusReportCode.VERIFYING)
            return
        for call in calls:
            tool = _TOOLS.get(call.get("name") or "")
            if tool is not None:
                self.emit(ChatStatusReportCode.READING, tool)

    def model_failed(self) -> None:
        self._failed = True

    async def _post_all(self) -> None:
        while True:
            if self._closed_at is None:
                report = await self._queue.get()
            else:
                remaining = self._closed_at + _DRAIN_S - time.monotonic()
                if remaining <= 0:
                    return
                try:
                    async with asyncio.timeout(remaining):
                        report = await self._queue.get()
                except TimeoutError:
                    return
            if report is None or self._cancel.is_set():
                return
            if self._language is not None:
                report = ChatStatusReport(
                    grant=report.grant, code=report.code, tool=report.tool, language=self._language
                )
            try:
                recorded = await self._send(report)
            except Exception:
                recorded = None
            if recorded is False:
                return
            if recorded:
                self._language = None


def answer_language(
    question: str, history: Sequence[ChatExchange], summary: ContextSummary | None
) -> ChatStatusReportLanguage:
    """The language the agent selects for an answer to exactly this question, history and summary.

    It calls the agent's own `select_language` on the agent's own input, so it never disagrees
    with the language the answer is written in; nothing of the input leaves in a status.
    """
    selected = select_language(question, history, summary.language if summary else None)
    return ChatStatusReportLanguage(selected)


class _Observed:
    def __init__(self, model: ChatModel, stage: str) -> None:
        self._model = model
        self._stage = stage

    async def ainvoke(self, input: Sequence[BaseMessage]) -> BaseMessage:
        reporter = _current.get()
        if reporter is None:
            return await self._model.ainvoke(input)
        reporter.model_attempt(self._stage)
        try:
            reply = await self._model.ainvoke(input)
        except BaseException:
            # A failure, a timeout or a cancellation: the next attempt is a retry.
            reporter.model_failed()
            raise
        reporter.model_replied(self._stage, reply)
        return reply


def observed(models: ModelFactory) -> ModelFactory:
    """`models` whose attempts post the statuses of the answer bound at the call, if any."""

    def build(call: ModelCall) -> ChatModel:
        return _Observed(models(call), call.stage)

    return build
