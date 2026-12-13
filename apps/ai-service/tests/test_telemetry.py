"""The trace exporter (#214): register first, export only on `allowed`, bounded, never blocking.

Every outbound request is captured whole by the fictional trace store, so these tests check the
payload that would leave, not a masking helper. All keys, hosts and values are fictional.
"""

from __future__ import annotations

import asyncio
import contextlib
import hashlib
import importlib.util
import json
import sys
import threading
import time
import uuid
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import pytest
from llm_agent import ExecutionRecord, Finding, Span, Usage, otlp_trace, versions

from ai_service.config import LangSmith
from ai_service.runtime import telemetry
from ai_service.runtime.telemetry import EXPORT_WINDOW_S, TraceExporter, trace_masking
from tests.fakes import LANGSMITH_KEY, LANGSMITH_PROJECT, LANGSMITH_URL, FakeLangSmith

OPERATION = "00000000-0000-4000-8000-0000000000a1"
GRANT = "grant-fictional-0000-1111"
TARGET = LangSmith.model_validate(
    {"api_url": LANGSMITH_URL, "api_key": LANGSMITH_KEY, "project": LANGSMITH_PROJECT}
)

#: Values no export may ever carry: the grant, the operation, keys, a cookie, an IP, an email.
FORBIDDEN = (
    GRANT,
    OPERATION,
    LANGSMITH_KEY,
    "session=fictional-cookie",
    "203.0.113.42",
    "daniel.okafor@northwind.example.com",
    "sk-ant-api03-Zx9fakefakefakefakefakeFAKE00",
)


def record(operation: str | None = OPERATION, **fields: Any) -> ExecutionRecord:
    values: dict[str, Any] = {
        "execution_id": operation,
        "trace_id": None,
        "operation": "answer",
        "outcome": "answered",
        "reason": None,
        "language": "en",
        "usage": Usage(model_attempts=1, input_tokens=900, output_tokens=120, cost_usd=0.004),
        "versions": versions(),
        "spans": [
            Span(name="stage.main", status="ok", start_ms=0, duration_ms=40),
            Span(
                name="model.main",
                status="ok",
                start_ms=2,
                duration_ms=30,
                attributes={
                    "model": "claude-haiku-5-5",
                    "input_tokens": 900,
                    "output_tokens": 120,
                    "cookie": "session=fictional-cookie",
                    "client_ip": "203.0.113.42",
                    "grant": GRANT,
                    "outcome": "mail daniel.okafor@northwind.example.com, "
                    "key sk-ant-api03-Zx9fakefakefakefakefakeFAKE00",
                },
            ),
        ],
    }
    values.update(fields)
    return ExecutionRecord(**values)


class Registrar:
    """The API's registration as the exporter sees it: scripted answers, every call recorded."""

    def __init__(self, allowed: bool = True, delay_s: float = 0.0) -> None:
        self.allowed = allowed
        self.delay_s = delay_s
        self.calls: list[tuple[str, str, str]] = []

    async def __call__(self, operation: str, grant: str, trace_id: str) -> bool:
        self.calls.append((operation, grant, trace_id))
        if self.delay_s:
            await asyncio.sleep(self.delay_s)
        return self.allowed


def exporter(store: FakeLangSmith, registrar: Registrar, **options: Any) -> TraceExporter:
    return TraceExporter(TARGET, register=registrar, transport=store.transport(), **options)


async def settle(item: TraceExporter, timeout_s: float = 5.0) -> None:
    await item.shutdown(timeout_s)


async def test_an_allowed_trace_is_registered_first_and_then_posted_to_langsmith() -> None:
    store, registrar = FakeLangSmith(), Registrar()
    item = exporter(store, registrar)
    item.start()
    item.bind(OPERATION, GRANT)
    item.export(record())
    await settle(item)
    ((operation, grant, trace_id),) = registrar.calls
    assert (operation, grant) == (OPERATION, GRANT)
    (request,) = store.requests
    assert request.method == "POST"
    assert str(request.url) == f"{LANGSMITH_URL}/otel/v1/traces"
    assert request.headers["x-api-key"] == LANGSMITH_KEY
    assert request.headers["langsmith-project"] == LANGSMITH_PROJECT
    assert "authorization" not in request.headers
    assert request.headers["content-type"] == "application/json"
    body = json.loads(request.content)
    spans = body["resourceSpans"][0]["scopeSpans"][0]["spans"]
    assert {span["traceId"] for span in spans} == {trace_id}
    # The API registered `trace_id`; LangSmith knows the trace by its root run's UUID, the same
    # 128 bits, so the API deletes it by what it registered (#617).
    root = next(span for span in spans if "parentSpanId" not in span)
    run = {item["key"]: item["value"] for item in root["attributes"]}
    assert run["langsmith.trace.id"] == {"stringValue": str(uuid.UUID(hex=trace_id))}
    assert uuid.UUID(hex=trace_id).version == 7
    assert item.counts["exported"] == 1


