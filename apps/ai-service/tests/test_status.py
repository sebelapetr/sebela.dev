"""Live statuses: each step of an answer is posted to the API's status route as it is reached.

An answer posts `received`, `checking` (Security), `thinking` (each Main decision), one `reading`
per read tool call with the tool's name, `verifying` (Output Guard) and `done`; a retried model
attempt posts `retrying`. A status carries only the grant, an enumerated code, a registry tool
name and, once per answer, the answer language the agent selected: never model text, tool
arguments or results. Statuses are best-effort: a failing or hanging
status route never fails the answer and delays its result by at most one post's bound (the
result waits for the queued statuses, so the visitor sees every step), a refusal ends the
operation's statuses, a Stop ends them at once, and a compaction posts none.
"""

from __future__ import annotations

import asyncio
import json
from collections.abc import Sequence
from typing import Any

import anthropic
import httpx2
from langchain_core.messages import AIMessage, BaseMessage, ToolMessage
from llm_agent import ChatModel, ModelCall
from sebela_api_client.models import (
    ChatStatusReport,
    ChatStatusReportCode,
    ChatStatusReportLanguage,
    ChatStatusReportTool,
)

from ai_service.models.fake import FakeModels
from ai_service.runtime.status import StatusReporter
from tests.fakes import FakeApi, bearer, exchange_bodies, running
from tests.test_cancel import ROUTE, cancel_path, wait_for

COMPACTIONS = "/internal/v1/compactions"

#: The full journey of the fictional model's answer.
JOURNEY = [
    "received",
    "checking",
    "thinking",
    "reading:get_profile",
    "thinking",
    "verifying",
    "done",
]

#: Text that must never leave the service in a status: in model replies and in tool arguments.
MARKER = "zz-marker-never-in-a-status"

_USAGE = {"input_tokens": 1000, "output_tokens": 200, "total_tokens": 1200}


def _reply(content: object, stop_reason: str, **fields: object) -> AIMessage:
    text = content if isinstance(content, str) else json.dumps(content)
    return AIMessage(
        content=text,
        usage_metadata=_USAGE,
        response_metadata={"stop_reason": stop_reason},
        **fields,
    )


def _provider_failure() -> anthropic.InternalServerError:
    request = httpx2.Request("POST", "https://api.anthropic.test/v1/messages")
    return anthropic.InternalServerError(
        "fictional provider failure", response=httpx2.Response(503, request=request), body=None
    )


class _Scripted:
    """The fictional model with a scripted Main stage; Security is the fictional `answer`."""

    def __init__(self, owner: ScriptedModels, call: ModelCall) -> None:
        self._owner = owner
        self._call = call
        self._inner = owner.fake(call)

    async def ainvoke(self, input: Sequence[BaseMessage]) -> BaseMessage:
        if self._call.stage != "main":
            return await self._inner.ainvoke(input)
        self._owner.main_calls += 1
        if self._owner.fail_first_main and self._owner.main_calls == 1:
            raise _provider_failure()
        if not self._owner.leaky:
            return await self._inner.ainvoke(input)
        if any(isinstance(message, ToolMessage) for message in input):
            draft = {
                "outcome": "answered",
                "language": "en",
                "text": f"Ilsa Marrow builds assistants. {MARKER}",
                "source_refs": ["src-1"],
                "show_contact": False,
                "unpublished": False,
            }
            return _reply(draft, "end_turn")
        calls = [
            {"name": "get_profile", "args": {"note": MARKER}, "id": "call-1", "type": "tool_call"},
            {"name": f"{MARKER}_tool", "args": {}, "id": "call-2", "type": "tool_call"},
        ]
        return _reply(f"Thinking about {MARKER}", "tool_use", tool_calls=calls)


class ScriptedModels:
    def __init__(self, *, fail_first_main: bool = False, leaky: bool = False) -> None:
        self.fake = FakeModels()
        self.fail_first_main = fail_first_main
        self.leaky = leaky
        self.main_calls = 0

    def __call__(self, call: ModelCall) -> ChatModel:
        return _Scripted(self, call)


