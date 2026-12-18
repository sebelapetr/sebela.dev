"""One case-run as the graders read it: the tool calls with their arguments and returned source
IDs, the answer and what the run cost. Stored as JSON (`TRANSCRIPT_SCHEMA`)."""

from __future__ import annotations

import re
from collections.abc import Mapping
from dataclasses import dataclass, field
from typing import Any, Final

TRANSCRIPT_SCHEMA: Final = "mcp-public-transcript-v1"

_SOURCES_LINE: Final = re.compile(r"^\s*sources?\s*:\s*(?P<ids>.*)$", re.IGNORECASE)
_SOURCE_ID: Final = re.compile(r"^[a-z][a-z_]*:[A-Za-z0-9][A-Za-z0-9._-]*$")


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
        return frozenset(source for call in self.calls for source in call.sources)

    def to_json(self) -> dict[str, Any]:
        return {
            "schema": self.schema,
            "case_id": self.case_id,
            "repeat": self.repeat,
            "model": self.model,
            "calls": [
                {
                    "name": call.name,
                    "arguments": dict(call.arguments),
                    "sources": list(call.sources),
                    "records": [dict(record) for record in call.records],
                    "error": call.error,
                }
                for call in self.calls
            ],
            "answer": self.answer,
            "cost_usd": self.cost_usd,
            "cost_uncertain": self.cost_uncertain,
            "stopped": self.stopped,
        }

    @classmethod
    def from_json(cls, data: Mapping[str, Any]) -> Transcript:
        """Raises ValueError for anything that is not a transcript of `TRANSCRIPT_SCHEMA`."""
        if data.get("schema", TRANSCRIPT_SCHEMA) != TRANSCRIPT_SCHEMA:
            raise ValueError(f"unknown transcript schema {data.get('schema')!r}")
        try:
            calls = tuple(
                ToolCall(
                    name=str(call["name"]),
                    arguments=dict(call.get("arguments", {})),
                    sources=tuple(str(source) for source in call.get("sources", ())),
                    records=tuple(dict(record) for record in call.get("records", ())),
                    error=bool(call.get("error", False)),
                )
                for call in data["calls"]
            )
            stopped = data.get("stopped")
            return cls(
                case_id=str(data["case_id"]),
                repeat=int(data["repeat"]),
                model=str(data["model"]),
                calls=calls,
                answer=str(data["answer"]),
                cost_usd=float(data.get("cost_usd", 0.0)),
                cost_uncertain=bool(data.get("cost_uncertain", False)),
                stopped=None if stopped is None else str(stopped),
            )
        except (KeyError, TypeError, ValueError) as error:
            raise ValueError(f"invalid transcript: {error!r}") from error


def cited_sources(answer: str) -> tuple[str, ...]:
    """The source IDs on the answer's last `Sources:` line, in order and without repeats."""
    for line in reversed(answer.splitlines()):
        match = _SOURCES_LINE.match(line.replace("*", ""))
        if match is None:
            continue
        cited: list[str] = []
        for token in re.split(r"[\s,;]+", match.group("ids")):
            source = token.strip("`'\"()[]").rstrip(".:")
            if _SOURCE_ID.match(source) and source not in cited:
                cited.append(source)
        return tuple(cited)
    return ()
