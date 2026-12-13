"""The metadata-only OTLP/JSON trace of one execution, in the shape LangSmith ingests (#617).

`otlp_trace(record, ...)` is the one way a record leaves for an external trace store. It builds
the body by hand rather than through an OpenTelemetry or LangSmith SDK, so no instrumentation,
callback, exporter default or resource detector can add a value this module did not choose:

- one root span (`chat.answer` or `chat.compact`) carrying the trace's name, outcome, reason,
  language, versions, usage and cost, the export mode and, when the content is withheld for a
  reason, that reason (`degraded`);
- a nested span per stage, model attempt, tool call and guard decision. A stage (`stage.*`) or
  the compaction is a child of the root; every other span is a child of the first stage recorded
  after it that holds it in time (the tracer records a span when it finishes, and whole-ms
  rounding blurs the boundaries), else of the shortest stage that holds it, else of the root;
- on every model span the provider (`gen_ai.system`), the model (`gen_ai.request.model` and
  `ls_model_name`) and the tokens, from which LangSmith prices the run with its own price table;
  the root's `cost_usd` is the service's own figure, kept as plain metadata;
- names and statuses only from a fixed vocabulary (anything else becomes `<kind>.unnamed` or
  `unknown`), and span attributes only from `ATTRIBUTES`, filtered and rule-masked recursively
  through `filter_fields`;
- LangSmith's run tree spelled out: every span names its run (`langsmith.span.id`), the trace
  (`langsmith.trace.id`), its parent run and its dotted order. The root run's id is the W3C trace
  identifier written as a UUID, so the trace the API registered is the trace LangSmith deletes;
- no input, output, events, links, exception records, host, process or network attributes, and
  the resource is `service.name` only. The execution (operation) identifier is not exported: the
  API maps the trace identifier to its operation.

Visitor text, model text, summaries and tool data are not in a record, so even a masked payload
export is not implemented here: `export_mode` is always `metadata` (`AGENTS.md`, Trace
pseudonymization).
"""

from __future__ import annotations

import json
import re
import secrets
import uuid
from datetime import UTC, datetime
from typing import Any, Final

from llm_agent.observability.pseudonymization import Pseudonymizer, Scope, filter_fields
from llm_agent.observability.telemetry import ExecutionRecord
from llm_agent.schemas import Span

#: The span attributes an export may carry; everything else is dropped.
ATTRIBUTES: Final = frozenset(
    {
        "model",
        "effort",
        "attempt",
        "estimated_input_tokens",
        "input_cap",
        "input_tokens",
        "output_tokens",
        "verdict",
        "category",
        "action",
        "outcome",
        "unpublished",
        "declined",
        "uncertain",
        "history_exchanges",
        "history_summary",
        "folded_exchanges",
        "kept_exchanges",
        "invalid_check",
        # The Output Guard's closed finding codes and its one revise round (#579).
        "finding",
        "revised",
        "revise_finding",
        "revise_result",
        # Main's one recovery of a skipped read (#452).
        "read_recovery",
    }
)

_TRACE_ID = re.compile(r"[0-9a-f]{32}")
_NAME = re.compile(r"(?:stage|model|tool|guard)\.[a-z_]{1,40}|compaction")
_KIND = re.compile(r"(stage|model|tool|guard)\.")
_WORD = re.compile(r"[a-z_]{1,40}")
_WARNING: Final = frozenset({"transient_error", "invalid", "rejected"})
_TROUBLED: Final = frozenset({"unavailable", "failed", "limit_reached", "cancelled"})
_GUARDS: Final = frozenset({"stage.security", "stage.output"})
_DOTTED_STAMP: Final = "%Y%m%dT%H%M%S%fZ"
_NS_PER_MS: Final = 1_000_000
_SPAN_ERROR: Final = 2
#: The one model provider; LangSmith prices an llm run by provider, model name and tokens.
_PROVIDER: Final = "anthropic"

#: An OTLP attribute value: text, a whole number or a flag.
type Value = str | int | bool


