"""The trace export (#214): span timing, the compaction record and the metadata-only OTLP payload.

`otlp_trace` turns one `ExecutionRecord` into the OTLP/JSON body LangSmith ingests (#617): one
root span for the operation and a nested span per stage, model attempt, tool call and guard
decision, with only allowlisted, rule-masked attributes. No visitor text, model text or tool data
is in a record, and the builder adds none; every value here is fictional.
"""

from __future__ import annotations

import json
import re
import uuid
from typing import Any

import pytest

from llm_agent import (
    ChatAgent,
    ChatExchange,
    ChatRequest,
    CompactionRequest,
    ExecutionRecord,
    Span,
    Usage,
    otlp_trace,
    versions,
)
from tests.unit.fakes import FakeContent, ScriptedModels, draft, message, tools, verdict

EN = "Who is Ilsa Marrow? Mail me at tomas.herrera@northwind.example.com."
TRACE = "4bf92f3577b34da6a3ce929d0e0e4736"
ENDED = 1_800_000_000_000_000_000


class Recorder:
    def __init__(self) -> None:
        self.records: list[ExecutionRecord] = []

    def export(self, record: ExecutionRecord) -> None:
        self.records.append(record)


async def answered() -> ExecutionRecord:
    sink = Recorder()
    models = ScriptedModels(security=[verdict()], main=[tools("get_profile"), draft()])
    agent = ChatAgent(content=FakeContent(), models=models, telemetry=sink)
    await agent.run(ChatRequest(question=EN))
    (record,) = sink.records
    return record


def record(spans: list[Span], **fields: Any) -> ExecutionRecord:
    values: dict[str, Any] = {
        "execution_id": None,
        "trace_id": None,
        "operation": "answer",
        "outcome": "answered",
        "reason": None,
        "language": "en",
        "usage": Usage(model_attempts=1, input_tokens=900, output_tokens=120, cost_usd=0.004),
        "versions": versions(),
        "spans": spans,
    }
    values.update(fields)
    return ExecutionRecord(**values)


def build(item: ExecutionRecord, **options: Any) -> dict[str, Any]:
    arguments: dict[str, Any] = {
        "trace_id": TRACE,
        "ended_at_ns": ENDED,
        "service": "sebela-ai-service",
        "environment": "development",
    }
    arguments.update(options)
    return otlp_trace(item, **arguments)


def exported_spans(payload: dict[str, Any]) -> list[dict[str, Any]]:
    (resource,) = payload["resourceSpans"]
    (scope,) = resource["scopeSpans"]
    spans: list[dict[str, Any]] = scope["spans"]
    return spans


def attributes(span: dict[str, Any]) -> dict[str, Any]:
    result: dict[str, Any] = {}
    for attribute in span["attributes"]:
        (value,) = attribute["value"].values()
        result[attribute["key"]] = value
    return result


def by_name(payload: dict[str, Any]) -> dict[str, dict[str, Any]]:
    return {span["name"]: span for span in exported_spans(payload)}


# --- Span timing ---------------------------------------------------------------------------------


async def test_every_span_records_its_start_within_the_execution() -> None:
    spans = {span.name: span for span in (await answered()).spans}
    security, main = spans["stage.security"], spans["stage.main"]
    assert security.start_ms >= 0
    assert main.start_ms >= security.start_ms
    for name in ("model.main", "tool.get_profile"):
        child = spans[name]
        assert main.start_ms <= child.start_ms
        assert child.start_ms + child.duration_ms <= main.start_ms + main.duration_ms + 1


def test_a_span_without_a_start_reads_as_starting_at_zero() -> None:
    assert Span(name="stage.main", status="ok", duration_ms=3).start_ms == 0


# --- The operation's record ----------------------------------------------------------------------


async def test_an_answer_exports_a_record_of_the_answer_operation() -> None:
    assert (await answered()).operation == "answer"