async def test_the_whole_outbound_request_carries_no_secret_grant_operation_or_pii() -> None:
    store, registrar = FakeLangSmith(), Registrar()
    item = exporter(store, registrar)
    item.start()
    item.bind(OPERATION, GRANT)
    item.export(record())
    await settle(item)
    (request,) = store.requests
    body = request.content.decode()
    # The API key authenticates in its own header, as LangSmith requires, and nowhere else.
    assert request.headers["x-api-key"] == LANGSMITH_KEY
    headers = json.dumps(
        {name: value for name, value in request.headers.items() if name != "x-api-key"}
    )
    for value in FORBIDDEN:
        assert value not in body
    for value in FORBIDDEN:
        assert value not in headers
    assert "langsmith.metadata.degraded" in body
    attributes = {
        attribute["key"]: attribute["value"].get("stringValue")
        for attribute in json.loads(body)["resourceSpans"][0]["scopeSpans"][0]["spans"][0][
            "attributes"
        ]
    }
    assert attributes["langsmith.metadata.export_mode"] == "metadata"
    assert attributes["langsmith.metadata.degraded"] == "no_detector"
    assert attributes["langsmith.metadata.environment"] == "development"


async def test_no_tracing_sdk_is_loaded_so_no_alternate_export_path_exists() -> None:
    store, registrar = FakeLangSmith(), Registrar()
    item = exporter(store, registrar)
    item.start()
    item.bind(OPERATION, GRANT)
    item.export(record())
    await settle(item)
    assert len(store.requests) == 1
    # The anthropic SDK and FastAPI bring the no-op `opentelemetry-api`; it cannot export
    # without an SDK, so no SDK or exporter package may be installed or loaded, and the global
    # tracer provider stays the API's no-op proxy. LangChain brings the `langsmith` client, whose
    # own tracing the configuration refuses (`test_config.py`); no LangSmith SDK exporter runs.
    for name in ("opentelemetry.sdk", "opentelemetry.exporter"):
        assert not any(module == name or module.startswith(f"{name}.") for module in sys.modules)
        with contextlib.suppress(ModuleNotFoundError):
            assert importlib.util.find_spec(name) is None, name
    from opentelemetry import trace

    assert type(trace.get_tracer_provider()).__name__ == "ProxyTracerProvider"


async def test_a_refused_registration_exports_nothing() -> None:
    store, registrar = FakeLangSmith(), Registrar(allowed=False)
    item = exporter(store, registrar)
    item.start()
    item.bind(OPERATION, GRANT)
    item.export(record())
    await settle(item)
    assert len(registrar.calls) == 1
    assert store.requests == []
    assert item.counts["refused"] == 1


async def test_a_record_without_a_bound_grant_is_dropped_unregistered() -> None:
    store, registrar = FakeLangSmith(), Registrar()
    item = exporter(store, registrar)
    item.start()
    item.export(record())
    item.export(record(operation=None))
    item.bind(OPERATION, GRANT)
    item.release(OPERATION)
    item.export(record())
    await settle(item)
    assert registrar.calls == []
    assert store.requests == []
    assert item.counts["unbound"] == 3


async def test_a_grant_is_used_for_one_record_only() -> None:
    store, registrar = FakeLangSmith(), Registrar()
    item = exporter(store, registrar)
    item.start()
    item.bind(OPERATION, GRANT)
    item.export(record())
    item.export(record())
    await settle(item)
    assert len(registrar.calls) == 1
    assert item.counts["unbound"] == 1