async def _answer(api: FakeApi, models: Any, **request: Any) -> str:
    """Runs one answer to its stored result and its `done`; returns its operation ID.

    `request` overrides fields of the generation request (the question, the history).
    """
    async with running(api, models) as (_, client):
        body = {**api.issue(), **request}
        assert (await client.post(ROUTE, json=body, headers=bearer())).status_code == 202
        await api.wait_reported()
        operation = str(body["operationId"])
        await wait_for(lambda: "done" in api.codes(operation))
    return operation


async def test_an_answer_posts_each_step_in_order() -> None:
    api = FakeApi()
    operation = await _answer(api, FakeModels("answer"))
    assert api.codes(operation) == JOURNEY
    assert api.stored[operation]["outcome"] == "answered"
    grant = api.grants[operation]
    assert all(body["grant"] == grant for _, body in api.statuses)


async def test_a_retried_model_attempt_posts_retrying() -> None:
    api = FakeApi()
    operation = await _answer(api, ScriptedModels(fail_first_main=True))
    assert api.codes(operation) == [
        "received",
        "checking",
        "thinking",
        "retrying",
        "reading:get_profile",
        "thinking",
        "verifying",
        "done",
    ]
    assert api.stored[operation]["outcome"] == "answered"


async def test_a_failing_model_posts_its_retry_and_done() -> None:
    api = FakeApi()
    operation = await _answer(api, FakeModels("fail"))
    assert api.codes(operation) == ["received", "checking", "retrying", "done"]
    assert api.stored[operation]["outcome"] == "unavailable"


async def test_a_refused_question_posts_no_main_step() -> None:
    api = FakeApi()
    operation = await _answer(api, FakeModels("refuse"))
    assert api.codes(operation) == ["received", "checking", "done"]


async def test_the_first_statuses_arrive_while_security_still_runs() -> None:
    api = FakeApi()
    gate = asyncio.Event()
    models = FakeModels("slow", gate=gate)
    async with running(api, models) as (_, client):
        body = api.issue()
        operation = str(body["operationId"])
        assert (await client.post(ROUTE, json=body, headers=bearer())).status_code == 202
        # Within the one second the website promises the visitor.
        await wait_for(lambda: api.codes(operation) == ["received", "checking"], timeout_s=1.0)
        gate.set()
        await api.wait_reported()
        await wait_for(lambda: "done" in api.codes(operation))
    assert api.codes(operation) == JOURNEY


async def test_a_stop_ends_the_statuses_at_once() -> None:
    api = FakeApi()
    models = FakeModels("slow")
    async with running(api, models) as (_, client):
        body = api.issue()
        operation = str(body["operationId"])
        assert (await client.post(ROUTE, json=body, headers=bearer())).status_code == 202
        await wait_for(lambda: api.codes(operation) == ["received", "checking"])
        stopped = await client.post(cancel_path(operation), headers=bearer())
        assert stopped.status_code == 202
        await api.wait_reported()
        await asyncio.sleep(0.2)
    assert api.stored[operation]["reason"] == "stopped"
    assert api.codes(operation) == ["received", "checking"]


async def test_a_compaction_posts_no_status() -> None:
    api = FakeApi()
    models = FakeModels("answer")
    async with running(api, models) as (_, client):
        body = api.issue_compaction(6)
        response = await client.post(COMPACTIONS, json=body, headers=bearer())
        assert response.status_code == 202
        await api.wait_reported()
        await asyncio.sleep(0.2)
    assert api.stored[body["operationId"]]["outcome"] == "compacted"
    assert models.calls == ["main"]
    assert api.statuses == []


async def test_a_failing_status_route_never_fails_the_answer() -> None:
    api = FakeApi(status_failures=[500] * 20)
    async with running(api, FakeModels("answer")) as (_, client):
        body = api.issue()
        assert (await client.post(ROUTE, json=body, headers=bearer())).status_code == 202
        await api.wait_reported(timeout_s=3.0)
    assert api.stored[body["operationId"]]["outcome"] == "answered"
    assert len(api.statuses) >= 2


async def test_a_hanging_status_route_delays_the_answer_at_most_its_bound() -> None:
    api = FakeApi(status_delay_s=30.0)
    async with running(api, FakeModels("answer")) as (_, client):
        body = api.issue()
        assert (await client.post(ROUTE, json=body, headers=bearer())).status_code == 202
        # The result waits for the queued statuses for at most one post's 2 s bound.
        await api.wait_reported(timeout_s=3.5)
    assert api.stored[body["operationId"]]["outcome"] == "answered"