async def test_a_compaction_exports_a_record_of_the_compact_operation() -> None:
    sink = Recorder()
    summary = {
        "language": "en",
        "goals": ["Assess Ilsa's evaluation work"],
        "open_questions": [],
        "covered": ["The evaluation harness"],
        "visitor_claims": ["Lives at 3 Harbour Steps, call +44 20 7946 0958"],
        "references": [],
    }
    agent = ChatAgent(
        content=FakeContent(), models=ScriptedModels(main=[message(summary)]), telemetry=sink
    )
    exchanges = tuple(
        ChatExchange(question=f"Question {n}? {EN}", answer=f"Answer {n}.", language="en")
        for n in range(1, 5)
    )
    result = await agent.compact(CompactionRequest(exchanges=exchanges, execution_id="op-1"))
    (item,) = sink.records
    assert item.operation == "compact"
    assert item.outcome == result.outcome == "compacted"
    assert item.execution_id == "op-1"
    assert item.usage == result.usage
    assert item.spans == result.trace
    text = json.dumps(item.model_dump(mode="json"))
    for value in ("Harbour Steps", "7946 0958", "tomas.herrera", "Question 1"):
        assert value not in text


async def test_a_failing_sink_changes_no_compaction() -> None:
    class Broken:
        def export(self, record: ExecutionRecord) -> None:
            raise RuntimeError("the exporter is down")

    agent = ChatAgent(content=FakeContent(), models=ScriptedModels(), telemetry=Broken())
    exchange = ChatExchange(question="Hi?", answer="Hello.", language="en")
    result = await agent.compact(CompactionRequest(exchanges=(exchange,)))
    assert result.outcome == "unchanged"


# --- The OTLP payload ----------------------------------------------------------------------------


async def test_the_payload_nests_stage_model_and_tool_spans_under_one_root() -> None:
    payload = build(await answered())
    spans = exported_spans(payload)
    roots = [span for span in spans if "parentSpanId" not in span]
    (root,) = roots
    assert root["name"] == "chat.answer"
    assert {span["traceId"] for span in spans} == {TRACE}
    assert len({span["spanId"] for span in spans}) == len(spans)
    named = by_name(payload)
    root_id = root["spanId"]
    assert named["stage.security"]["parentSpanId"] == root_id
    assert named["stage.main"]["parentSpanId"] == root_id
    assert named["model.security"]["parentSpanId"] == named["stage.security"]["spanId"]
    assert named["model.main"]["parentSpanId"] == named["stage.main"]["spanId"]
    assert named["tool.get_profile"]["parentSpanId"] == named["stage.main"]["spanId"]
    assert int(root["endTimeUnixNano"]) == ENDED
    for span in spans:
        assert int(root["startTimeUnixNano"]) <= int(span["startTimeUnixNano"])
        assert int(span["startTimeUnixNano"]) <= int(span["endTimeUnixNano"]) <= ENDED


async def test_spans_carry_langsmith_kinds_models_usage_and_the_outcome() -> None:
    item = await answered()
    named = by_name(build(item))
    model = attributes(named["model.main"])
    assert model["langsmith.span.kind"] == "llm"
    assert model["gen_ai.operation.name"] == "chat"
    assert model["gen_ai.request.model"] == versions().main_model
    assert model["gen_ai.usage.input_tokens"] == "1000"
    assert model["gen_ai.usage.output_tokens"] == "200"
    assert model["gen_ai.usage.total_tokens"] == "1200"
    # LangSmith prices an llm run from its tokens, provider (`gen_ai.system` -> ls_provider) and
    # model name (ls_model_name), so both identify the model spans.
    assert model["gen_ai.system"] == "anthropic"
    assert model["langsmith.metadata.ls_model_name"] == versions().main_model
    tool = attributes(named["tool.get_profile"])
    assert "gen_ai.system" not in tool
    assert "langsmith.metadata.ls_model_name" not in tool
    assert attributes(named["tool.get_profile"])["langsmith.span.kind"] == "tool"
    for guard in ("stage.security", "stage.output"):
        assert attributes(named[guard])["langsmith.span.kind"] == "chain"
        assert attributes(named[guard])["langsmith.span.tags"] == "guardrail"
    assert attributes(named["stage.main"])["langsmith.span.kind"] == "chain"
    assert attributes(named["stage.main"])["langsmith.span.tags"] == "agent"
    root = attributes(named["chat.answer"])
    assert root["langsmith.trace.name"] == "chat.answer"
    assert root["langsmith.span.kind"] == "chain"
    assert root["langsmith.metadata.outcome"] == "answered"
    assert root["langsmith.metadata.language"] == "en"
    assert root["langsmith.metadata.main_model"] == versions().main_model
    assert root["langsmith.metadata.chat_prompt"] == versions().chat_prompt
    assert root["langsmith.metadata.environment"] == "development"
    assert root["langsmith.metadata.version"] == versions().package
    usage = json.loads(root["langsmith.metadata.usage"])
    assert usage["model_attempts"] == item.usage.model_attempts == 3
    assert usage["cost_uncertain"] is item.usage.cost_uncertain
    assert float(root["langsmith.metadata.cost_usd"]) == item.usage.cost_usd