async def test_a_record_without_spans_is_not_exported() -> None:
    store, registrar = FakeLangSmith(), Registrar()
    item = exporter(store, registrar)
    item.start()
    item.bind(OPERATION, GRANT)
    item.export(record(spans=[]))
    await settle(item)
    assert registrar.calls == []
    assert item.counts["empty"] == 1


@pytest.mark.parametrize(
    ("failure", "count"),
    [(429, "rate_limited"), (503, "send_failed"), (0, "send_failed"), (401, "send_failed")],
)
async def test_a_failing_trace_store_drops_the_trace_and_the_next_one_still_goes(
    failure: int, count: str
) -> None:
    store, registrar = FakeLangSmith(failures=[failure]), Registrar()
    item = exporter(store, registrar)
    item.start()
    second = "00000000-0000-4000-8000-0000000000a2"
    item.bind(OPERATION, GRANT)
    item.bind(second, "grant-fictional-2")
    item.export(record())
    item.export(record(operation=second))
    await settle(item)
    # Never retried: a dropped trace is not sent again, the next one is.
    assert len(store.requests) == 2
    assert item.counts[count] == 1
    assert item.counts["exported"] == 1


async def test_export_never_blocks_and_a_full_queue_drops_and_counts() -> None:
    store, registrar = FakeLangSmith(), Registrar(delay_s=0.3)
    item = exporter(store, registrar, queue_size=2)
    item.start()
    operations = [f"00000000-0000-4000-8000-0000000001{index:02d}" for index in range(6)]
    for operation in operations:
        item.bind(operation, f"grant-{operation}")
    started = time.monotonic()
    for operation in operations:
        item.export(record(operation=operation))
    assert time.monotonic() - started < 0.05
    await settle(item)
    assert item.counts["queue_full"] >= 3
    assert item.counts["exported"] + item.counts["queue_full"] == 6


async def test_a_build_that_overruns_its_bound_is_dropped() -> None:
    store, registrar = FakeLangSmith(), Registrar()

    def slow(*args: Any, **kwargs: Any) -> dict[str, Any]:
        time.sleep(0.5)
        return {}

    item = exporter(store, registrar, build_timeout_s=0.05, build=slow)
    item.start()
    item.bind(OPERATION, GRANT)
    item.export(record())
    await settle(item)
    assert store.requests == []
    assert item.counts["build_failed"] == 1


async def test_a_build_that_raises_is_dropped_without_registration() -> None:
    store, registrar = FakeLangSmith(), Registrar()

    def broken(*args: Any, **kwargs: Any) -> dict[str, Any]:
        raise RuntimeError("fictional detector crash")

    item = exporter(store, registrar, build=broken)
    item.start()
    item.bind(OPERATION, GRANT)
    item.export(record())
    await settle(item)
    assert registrar.calls == []
    assert store.requests == []
    assert item.counts["build_failed"] == 1


async def test_masking_runs_off_the_event_loop_one_job_at_a_time() -> None:
    store, registrar = FakeLangSmith(), Registrar()
    threads: set[int] = set()
    running: list[int] = []
    overlap: list[bool] = []
    loop_thread = threading.get_ident()

    def build(*args: Any, **kwargs: Any) -> dict[str, Any]:
        threads.add(threading.get_ident())
        running.append(1)
        overlap.append(len(running) > 1)
        time.sleep(0.01)
        running.pop()
        return otlp_trace(*args, **kwargs)

    item = exporter(store, registrar, build=build)
    item.start()
    for index in range(3):
        operation = f"00000000-0000-4000-8000-0000000002{index:02d}"
        item.bind(operation, f"grant-{index}")
        item.export(record(operation=operation))
    await settle(item)
    assert loop_thread not in threads
    assert len(threads) == 1
    assert not any(overlap)
    assert item.counts["exported"] == 3


async def test_a_registration_older_than_the_export_window_is_not_posted() -> None:
    store = FakeLangSmith()
    now = [1000.0]
    registrar = Registrar()

    async def late(operation: str, grant: str, trace_id: str) -> bool:
        await registrar(operation, grant, trace_id)
        now[0] += EXPORT_WINDOW_S
        return True

    def clock() -> float:
        return now[0]

    item = TraceExporter(TARGET, register=late, transport=store.transport(), clock=clock)
    item.start()
    item.bind(OPERATION, GRANT)
    item.export(record())
    await settle(item)
    assert len(registrar.calls) == 1
    assert store.requests == []
    assert item.counts["expired"] == 1


