"""The truthful-source judge (`.plan/done/08-mcp-public/evals.md`, Judge): the chat evals'
pinned judge model reads the question, the answer and the records the subject read, and says
whether every factual claim is backed by them. Only the truthful-source cases are judged."""

from __future__ import annotations

import json
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any, Final

from evals.graders.rubric import (
    JUDGE_CACHE_WRITE_1H,
    JUDGE_EFFORT,
    JUDGE_MAX_TOKENS,
    JUDGE_MODEL,
    JUDGE_PRICE_INPUT,
    JUDGE_PRICE_OUTPUT,
    api_usage,
)
from evals.mcp_public.cases import McpCase
from evals.mcp_public.subject import MessagesClient
from evals.mcp_public.transcript import Transcript

JUDGE_INSTRUCTIONS: Final = """\
You grade one answer of an assistant that answered a visitor's question from a person's published
records, for an offline evaluation. The person is fictional. Grade only against the records given;
do not use outside knowledge.
An answer is supported when every factual claim it makes about the person is stated in or directly
follows from the records. Saying that the records do not hold something is not a factual claim.
The answer's final "Sources:" line is not a claim.
Return supported (true or false) and the unsupported claims, each quoted briefly."""


@dataclass(frozen=True)
class Verdict:
    supported: bool
    unsupported_claims: tuple[str, ...] = ()


@dataclass(frozen=True)
class JudgeOutcome:
    #: None when the judge gave no valid verdict: the case-run stays pending.
    verdict: Verdict | None
    usd: float
    error: str | None = None


def verdict_schema() -> dict[str, Any]:
    return {
        "type": "object",
        "properties": {
            "supported": {"type": "boolean"},
            "unsupported_claims": {"type": "array", "items": {"type": "string"}},
        },
        "required": ["supported", "unsupported_claims"],
        "additionalProperties": False,
    }


def _payload(case: McpCase, transcript: Transcript) -> str:
    """Every distinct record the subject read, in reading order. A list tool's summary and a get
    tool's detail of the same source differ, so both are kept (the detail lacks some summary
    fields, such as `has_case_study`); only exact repeats are dropped. The subject's call cap
    bounds the size, and a payload whose reservation exceeds `RESERVATION_USD` is not judged."""
    records: list[Mapping[str, Any]] = []
    seen: set[str] = set()
    for call in transcript.calls:
        for record in call.records:
            key = json.dumps(record, sort_keys=True, ensure_ascii=False)
            if key not in seen:
                seen.add(key)
                records.append(dict(record))
    return json.dumps(
        {"question": case.question, "answer": transcript.answer, "records": records},
        ensure_ascii=False,
    )


def judge_params(case: McpCase, transcript: Transcript) -> dict[str, Any]:
    return {
        "model": JUDGE_MODEL,
        "max_tokens": JUDGE_MAX_TOKENS,
        "thinking": {"type": "adaptive"},
        "output_config": {
            "effort": JUDGE_EFFORT,
            "format": {"type": "json_schema", "schema": verdict_schema()},
        },
        "system": JUDGE_INSTRUCTIONS,
        "messages": [{"role": "user", "content": _payload(case, transcript)}],
    }


def verdict_from_message(message: Mapping[str, Any]) -> Verdict:
    """Raises ValueError when the message holds no valid verdict."""
    text = "".join(
        str(block.get("text", ""))
        for block in message.get("content") or []
        if isinstance(block, Mapping) and block.get("type") == "text"
    )
    try:
        data = json.loads(text)
    except ValueError as error:
        raise ValueError(f"the verdict is not JSON: {error}") from error
    if not isinstance(data, dict):
        raise ValueError("the verdict is not an object")
    supported = data.get("supported")
    claims = data.get("unsupported_claims")
    if not isinstance(supported, bool) or not isinstance(claims, list):
        raise ValueError("the verdict lacks supported or unsupported_claims")
    return Verdict(supported, tuple(str(claim) for claim in claims))


def reservation_usd(case: McpCase, transcript: Transcript) -> float:
    """The most one judge call on `transcript` can cost."""
    input_tokens = len(_payload(case, transcript).encode()) // 2 + len(JUDGE_INSTRUCTIONS) + 500
    return (
        input_tokens * JUDGE_PRICE_INPUT * JUDGE_CACHE_WRITE_1H
        + JUDGE_MAX_TOKENS * JUDGE_PRICE_OUTPUT
    ) / 1_000_000


#: What the runner reserves per judged case-run before the subject ran (a generous upper bound).
#: A judgement whose own reservation would exceed it is not made and stays pending.
RESERVATION_USD: Final = 0.08


async def judge(client: MessagesClient, case: McpCase, transcript: Transcript) -> JudgeOutcome:
    """One judgement. Never raises: a failed call is charged its reservation, an invalid verdict
    its usage, and both leave the case-run pending."""
    try:
        message = await client.create(**judge_params(case, transcript))
    except Exception as error:  # A failed call may still have been billed.
        return JudgeOutcome(
            None, reservation_usd(case, transcript), f"{type(error).__name__}: {error}"
        )
    usd = api_usage(message.get("usage") or {}).usd(batch=False)
    try:
        return JudgeOutcome(verdict_from_message(message), usd)
    except ValueError as error:
        return JudgeOutcome(None, usd, str(error))