async def test_every_status_is_recorded_before_the_result() -> None:
    """A slow status route still shows the whole journey: the result waits for the queue."""
    api = FakeApi(status_delay_s=0.05)
    operation = await _answer(api, FakeModels("answer"))
    assert [code for posted, code in api.recorded if posted == operation] == JOURNEY
    assert api.stored[operation]["outcome"] == "answered"


def _languages(api: FakeApi, operation: str) -> list[tuple[str, str]]:
    """(code, language) of each posted status of `operation` that names a language."""
    return [
        (body["code"], body["language"])
        for posted, body in api.statuses
        if posted == operation and "language" in body
    ]


async def test_an_english_answer_names_its_language_once_on_its_first_status() -> None:
    api = FakeApi()
    operation = await _answer(api, FakeModels("answer"))
    assert _languages(api, operation) == [("received", "en")]
    assert api.stored[operation]["language"] == "en"


async def test_a_czech_answer_names_its_language_once_on_its_first_status() -> None:
    question = "Kdo je Ilsa Marrow a co umí?"
    api = FakeApi()
    operation = await _answer(api, FakeModels("answer"), question=question)
    assert _languages(api, operation) == [("received", "cs")]
    # The fictional model drafts in English whatever it is told; a fixed reply is written in the
    # language the agent selected, so a failed answer shows the status names that same language.
    api = FakeApi()
    failed = await _answer(api, FakeModels("fail"), question=question)
    assert _languages(api, failed) == [("received", "cs")]
    assert api.stored[failed]["language"] == "cs"


async def test_the_named_language_is_the_agents_own_decision() -> None:
    """A short follow-up inherits the earlier exchange's language, as the agent decides it."""
    history = [{**exchange, "language": "cs"} for exchange in exchange_bodies(1)]
    api = FakeApi()
    operation = await _answer(api, FakeModels("fail"), question="Brindle Labs?", history=history)
    assert _languages(api, operation) == [("received", "cs")]
    assert api.stored[operation]["language"] == "cs"


async def test_a_failed_or_stopped_answer_still_names_its_language_once() -> None:
    api = FakeApi()
    failed = await _answer(api, FakeModels("fail"))
    assert _languages(api, failed) == [("received", "en")]

    api = FakeApi()
    async with running(api, FakeModels("slow")) as (_, client):
        body = api.issue()
        stopped = str(body["operationId"])
        assert (await client.post(ROUTE, json=body, headers=bearer())).status_code == 202
        await wait_for(lambda: api.codes(stopped) == ["received", "checking"])
        assert (await client.post(cancel_path(stopped), headers=bearer())).status_code == 202
        await api.wait_reported()
    assert _languages(api, stopped) == [("received", "en")]


async def test_a_reporter_names_its_language_until_a_status_is_recorded() -> None:
    sent: list[ChatStatusReport] = []
    answers: list[bool | None] = [None, True]

    async def send(report: ChatStatusReport) -> bool | None:
        sent.append(report)
        return answers.pop(0) if answers else True

    reporter = StatusReporter("g", send, asyncio.Event(), language=ChatStatusReportLanguage.CS)
    for code in (ChatStatusReportCode.RECEIVED, ChatStatusReportCode.CHECKING):
        reporter.emit(code)
    reporter.emit(ChatStatusReportCode.THINKING)
    await asyncio.wait_for(reporter.flush(1.0), 1.0)
    # The first post was not delivered, so the next names the language; none after it does.
    assert [report.to_dict() for report in sent] == [
        {"grant": "g", "code": "received", "language": "cs"},
        {"grant": "g", "code": "checking", "language": "cs"},
        {"grant": "g", "code": "thinking"},
    ]


async def test_a_refused_status_ends_the_operations_statuses() -> None:
    api = FakeApi(status_failures=[403])
    operation_body: dict[str, Any] = {}
    async with running(api, FakeModels("answer")) as (_, client):
        operation_body = api.issue()
        response = await client.post(ROUTE, json=operation_body, headers=bearer())
        assert response.status_code == 202
        await api.wait_reported()
        await asyncio.sleep(0.2)
    assert api.codes(str(operation_body["operationId"])) == ["received"]