def otlp_trace(
    record: ExecutionRecord,
    *,
    trace_id: str,
    ended_at_ns: int,
    service: str,
    environment: str,
    degraded: str | None = None,
) -> dict[str, Any]:
    """The OTLP/JSON `ExportTraceServiceRequest` of `record`, ending at `ended_at_ns`.

    Raises `ValueError` for a trace identifier that is not 32 lowercase hex digits or is all zero.
    """
    if not _TRACE_ID.fullmatch(trace_id) or trace_id == "0" * 32:
        raise ValueError("the trace id must be 32 lowercase hex digits and not all zero")
    scope = Scope()
    pseudonymizer = Pseudonymizer()
    total_ms = max((span.start_ms + span.duration_ms for span in record.spans), default=0)
    origin = ended_at_ns - total_ms * _NS_PER_MS
    trace = str(uuid.UUID(hex=trace_id))
    root = _Run(span_id=_span_id(), run_id=trace, dotted=_dotted(origin, trace))
    name = f"chat.{record.operation}"
    containers = [index for index, span in enumerate(record.spans) if _container(span)]
    starts = [origin + span.start_ms * _NS_PER_MS for span in record.spans]
    parents: list[int | None] = [
        None if index in containers else _holder(index, record.spans, containers)
        for index in range(len(record.spans))
    ]
    runs: dict[int, _Run] = {}

    def run(index: int) -> _Run:
        if index not in runs:
            holder = parents[index]
            parent = root if holder is None else run(holder)
            run_id = _run_id(starts[index])
            dotted = f"{parent.dotted}.{_dotted(starts[index], run_id)}"
            runs[index] = _Run(span_id=_span_id(), run_id=run_id, dotted=dotted, parent=parent)
        return runs[index]

    spans = [
        _otlp_span(
            trace_id,
            trace,
            root,
            name,
            origin,
            ended_at_ns,
            _root_attributes(record, name, environment, degraded),
            level=_root_level(record),
        )
    ]
    for index, span in enumerate(record.spans):
        start = starts[index]
        end = min(start + span.duration_ms * _NS_PER_MS, ended_at_ns)
        status = span.status if _WORD.fullmatch(span.status) else "unknown"
        filtered = filter_fields(span.attributes, ATTRIBUTES, pseudonymizer, (), scope)
        spans.append(
            _otlp_span(
                trace_id,
                trace,
                run(index),
                _name(span.name),
                start,
                end,
                _span_attributes(_name(span.name), status, filtered),
                failure=None if status == "ok" else status,
            )
        )
    return {
        "resourceSpans": [
            {
                "resource": {"attributes": _attributes({"service.name": service})},
                "scopeSpans": [
                    {
                        "scope": {"name": "llm_agent", "version": record.versions.package},
                        "spans": spans,
                    }
                ],
            }
        ]
    }


class _Run:
    """One span as a LangSmith run: its OTLP span id, run UUID, dotted order and parent run."""

    __slots__ = ("dotted", "parent", "run_id", "span_id")

    def __init__(
        self, *, span_id: str, run_id: str, dotted: str, parent: _Run | None = None
    ) -> None:
        self.span_id = span_id
        self.run_id = run_id
        self.dotted = dotted
        self.parent = parent


def _span_id() -> str:
    while (value := secrets.token_hex(8)) == "0" * 16:
        pass
    return value