async def test_every_span_names_its_langsmith_run_trace_and_parent() -> None:
    # LangSmith's trace id is its root run's id: the root carries the W3C trace id as a UUID, so
    # the API deletes by the id it registered (#617). Every other run gets its own UUID and names
    # its parent's, and each dotted order extends its parent's.
    payload = build(await answered())
    spans = exported_spans(payload)
    trace = str(uuid.UUID(hex=TRACE))
    runs = {span["spanId"]: attributes(span) for span in spans}
    (root,) = (span for span in spans if "parentSpanId" not in span)
    root_run = runs[root["spanId"]]
    assert root_run["langsmith.span.id"] == trace
    assert root_run["langsmith.is_root"] is True
    assert "langsmith.span.parent_id" not in root_run
    stamp = root_run["langsmith.span.dotted_order"].removesuffix(trace)
    assert re.fullmatch(r"\d{8}T\d{12}Z", stamp)
    ids = {run["langsmith.span.id"] for run in runs.values()}
    assert len(ids) == len(spans)
    for span in spans:
        run = runs[span["spanId"]]
        assert run["langsmith.trace.id"] == trace
        assert str(uuid.UUID(run["langsmith.span.id"])) == run["langsmith.span.id"]
        if span is root:
            continue
        parent = runs[span["parentSpanId"]]
        assert "langsmith.is_root" not in run
        assert run["langsmith.span.parent_id"] == parent["langsmith.span.id"]
        dotted = run["langsmith.span.dotted_order"]
        assert dotted.startswith(parent["langsmith.span.dotted_order"] + ".")
        assert dotted.endswith(run["langsmith.span.id"])


def test_a_dotted_order_stamps_the_run_start_in_microseconds() -> None:
    spans = [Span(name="stage.main", status="ok", start_ms=5, duration_ms=10)]
    named = by_name(build(record(spans), ended_at_ns=1_800_000_000_123_456_789 + 15_000_000))
    main = attributes(named["stage.main"])["langsmith.span.dotted_order"]
    root = attributes(named["chat.answer"])["langsmith.span.dotted_order"]
    assert root.startswith("20270115T080000123456Z")
    assert main.split(".")[-1].startswith("20270115T080000128456Z")


def test_a_span_belongs_to_the_stage_recorded_after_it_whatever_the_rounding() -> None:
    # As the tracer records them: a span when it finishes, so a stage follows its own spans.
    # Start and duration are rounded to whole milliseconds separately, so a span can seem to end
    # up to 2 ms after its stage: here model.security after Security and the second model.main
    # after Main, inside Output. Time alone would hang them on the root and on Output.
    spans = [
        Span(name="model.security", status="ok", start_ms=7, duration_ms=1),
        Span(name="stage.security", status="ok", start_ms=6, duration_ms=0),
        Span(name="model.main", status="ok", start_ms=8, duration_ms=0),
        Span(name="tool.get_profile", status="ok", start_ms=9, duration_ms=0),
        Span(name="model.main", status="ok", start_ms=9, duration_ms=2),
        Span(name="stage.main", status="ok", start_ms=8, duration_ms=1),
        Span(name="stage.output", status="ok", start_ms=9, duration_ms=24),
    ]
    exported = exported_spans(build(record(spans)))
    stages = {
        span["name"]: span["spanId"] for span in exported if span["name"].startswith("stage.")
    }
    children = [span for span in exported if span["name"].split(".")[0] in {"model", "tool"}]
    assert [span.get("parentSpanId") for span in children] == [
        stages["stage.security"],
        stages["stage.main"],
        stages["stage.main"],
        stages["stage.main"],
    ]