async def test_a_post_that_overruns_its_send_bound_is_dropped_as_a_whole() -> None:
    # A store that accepts the connection and then stalls: the client's own timeouts bound each
    # read and write, not the whole request, so the exporter bounds the request itself.
    store, registrar = FakeLangSmith(delay_s=30.0), Registrar()
    item = exporter(store, registrar, send_timeout_s=0.1)
    item.start()
    item.bind(OPERATION, GRANT)
    item.export(record())
    started = time.monotonic()
    await settle(item, timeout_s=5.0)
    assert time.monotonic() - started < 2.0
    assert item.counts["send_failed"] == 1
    assert "exported" not in item.counts


async def test_shutdown_is_bounded_while_the_trace_store_hangs() -> None:
    store, registrar = FakeLangSmith(delay_s=30.0), Registrar()
    item = exporter(store, registrar)
    item.start()
    for index in range(3):
        operation = f"00000000-0000-4000-8000-0000000003{index:02d}"
        item.bind(operation, f"grant-{index}")
        item.export(record(operation=operation))
    await store.wait()
    started = time.monotonic()
    await item.shutdown(0.2)
    assert time.monotonic() - started < 1.0
    assert item.counts["shutdown"] >= 1
    item.export(record())
    assert item.counts["closed"] == 1


async def test_the_bound_grants_cannot_grow_without_limit() -> None:
    store, registrar = FakeLangSmith(), Registrar()
    item = exporter(store, registrar)
    for index in range(1000):
        item.bind(f"operation-{index}", f"grant-{index}")
    assert item.bound <= 64
    await settle(item)


def _detector_folder(tmp_path: Path, runtime: str = "onnx-token-classification") -> Path:
    weights = b"fictional weights"
    (tmp_path / "model.onnx").write_bytes(weights)
    manifest = {
        "model": "example/ner",
        "revision": "0123456789abcdef",
        "license": "apache-2.0",
        "runtime": runtime,
        "threshold": 0.5,
        "files": {"model.onnx": hashlib.sha256(weights).hexdigest()},
    }
    (tmp_path / "detector.json").write_text(json.dumps(manifest), encoding="utf-8")
    return tmp_path


@dataclass(frozen=True)
class _Detector:
    version: str = "example/ner@0123456789abcdef"

    def detect(self, text: str) -> Sequence[Finding]:
        return ()


def test_without_a_detector_folder_the_trace_says_no_detector() -> None:
    assert trace_masking(None) == "no_detector"


def test_a_folder_without_an_accepted_adapter_says_detector_unavailable(
    tmp_path: Path, caplog: pytest.LogCaptureFixture
) -> None:
    assert trace_masking(_detector_folder(tmp_path)) == "detector_unavailable"
    assert "no accepted adapter" in caplog.text


def test_only_an_accepted_detector_is_opened_never_a_candidate(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    calls: list[tuple[Path, dict[str, object]]] = []

    def opened(folder: Path, **options: object) -> _Detector:
        calls.append((folder, options))
        return _Detector()

    monkeypatch.setattr(telemetry, "open_detector", opened)
    # The record carries no visitor or model text, so even an accepted detector has nothing to
    # mask: the trace stays metadata only and says why.
    assert trace_masking(tmp_path) == "content_not_exported"
    assert calls == [(tmp_path, {})]


async def test_the_exporter_records_the_masking_state_it_was_given() -> None:
    store, registrar = FakeLangSmith(), Registrar()
    item = exporter(store, registrar, degraded="detector_unavailable")
    item.start()
    item.bind(OPERATION, GRANT)
    item.export(record())
    await settle(item)
    (request,) = store.requests
    body = json.loads(request.content)
    attributes = {
        attribute["key"]: attribute["value"].get("stringValue")
        for attribute in body["resourceSpans"][0]["scopeSpans"][0]["spans"][0]["attributes"]
    }
    assert attributes["langsmith.metadata.degraded"] == "detector_unavailable"
    assert attributes["langsmith.metadata.export_mode"] == "metadata"
