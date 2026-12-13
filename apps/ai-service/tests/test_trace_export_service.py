"""The trace export through the whole service (#214): dispatch, claim, answer, register, export.

The fictional API and trace store capture every outbound request, so these tests prove what
leaves the service, and that a failing or refusing trace path never changes an answer.
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any

import pytest
from langsmith.run_helpers import tracing_context
from langsmith.utils import tracing_is_enabled

from ai_service.models.fake import FakeModels
from tests.fakes import (
    CONTROL_TOKEN,
    LANGSMITH_ENV,
    LANGSMITH_KEY,
    PERSON,
    TOKEN,
    FakeApi,
    FakeLangSmith,
    bearer,
    running,
    settings,
)

GENERATIONS = "/internal/v1/generations"
COMPACTIONS = "/internal/v1/compactions"

#: A fictional visitor question full of values that must never reach a trace store.
QUESTION = (
    "I'm Daniel Okafor from 12 Elm Row, Port Wren; mail daniel.okafor@northwind.example.com, "
    "call +44 20 7946 0958, my key is sk-ant-api03-Zx9fakefakefakefakefakeFAKE00 and my IP "
    "203.0.113.42. What does Ilsa Marrow build?"
)


def _spans(body: dict[str, Any]) -> list[dict[str, Any]]:
    return list(body["resourceSpans"][0]["scopeSpans"][0]["spans"])


def _root(body: dict[str, Any]) -> dict[str, str]:
    (root,) = [span for span in _spans(body) if "parentSpanId" not in span]
    return {item["key"]: item["value"].get("stringValue") for item in root["attributes"]}


async def _answered(
    api: FakeApi, store: FakeLangSmith | None, body: dict[str, Any], **env: str
) -> dict[str, Any]:
    create: dict[str, Any] = {}
    if store is not None:
        create["telemetry_transport"] = store.transport()
    async with running(api, FakeModels(), settings(**env), **create) as (_, client):
        response = await client.post(GENERATIONS, json=body, headers=bearer())
        assert response.status_code == 202, response.text
        await api.wait_reported()
        exporting = store is not None and bool(env) and api.telemetry_export == "allowed"
        if exporting and store is not None and not store.failures:
            await store.wait()
    return api.stored[body["operationId"]]


async def test_an_answer_is_registered_and_exported_without_any_visitor_or_secret_value() -> None:
    api, store = FakeApi(), FakeLangSmith()
    body = {**api.issue(), "question": QUESTION}
    stored = await _answered(api, store, body, **LANGSMITH_ENV)
    ((operation, registration),) = api.registrations
    assert operation == body["operationId"]
    assert registration["grant"] == body["grant"]
    (request,) = store.requests
    payload = request.content.decode()
    # The API key authenticates in its own header, as LangSmith requires, and nowhere else.
    assert request.headers["x-api-key"] == LANGSMITH_KEY
    headers = json.dumps(
        {name: value for name, value in request.headers.items() if name != "x-api-key"}
    )
    forbidden = [
        QUESTION,
        "Daniel Okafor",
        "12 Elm Row",
        "daniel.okafor",
        "7946 0958",
        "sk-ant-api03",
        "203.0.113.42",
        body["grant"],
        body["operationId"],
        TOKEN,
        CONTROL_TOKEN,
        LANGSMITH_KEY,
        PERSON["email"],
        stored["text"],
    ]
    for value in forbidden:
        assert value not in payload, value
        assert value not in headers, value
    exported = json.loads(payload)
    assert {span["traceId"] for span in _spans(exported)} == {registration["traceId"]}
    root = _root(exported)
    assert root["langsmith.trace.name"] == "chat.answer"
    assert root["langsmith.metadata.outcome"] == stored["outcome"]
    assert root["langsmith.metadata.export_mode"] == "metadata"


async def test_a_compaction_is_exported_as_its_own_trace() -> None:
    api, store = FakeApi(), FakeLangSmith()
    body = api.issue_compaction()
    async with running(
        api, FakeModels(), settings(**LANGSMITH_ENV), telemetry_transport=store.transport()
    ) as (_, client):
        response = await client.post(COMPACTIONS, json=body, headers=bearer())
        assert response.status_code == 202, response.text
        await api.wait_reported()
        await store.wait()
    assert _root(store.bodies[0])["langsmith.trace.name"] == "chat.compact"
    for exchange in body["exchanges"]:
        assert exchange["question"] not in store.requests[0].content.decode()


async def test_a_failing_trace_store_never_changes_the_answer() -> None:
    plain_api = FakeApi()
    plain = await _answered(plain_api, None, plain_api.issue())
    api, store = FakeApi(), FakeLangSmith(failures=[503, 503, 503])
    failing = await _answered(api, store, api.issue(), **LANGSMITH_ENV)
    for key in ("outcome", "reason", "language", "text", "usage"):
        assert failing[key] == plain[key]


async def test_a_refused_registration_exports_nothing_and_the_answer_stands() -> None:
    api, store = FakeApi(telemetry_export="refused"), FakeLangSmith()
    stored = await _answered(api, store, api.issue(), **LANGSMITH_ENV)
    assert stored["outcome"] == "answered"
    assert len(api.registrations) == 1
    assert store.requests == []


async def test_without_langsmith_settings_nothing_is_registered_or_exported() -> None:
    api, store = FakeApi(), FakeLangSmith()
    stored = await _answered(api, store, api.issue())
    assert stored["outcome"] == "answered"
    assert api.registrations == []
    assert store.requests == []


async def test_a_refused_claim_registers_no_trace() -> None:
    api, store = FakeApi(), FakeLangSmith()
    body = {**api.issue(), "grant": "grant-not-issued"}
    async with running(
        api, FakeModels(), settings(**LANGSMITH_ENV), telemetry_transport=store.transport()
    ) as (_, client):
        response = await client.post(GENERATIONS, json=body, headers=bearer())
        assert response.status_code == 202
    assert api.registrations == []
    assert store.requests == []


async def test_a_configured_but_unaccepted_detector_keeps_the_export_metadata_only(
    tmp_path: Path,
) -> None:
    # A pinned folder whose runtime has no accepted adapter is refused at start, and the service
    # still answers and exports metadata only, saying why.
    weights = b"fictional weights"
    (tmp_path / "model.onnx").write_bytes(weights)
    manifest = {
        "model": "example/ner",
        "revision": "0123456789abcdef",
        "license": "apache-2.0",
        "runtime": "onnx-token-classification",
        "threshold": 0.5,
        "files": {"model.onnx": hashlib.sha256(weights).hexdigest()},
    }
    (tmp_path / "detector.json").write_text(json.dumps(manifest), encoding="utf-8")
    api, store = FakeApi(), FakeLangSmith()
    body = {**api.issue(), "question": QUESTION}
    stored = await _answered(
        api, store, body, **LANGSMITH_ENV, AI_SERVICE_TRACE_DETECTOR_DIR=str(tmp_path)
    )
    assert stored["outcome"] == "answered"
    (request,) = store.requests
    root = _root(json.loads(request.content))
    assert root["langsmith.metadata.export_mode"] == "metadata"
    assert root["langsmith.metadata.degraded"] == "detector_unavailable"
    assert "Daniel Okafor" not in request.content.decode()


async def test_langsmith_sdk_tracing_is_off_in_the_running_service() -> None:
    # Threat 15: only the hand-built, metadata-only export may reach LangSmith.
    async with running(FakeApi(), FakeModels(), settings(**LANGSMITH_ENV)):
        assert tracing_is_enabled() is False


async def test_the_service_refuses_to_start_while_langsmith_sdk_tracing_is_on() -> None:
    # The settings guard reads the environment; this catches tracing switched on any other way.
    with tracing_context(enabled=True), pytest.raises(RuntimeError, match="LangSmith SDK tracing"):
        async with running(FakeApi(), FakeModels(), settings(**LANGSMITH_ENV)):
            pass