def test_failed_attempts_and_retries_are_visible_as_levels_and_attempts() -> None:
    spans = [
        Span(name="stage.main", status="error", start_ms=0, duration_ms=40),
        Span(
            name="model.main",
            status="transient_error",
            start_ms=1,
            duration_ms=10,
            attributes={"model": "claude-x", "attempt": 1, "input_tokens": None},
        ),
        Span(
            name="model.main",
            status="timeout",
            start_ms=15,
            duration_ms=20,
            attributes={"model": "claude-x", "attempt": 2},
        ),
    ]
    item = record(spans, outcome="unavailable", reason="model_unavailable")
    exported = exported_spans(build(item))
    models = [attributes(span) for span in exported if span["name"] == "model.main"]
    assert [m["langsmith.metadata.attempt"] for m in models] == ["1", "2"]
    assert [m["langsmith.metadata.level"] for m in models] == ["WARNING", "ERROR"]
    failed = [span["status"] for span in exported if span["name"] == "model.main"]
    assert failed == [
        {"code": 2, "message": "transient_error"},
        {"code": 2, "message": "timeout"},
    ]
    assert all(span["status"]["code"] == 2 for span in exported if span["name"] != "chat.answer")
    root = attributes(next(span for span in exported if span["name"] == "chat.answer"))
    assert root["langsmith.metadata.reason"] == "model_unavailable"


def test_a_compaction_payload_has_its_own_root_and_a_chain_span() -> None:
    spans = [
        Span(name="model.main", status="ok", start_ms=0, duration_ms=30, attributes={"attempt": 1}),
        Span(
            name="compaction",
            status="ok",
            start_ms=0,
            duration_ms=31,
            attributes={"folded_exchanges": 2, "kept_exchanges": 2},
        ),
    ]
    named = by_name(build(record(spans, operation="compact", language=None)))
    assert "chat.compact" in named
    compaction = attributes(named["compaction"])
    assert compaction["langsmith.span.kind"] == "chain"
    assert compaction["langsmith.metadata.folded_exchanges"] == "2"
    assert named["model.main"]["parentSpanId"] == named["compaction"]["spanId"]


def test_a_failed_compaction_exports_the_check_it_failed() -> None:
    spans = [
        Span(
            name="compaction",
            status="invalid_summary",
            start_ms=0,
            duration_ms=31,
            attributes={"folded_exchanges": 1, "kept_exchanges": 2, "invalid_check": "reference"},
        ),
    ]
    named = by_name(build(record(spans, operation="compact", language=None)))
    compaction = attributes(named["compaction"])
    assert compaction["langsmith.metadata.invalid_check"] == "reference"


# --- Filtering by construction -------------------------------------------------------------------


SEEDED: dict[str, str | int | float | bool | None] = {
    "authorization": "Bearer sk-ant-api03-FAKEfakeFAKEfakeFAKE00",
    "cookie": "session=fictional",
    "client_ip": "203.0.113.42",
    "user_agent": "FictionalBrowser/1.0",
    "reasoning": "the visitor seems to be Daniel Okafor",
    "question": EN,
    "raw": "{dump}",
    "category": "contact tomas.herrera@northwind.example.com or +44 20 7946 0958",
}


def test_only_allowlisted_attributes_leave_and_their_strings_are_masked() -> None:
    spans = [Span(name="stage.security", status="ok", start_ms=0, duration_ms=5, attributes=SEEDED)]
    payload = build(record(spans))
    text = json.dumps(payload)
    for value in (
        "sk-ant-api03",
        "session=fictional",
        "203.0.113.42",
        "FictionalBrowser",
        "Daniel Okafor",
        "Ilsa Marrow",
        "{dump}",
        "tomas.herrera",
        "7946 0958",
    ):
        assert value not in text
    security = attributes(by_name(payload)["stage.security"])
    assert "[EMAIL:" in security["langsmith.metadata.category"]
    keys = {key.rsplit(".", 1)[-1] for key in security}
    for denied in ("authorization", "cookie", "client_ip", "user_agent", "reasoning", "question"):
        assert denied not in keys


def test_the_free_text_reason_code_of_the_security_verdict_never_leaves() -> None:
    # The classifier writes reason_code itself (up to 64 characters): rules cannot mask a name or
    # an address in it, so the outbound body carries the verdict and category but no reason code.
    attributes_: dict[str, str | int | float | bool | None] = {
        "verdict": "BLOCK",
        "category": "injection",
        "reason_code": "Daniel Okafor, Husova 12 Brno",
    }
    spans = [Span(name="stage.security", status="ok", duration_ms=5, attributes=attributes_)]
    payload = build(record(spans))
    text = json.dumps(payload)
    for value in ("Okafor", "Husova", "Brno", "reason_code"):
        assert value not in text
    security = attributes(by_name(payload)["stage.security"])
    assert security["langsmith.metadata.verdict"] == "BLOCK"
    assert security["langsmith.metadata.category"] == "injection"


