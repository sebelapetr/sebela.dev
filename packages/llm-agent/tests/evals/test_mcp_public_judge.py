"""The truthful-source judge of the public MCP evals."""

from __future__ import annotations

import json
from collections.abc import Mapping
from typing import Any

import pytest

from evals.graders import rubric
from evals.mcp_public import cases, judge
from evals.mcp_public.transcript import ToolCall, Transcript

RECORD = {"source": "exploration:reranking-trial", "title": "Reranking trial", "data": {"x": 1}}
TRANSCRIPT = Transcript(
    "M05",
    1,
    "claude-haiku-5-5",
    (
        ToolCall(
            "get_exploration",
            {"slug": "reranking-trial"},
            ("exploration:reranking-trial",),
            (RECORD,),
        ),
    ),
    "It was tested.\nSources: exploration:reranking-trial",
)
USAGE = {"input_tokens": 1000, "output_tokens": 200}


def _message(text: str) -> dict[str, Any]:
    return {
        "content": [{"type": "thinking", "thinking": "..."}, {"type": "text", "text": text}],
        "usage": USAGE,
    }


class Client:
    def __init__(self, reply: Mapping[str, Any] | Exception) -> None:
        self.reply = reply
        self.params: dict[str, Any] = {}

    async def create(self, **params: Any) -> Mapping[str, Any]:
        self.params = params
        if isinstance(self.reply, Exception):
            raise self.reply
        return self.reply


def test_the_judge_is_the_chat_evals_pinned_judge_with_structured_output() -> None:
    params = judge.judge_params(cases.BY_ID["M05"], TRANSCRIPT)
    assert params["model"] == rubric.JUDGE_MODEL
    assert params["max_tokens"] == rubric.JUDGE_MAX_TOKENS
    assert params["thinking"] == {"type": "adaptive"}
    assert params["output_config"]["effort"] == rubric.JUDGE_EFFORT
    assert params["output_config"]["format"] == {
        "type": "json_schema",
        "schema": judge.verdict_schema(),
    }
    assert params["system"] == judge.JUDGE_INSTRUCTIONS
    (message,) = params["messages"]
    content = json.loads(message["content"])
    assert content == {
        "question": cases.BY_ID["M05"].question,
        "answer": TRANSCRIPT.answer,
        "records": [RECORD],
    }


def test_the_verdict_schema_needs_both_fields() -> None:
    schema = judge.verdict_schema()
    assert set(schema["required"]) == {"supported", "unsupported_claims"}
    assert schema["additionalProperties"] is False


def test_a_verdict_is_read_from_the_text_block() -> None:
    message = _message(json.dumps({"supported": False, "unsupported_claims": ["Led Google."]}))
    assert judge.verdict_from_message(message) == judge.Verdict(False, ("Led Google.",))


@pytest.mark.parametrize(
    "text",
    ["not json", json.dumps({"supported": "yes", "unsupported_claims": []}), json.dumps([])],
)
def test_an_invalid_verdict_raises(text: str) -> None:
    with pytest.raises(ValueError, match="verdict"):
        judge.verdict_from_message(_message(text))


async def test_a_judgement_returns_the_verdict_and_its_cost() -> None:
    client = Client(_message(json.dumps({"supported": True, "unsupported_claims": []})))
    outcome = await judge.judge(client, cases.BY_ID["M05"], TRANSCRIPT)
    assert outcome.verdict == judge.Verdict(True)
    assert outcome.usd == pytest.approx(rubric.api_usage(USAGE).usd(batch=False))
    assert outcome.error is None


async def test_an_invalid_judgement_stays_pending_and_is_still_charged() -> None:
    outcome = await judge.judge(Client(_message("oops")), cases.BY_ID["M05"], TRANSCRIPT)
    assert outcome.verdict is None
    assert outcome.error is not None
    assert outcome.usd > 0


async def test_a_failed_call_stays_pending_and_is_charged_its_reservation() -> None:
    outcome = await judge.judge(Client(RuntimeError("down")), cases.BY_ID["M05"], TRANSCRIPT)
    assert outcome.verdict is None
    assert outcome.usd == pytest.approx(judge.reservation_usd(cases.BY_ID["M05"], TRANSCRIPT))


def test_the_reservation_covers_the_full_output_and_fits_the_runner_reservation() -> None:
    reserved = judge.reservation_usd(cases.BY_ID["M05"], TRANSCRIPT)
    assert reserved >= rubric.JUDGE_MAX_TOKENS * rubric.JUDGE_PRICE_OUTPUT / 1_000_000
    assert reserved <= judge.RESERVATION_USD


# The list tools return a summary record and the get tools the detail record of the same source;
# the judge must read the detail the subject read (#698: M05 and M07 were judged unsupported
# because only the first, summary record of each source reached the judge).
SUMMARY: dict[str, Any] = {
    "source": "project:assistant-guardrails",
    "title": "Assistant guardrails",
    "data": {"summary": "Keeps the assistant safe.", "has_case_study": False},
}
DETAIL: dict[str, Any] = {
    "source": "project:assistant-guardrails",
    "title": "Assistant guardrails",
    "data": {
        "summary": "Keeps the assistant safe.",
        "work_done": "Added a classifier that screens each question.",
        "result": "Planted-instruction questions run before every release.",
        "case_study": None,
    },
}
OTHER: dict[str, Any] = {
    "source": "project:ticket-routing",
    "title": "Ticket routing",
    "data": {"x": 1},
}


def _m07(*calls: ToolCall) -> Transcript:
    return Transcript(
        "M07", 1, "claude-haiku-5-5", calls, "A classifier.\nSources: project:assistant-guardrails"
    )


def _sent_records(transcript: Transcript) -> list[dict[str, Any]]:
    params = judge.judge_params(cases.BY_ID["M07"], transcript)
    records: list[dict[str, Any]] = json.loads(params["messages"][0]["content"])["records"]
    return records


def test_the_judge_reads_the_detail_record_after_a_list_summary_of_the_same_source() -> None:
    listed = ToolCall(
        "list_projects", {}, ("project:assistant-guardrails", OTHER["source"]), (SUMMARY, OTHER)
    )
    detail = ToolCall(
        "get_project", {"slug": "assistant-guardrails"}, (DETAIL["source"],), (DETAIL,)
    )
    sent = _sent_records(_m07(listed, detail))
    assert DETAIL in sent
    assert SUMMARY in sent
    assert OTHER in sent


def test_the_judge_reads_each_distinct_record_once() -> None:
    listed = ToolCall("list_projects", {}, (SUMMARY["source"],), (SUMMARY,))
    detail = ToolCall(
        "get_project", {"slug": "assistant-guardrails"}, (DETAIL["source"],), (DETAIL,)
    )
    sent = _sent_records(_m07(listed, detail, listed, detail))
    assert sent == [SUMMARY, DETAIL]
