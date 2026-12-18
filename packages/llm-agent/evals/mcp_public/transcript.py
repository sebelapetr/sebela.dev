"""One case-run as the graders read it: the tool calls with their arguments and returned source
IDs, the answer and what the run cost. Stored as JSON (`TRANSCRIPT_SCHEMA`)."""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass, field
from typing import Any, Final

TRANSCRIPT_SCHEMA: Final = "mcp-public-transcript-v1"


@dataclass(frozen=True)
class ToolCall:
    name: str
    arguments: Mapping[str, Any]
    #: The source IDs (`<kind>:<id>`) the call's structured content returned.
    sources: tuple[str, ...] = ()
    #: The records the call returned, as `{"source", "title", "data"}`, for the judge.
    records: tuple[Mapping[str, Any], ...] = ()
    #: The server answered with a tool error (`isError`).
    error: bool = False


@dataclass(frozen=True)
class Transcript:
    case_id: str
    repeat: int
    model: str
    calls: tuple[ToolCall, ...]
    answer: str
    cost_usd: float = 0.0
    #: The cost includes a reservation for a call whose usage is unknown.
    cost_uncertain: bool = False
    #: Why the case-run ended early: `cost_cap`, `turn_limit` or `error: <reason>`.
    stopped: str | None = None
    schema: str = field(default=TRANSCRIPT_SCHEMA)

    @property
    def returned_sources(self) -> frozenset[str]:
        raise NotImplementedError

    def to_json(self) -> dict[str, Any]:
        raise NotImplementedError

    @classmethod
    def from_json(cls, data: Mapping[str, Any]) -> Transcript:
        """Raises ValueError for anything that is not a transcript of `TRANSCRIPT_SCHEMA`."""
        raise NotImplementedError


def cited_sources(answer: str) -> tuple[str, ...]:
    """The source IDs on the answer's last `Sources:` line, in order and without repeats."""
    raise NotImplementedError
