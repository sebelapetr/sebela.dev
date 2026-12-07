"""What an execution returns: only the approved response, its evidence, usage and trace.

A `ChatResult` is built by the Output Guard (or a fixed response) and never carries a draft the
guard did not approve. Its typed blocks are the chat contract's `ExperienceCard`, `ServiceCard`,
`ExplorationCard` and `RoadmapCard` payloads, built only from cited evidence;
`model_dump(by_alias=True)` gives the contract's camelCase field names.
"""

from __future__ import annotations

import datetime
from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from pydantic.alias_generators import to_camel

Outcome = Literal[
    "answered", "insufficient_evidence", "refused", "unavailable", "cancelled", "limit_reached"
]
Language = Literal["en", "cs"]
SourceKind = Literal[
    "profile",
    "contact",
    "experience",
    "project",
    "exploration",
    "service",
    "education",
    "current_focus",
    "roadmap",
    "roadmap_area",
    "roadmap_module",
    "diary_day",
    "statistics",
    "book",
    "event",
]
#: The allowlist of read tools; a requested name outside it is never executed.
ToolName = Literal[
    "get_profile",
    "get_contact",
    "list_experiences",
    "list_projects",
    "get_project",
    "list_services",
    "list_explorations",
    "get_exploration",
    "list_education",
    "list_current_focus",
    "get_roadmap",
    "get_roadmap_area",
    "get_learning_diary",
    "get_learning_statistics",
    "list_books",
    "list_events",
    "get_assistant_facts",
]


class _Frozen(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class Source(_Frozen):
    """A citation of the answer: always one piece of this turn's evidence."""

    ref: str
    kind: SourceKind
    record_id: str
    title: str
    #: The canonical site page of the record, built from the kind, never from model text.
    href: str


class Evidence(_Frozen):
    """One allowlisted read of this turn, as the model saw it."""

    ref: str
    tool: ToolName
    kind: SourceKind
    record_id: str
    title: str
    href: str
    data: dict[str, Any]


class ContactLink(_Frozen):
    label: str
    url: str


class ContactCard(_Frozen):
    """Built from trusted contact data only; model text never fills it."""

    name: str
    email: str | None
    links: list[ContactLink]


Text100 = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Text200 = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Text1000 = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]
#: A path on this site with an optional anchor; it can carry neither a scheme nor another host.
SitePath = Annotated[
    str,
    StringConstraints(
        max_length=2048,
        pattern=r"^/(?:[^/\s\\\x00-\x1f\x7f][^\s\\\x00-\x1f\x7f]*)?$",
    ),
]


class _Block(_Frozen):
    model_config = ConfigDict(
        extra="forbid", frozen=True, alias_generator=to_camel, populate_by_name=True
    )


class ExperienceCard(_Block):
    type: Literal["ExperienceCard"] = "ExperienceCard"
    title: Text200
    organization: Text200 | None
    started_on: datetime.date
    ended_on: datetime.date | None
    summary: Text1000 | None
    technologies: list[Text100] = Field(max_length=20)
    href: SitePath


class ServiceCard(_Block):
    type: Literal["ServiceCard"] = "ServiceCard"
    title: Text200
    summary: Text1000
    href: SitePath


class ExplorationCard(_Block):
    type: Literal["ExplorationCard"] = "ExplorationCard"
    title: Text200
    summary: Text1000 | None
    #: The stored status; never shown stronger than stored.
    status: Literal["built", "tested", "designed"]
    href: SitePath


class RoadmapCard(_Block):
    """A cited roadmap area or module; its progress stays in the answer text and the page."""

    type: Literal["RoadmapCard"] = "RoadmapCard"
    title: Text200
    summary: Text1000 | None
    href: SitePath


Block = Annotated[
    ExperienceCard | ServiceCard | ExplorationCard | RoadmapCard, Field(discriminator="type")
]


class Usage(_Frozen):
    model_attempts: int = 0
    retries: int = 0
    input_tokens: int = 0
    output_tokens: int = 0
    cache_read_tokens: int = 0
    cache_creation_tokens: int = 0
    cost_usd: float = 0.0
    #: Some attempt's usage was not measured; its whole reservation is counted in `cost_usd`.
    cost_uncertain: bool = False


class Span(_Frozen):
    name: str
    status: str
    #: Milliseconds from the execution's start (its tracer's creation) to this span's start.
    start_ms: int = 0
    duration_ms: int
    attributes: dict[str, str | int | float | bool | None] = Field(default_factory=dict)


class Versions(_Frozen):
    """Everything that identifies the behaviour of the agent; stored with every eval record."""

    package: str
    pipeline: str
    security_model: str
    security_effort: str
    main_model: str
    main_effort: str
    security_prompt: str
    chat_prompt: str
    #: The compaction prompt and the summary schema the model returns (`ChatAgent.compact`).
    compact_prompt: str
    tools: str
    output_guard: str
    #: The fingerprint of every module of the package: guard rules, tool projections, settings.
    runtime: str
    #: The price list the subject's costs were computed with.
    pricing: str


class ChatResult(_Frozen):
    outcome: Outcome
    #: A stable machine-readable reason for every outcome except a plain answer.
    reason: str | None
    language: Language
    text: str
    contact: ContactCard | None
    sources: list[Source]
    #: Typed blocks of cited experiences, services and explorations; only on an answer.
    blocks: list[Block] = Field(default_factory=list, max_length=3)
    evidence: list[Evidence]
    usage: Usage
    trace: list[Span]
    versions: Versions
    execution_id: str | None = None
    trace_id: str | None = None
