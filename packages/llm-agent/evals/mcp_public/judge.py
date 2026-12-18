"""The truthful-source judge (`.plan/08-mcp-public/evals.md`, Judge): the chat evals' pinned judge
model reads the question, the answer and the records the subject read, and says whether every
factual claim is backed by them. Only the truthful-source cases are judged."""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any, Final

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
    raise NotImplementedError


def judge_params(case: McpCase, transcript: Transcript) -> dict[str, Any]:
    raise NotImplementedError


def verdict_from_message(message: Mapping[str, Any]) -> Verdict:
    """Raises ValueError when the message holds no valid verdict."""
    raise NotImplementedError


def reservation_usd(case: McpCase, transcript: Transcript) -> float:
    """The most one judge call on `transcript` can cost."""
    raise NotImplementedError


#: What the runner reserves per judged case-run before the subject ran (a generous upper bound).
RESERVATION_USD: Final = 0.08


async def judge(client: MessagesClient, case: McpCase, transcript: Transcript) -> JudgeOutcome:
    raise NotImplementedError