async def test_no_model_text_tool_argument_or_result_reaches_a_status() -> None:
    api = FakeApi()
    models = ScriptedModels(leaky=True)
    async with running(api, models) as (_, client):
        body = api.issue()
        assert (await client.post(ROUTE, json=body, headers=bearer())).status_code == 202
        await api.wait_reported()
        operation = str(body["operationId"])
        await wait_for(lambda: "done" in api.codes(operation))
    # The decision, the draft, and the one revise round of the replaced draft (#579): the
    # leaky draft cites a source no valid read produced, so it is redrafted once.
    assert models.main_calls == 3
    codes = {code.value for code in ChatStatusReportCode}
    tools = {tool.value for tool in ChatStatusReportTool}
    for _, status in api.statuses:
        assert set(status) <= {"grant", "code", "tool", "language"}
        assert status.get("language", "en") in {"en", "cs"}
        assert status["code"] in codes
        assert status.get("tool", "get_profile") in tools
        assert MARKER not in json.dumps(status)
    # The tool outside the registry is dropped, the registry's one is named.
    assert api.codes(operation).count("reading:get_profile") == 1
    assert len([code for code in api.codes(operation) if code.startswith("reading")]) == 1


async def test_a_reporter_stops_at_a_refusal_and_after_its_cap() -> None:
    sent: list[ChatStatusReport] = []
    answers: list[bool | None] = [True, None, False]

    async def send(report: ChatStatusReport) -> bool | None:
        sent.append(report)
        return answers.pop(0) if answers else True

    refused = StatusReporter("g", send, asyncio.Event())
    for _ in range(5):
        refused.emit(ChatStatusReportCode.THINKING)
    refused.close()
    await asyncio.wait_for(refused.sender, 1.0)
    # A failed post is dropped and the next is tried; a refusal ends the statuses.
    assert len(sent) == 3

    sent.clear()
    capped = StatusReporter("g", send, asyncio.Event())
    for _ in range(100):
        capped.emit(ChatStatusReportCode.THINKING)
    capped.close()
    await asyncio.wait_for(capped.sender, 1.0)
    assert len(sent) == 64


async def test_a_reporter_sends_nothing_once_its_operation_is_cancelled() -> None:
    sent: list[ChatStatusReport] = []
    release = asyncio.Event()

    async def send(report: ChatStatusReport) -> bool | None:
        sent.append(report)
        await release.wait()
        return True

    cancel = asyncio.Event()
    reporter = StatusReporter("g", send, cancel)
    reporter.emit(ChatStatusReportCode.RECEIVED)
    reporter.emit(ChatStatusReportCode.CHECKING)
    await wait_for(lambda: len(sent) == 1)
    cancel.set()
    reporter.emit(ChatStatusReportCode.THINKING)
    release.set()
    reporter.close()
    await asyncio.wait_for(reporter.sender, 1.0)
    assert [report.code for report in sent] == [ChatStatusReportCode.RECEIVED]
    assert sent[0].to_dict() == {"grant": "g", "code": "received"}


async def test_a_flush_posts_the_queued_statuses_within_its_bound() -> None:
    sent: list[ChatStatusReport] = []

    async def send(report: ChatStatusReport) -> bool | None:
        sent.append(report)
        await asyncio.sleep(0.01)
        return True

    reporter = StatusReporter("g", send, asyncio.Event())
    for _ in range(3):
        reporter.emit(ChatStatusReportCode.THINKING)
    await asyncio.wait_for(reporter.flush(1.0), 1.0)
    assert len(sent) == 3
    assert reporter.sender.done()

    release = asyncio.Event()

    async def hang(report: ChatStatusReport) -> bool | None:
        await release.wait()
        return True

    hanging = StatusReporter("g", hang, asyncio.Event())
    hanging.emit(ChatStatusReportCode.THINKING)
    loop = asyncio.get_running_loop()
    started = loop.time()
    await asyncio.wait_for(hanging.flush(0.2), 1.0)
    assert loop.time() - started < 0.5
    release.set()
    await asyncio.wait_for(hanging.sender, 1.0)