def _run_id(start_ns: int) -> str:
    """A random UUIDv7 stamped with the run's start, so run ids sort by time as LangSmith's do."""
    value = (start_ns // _NS_PER_MS & (1 << 48) - 1) << 80
    value |= 0x7 << 76 | secrets.randbits(12) << 64
    value |= 0b10 << 62 | secrets.randbits(62)
    return str(uuid.UUID(int=value))


def _dotted(start_ns: int, run_id: str) -> str:
    """One segment of a LangSmith dotted order: the run's start in microseconds, then its id."""
    seconds, nanos = divmod(start_ns, 1_000_000_000)
    stamp = datetime.fromtimestamp(seconds, UTC).replace(microsecond=nanos // 1000)
    return f"{stamp.strftime(_DOTTED_STAMP)}{run_id}"


def _name(name: str) -> str:
    if _NAME.fullmatch(name):
        return name
    kind = _KIND.match(name)
    return f"{kind.group(1)}.unnamed" if kind else "span.unnamed"


def _container(span: Span) -> bool:
    name = _name(span.name)
    return name.startswith("stage.") or name == "compaction"


def _holder(index: int, spans: list[Span], containers: list[int]) -> int | None:
    """The index of the container that holds `spans[index]`, or `None`.

    The tracer records a span when it finishes, so a stage follows its own spans: the first
    container recorded after the span whose time holds it wins, with 2 ms for the separate
    rounding of start and duration on both sides. Otherwise, for records not in that order, the
    shortest container whose time holds it (1 ms rounding allowed).
    """
    span = spans[index]
    for position in containers:
        if position > index and _holds(spans[position], span, 2):
            return position
    best: int | None = None
    for position in containers:
        if _holds(spans[position], span, 1) and (
            best is None or spans[position].duration_ms < spans[best].duration_ms
        ):
            best = position
    return best


def _holds(container: Span, span: Span, slack_ms: int) -> bool:
    end = container.start_ms + container.duration_ms + slack_ms
    return container.start_ms <= span.start_ms and span.start_ms + span.duration_ms <= end


def _kind(name: str) -> str:
    if name.startswith("model."):
        return "llm"
    if name.startswith("tool."):
        return "tool"
    return "chain"


def _tag(name: str) -> str | None:
    if name.startswith("guard.") or name in _GUARDS:
        return "guardrail"
    if name == "stage.main":
        return "agent"
    return None


def _level(status: str) -> str:
    return "DEFAULT" if status == "ok" else "WARNING" if status in _WARNING else "ERROR"


def _span_attributes(name: str, status: str, filtered: dict[str, Any]) -> dict[str, Value]:
    values: dict[str, Value] = {
        "langsmith.span.kind": _kind(name),
        "langsmith.metadata.level": _level(status),
    }
    tag = _tag(name)
    if tag is not None:
        values["langsmith.span.tags"] = tag
    for key, value in filtered.items():
        if value is not None:
            values[f"langsmith.metadata.{key}"] = _text(value)
    if name.startswith("model."):
        values["gen_ai.operation.name"] = "chat"
        values["gen_ai.system"] = _PROVIDER
        model = filtered.get("model")
        if isinstance(model, str):
            values["gen_ai.request.model"] = model
            values["langsmith.metadata.ls_model_name"] = model
        given, produced = (
            _count(filtered.get("input_tokens")),
            _count(filtered.get("output_tokens")),
        )
        if given is not None and produced is not None:
            values["gen_ai.usage.input_tokens"] = given
            values["gen_ai.usage.output_tokens"] = produced
            values["gen_ai.usage.total_tokens"] = given + produced
    return values


def _count(value: object) -> int | None:
    return value if isinstance(value, int) and not isinstance(value, bool) else None


def _root_attributes(
    record: ExecutionRecord, name: str, environment: str, degraded: str | None
) -> dict[str, Value]:
    metadata: dict[str, Any] = {
        "operation": record.operation,
        "outcome": record.outcome,
        "reason": record.reason,
        "language": record.language,
        "export_mode": "metadata",
        "usage": json.dumps(record.usage.model_dump(mode="json"), sort_keys=True),
        **record.versions.model_dump(mode="json"),
        "environment": environment,
        "version": record.versions.package,
        "cost_usd": record.usage.cost_usd,
    }
    if degraded is not None:
        metadata["degraded"] = degraded if _WORD.fullmatch(degraded) else "unknown"
    values: dict[str, Value] = {
        "langsmith.trace.name": name,
        "langsmith.span.kind": "chain",
    }
    for key, value in metadata.items():
        if value is not None:
            values[f"langsmith.metadata.{key}"] = _text(value)
    return values


def _root_level(record: ExecutionRecord) -> str:
    return "WARNING" if record.outcome in _TROUBLED else "DEFAULT"


def _text(value: object) -> str:
    if isinstance(value, str):
        return value
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, int | float):
        return str(value)
    return json.dumps(value, sort_keys=True)


def _attributes(values: dict[str, Value]) -> list[dict[str, Any]]:
    """OTLP/JSON key-values: a flag as `boolValue`, a whole number as a decimal `intValue`."""
    return [{"key": key, "value": _value(value)} for key, value in values.items()]


def _value(value: Value) -> dict[str, Any]:
    if isinstance(value, bool):
        return {"boolValue": value}
    if isinstance(value, int):
        return {"intValue": str(value)}
    return {"stringValue": value}


def _otlp_span(
    trace_id: str,
    trace: str,
    run: _Run,
    name: str,
    start: int,
    end: int,
    values: dict[str, Value],
    *,
    failure: str | None = None,
    level: str | None = None,
) -> dict[str, Any]:
    tree: dict[str, Value] = {
        "langsmith.trace.id": trace,
        "langsmith.span.id": run.run_id,
        "langsmith.span.dotted_order": run.dotted,
    }
    if run.parent is None:
        tree["langsmith.is_root"] = True
    else:
        tree["langsmith.span.parent_id"] = run.parent.run_id
    values = {**values, **tree}
    if level is not None:
        values["langsmith.metadata.level"] = level
    span: dict[str, Any] = {
        "traceId": trace_id,
        "spanId": run.span_id,
        "name": name,
        "kind": 1,
        "startTimeUnixNano": str(start),
        "endTimeUnixNano": str(max(end, start)),
        "attributes": _attributes(values),
        "status": {} if failure is None else {"code": _SPAN_ERROR, "message": failure},
    }
    if run.parent is not None:
        span["parentSpanId"] = run.parent.span_id
    return span