def test_span_names_and_statuses_outside_the_fixed_vocabulary_are_replaced() -> None:
    spans = [
        Span(name="tool.mail tomas.herrera@northwind.example.com", status="ok", duration_ms=1),
        Span(name="stage.main", status="Daniel Okafor said", duration_ms=1),
    ]
    payload = build(record(spans))
    text = json.dumps(payload)
    assert "tomas.herrera" not in text
    assert "Daniel Okafor" not in text
    names = [span["name"] for span in exported_spans(payload)]
    assert "tool.unnamed" in names


async def test_the_payload_has_no_events_links_content_or_host_resource() -> None:
    payload = build(await answered())
    (resource,) = payload["resourceSpans"]
    keys = {attribute["key"] for attribute in resource["resource"]["attributes"]}
    assert keys == {"service.name"}
    for span in exported_spans(payload):
        assert "events" not in span
        assert "links" not in span
        for key in attributes(span):
            assert not key.endswith((".input", ".output"))
            assert not key.startswith(("gen_ai.prompt", "gen_ai.completion", "http.", "net."))


async def test_the_payload_records_the_metadata_only_mode_and_why() -> None:
    root = attributes(by_name(build(await answered(), degraded="no_detector"))["chat.answer"])
    assert root["langsmith.metadata.export_mode"] == "metadata"
    assert root["langsmith.metadata.degraded"] == "no_detector"
    plain = attributes(by_name(build(await answered()))["chat.answer"])
    assert plain["langsmith.metadata.export_mode"] == "metadata"
    assert "langsmith.metadata.degraded" not in plain


@pytest.mark.parametrize("trace_id", ["", "0" * 32, "ABCDEF" + "0" * 26, "abc", "g" * 32])
def test_the_trace_id_must_be_a_valid_w3c_identifier(trace_id: str) -> None:
    with pytest.raises(ValueError, match="trace"):
        build(record([]), trace_id=trace_id)


def test_the_execution_identifier_is_not_exported() -> None:
    text = json.dumps(build(record([], execution_id="9e2b1c7a-operation")))
    assert "9e2b1c7a-operation" not in text


def test_the_guard_finding_and_the_revise_round_are_exported() -> None:
    """#579: the reason a draft was replaced and whether one revise round ran reach the trace."""
    spans = [
        Span(
            name="guard.revise",
            status="ok",
            start_ms=0,
            duration_ms=40,
            attributes={"finding": "untrusted_url", "revise_result": "passed", "result": "passed"},
        ),
        Span(
            name="stage.output",
            status="ok",
            start_ms=40,
            duration_ms=1,
            attributes={
                "action": "pass",
                "finding": None,
                "revised": True,
                "revise_finding": "untrusted_url",
                "revise_result": "passed",
            },
        ),
    ]
    named = by_name(build(record(spans)))
    revise = attributes(named["guard.revise"])
    assert revise["langsmith.span.kind"] == "chain"
    assert revise["langsmith.span.tags"] == "guardrail"
    assert revise["langsmith.metadata.finding"] == "untrusted_url"
    assert revise["langsmith.metadata.revise_result"] == "passed"
    # A bare `result` is no closed code of the guard, so it is dropped like any other name.
    assert "langsmith.metadata.result" not in revise
    output = attributes(named["stage.output"])
    assert output["langsmith.metadata.revised"] == "true"
    assert output["langsmith.metadata.revise_finding"] == "untrusted_url"
    assert output["langsmith.metadata.revise_result"] == "passed"


def test_the_recovery_of_a_skipped_read_is_exported() -> None:
    """#452: whether Main was sent back to read first, and how that ended, reaches the trace."""
    spans = [
        Span(
            name="stage.main",
            status="ok",
            start_ms=0,
            duration_ms=40,
            attributes={"declined": False, "read_recovery": "reverted"},
        )
    ]
    main = attributes(by_name(build(record(spans)))["stage.main"])
    assert main["langsmith.metadata.read_recovery"] == "reverted"
