"""The allowlisted read tools, their execution and this turn's evidence ledger.

The tools are the public profile and contact reads, the career reads (experiences, projects, one
project's detail, services, explorations, one exploration's detail and education) and the learning
reads (current focus, the roadmap tree, one area's detail, the learning diary, learning statistics,
books and events), and the chat's approved description of itself (`get_assistant_facts`, #463),
cited as the Website assistant exploration whose case study is its diagram. A requested tool outside
the allowlist is rejected and never executed; arguments are validated before any read (only
`get_project`, `get_exploration` and `get_roadmap_area` take one, a bounded slug). Every result is
projected (no ids, no outside URLs but the facts' repository link; logged seconds and estimated
minutes become the website's formatted times; a list shows only whether a record has a case study,
and a project list leaves out problem, work done and result, which the detail read gives with the
case study), checked against the record and token caps (rejected, never truncated; only a project or
exploration detail with a large case study is fitted instead, by whole case-study blocks with a
`more` note and, if still over, its largest optional fields named in `left_out`, #579), admitted
only while the next Main input stays within its cap (a detail read is fitted the same way to the
room left; a list, or a record that cannot be shortened to the room, is withheld as
`context_full`) and recorded as evidence with a turn-local ref before it reaches the model. In a
Czech turn the model reads an exploration's status as its Czech word (`CZECH_STATUS`); the
evidence, the cards and every check keep the stored value (#474). The evidence of a ref holds
everything the turn showed under it (decision 0033): a detail read supersedes the list summary of
the same record, and a list read after the detail shows its own summary under that ref; either way
a field the detail left out to fit is held as the summary showed it (#579). A detail read of a
record an earlier detail read (or the approved facts) already gave the model returns only a short
ok note naming that ref, never the record again, and never replaces its evidence (C17, C32); the
approved facts after a plain read of the case study return only the facts, which the ref's evidence
gains beside the record.

Each read runs at most once per execution; at most `MAX_CONCURRENT_READS` independent reads run at
once. Results, evidence refs and trace spans follow the order of the model's requests, not the order
the reads finish in. Each record keeps its own identity (its slug) and canonical site link, so a
project cited after listing an experience is still the project's own source (on its case-study page
when it has a case study), and a module cited after listing the roadmap is the module's own source.
Identity is the kind and the slug, so a book and an event with the same slug stay two sources.
"""

from __future__ import annotations

import asyncio
import json
from collections.abc import Awaitable, Callable, Mapping, Sequence
from dataclasses import dataclass
from typing import Any, Final, Literal, get_args

from pydantic import BaseModel, ValidationError

from llm_agent.context.tokens import MESSAGE_OVERHEAD, json_tokens, text_tokens
from llm_agent.observability.tracing import Tracer
from llm_agent.reliability.timeouts import Deadline
from llm_agent.schemas import (
    Block,
    ContactCard,
    ContactLink,
    Evidence,
    ExperienceCard,
    ExplorationCard,
    Language,
    RoadmapCard,
    ServiceCard,
    SourceKind,
    ToolName,
)
from llm_agent.tools.assistant_facts import CASE_STUDY, FACTS
from llm_agent.tools.content import (
    SLUG_MAX_LENGTH,
    SLUG_PATTERN,
    ContentNotFoundError,
    ContentReader,
    ContentUnavailableError,
    PublicBook,
    PublicCurrentFocus,
    PublicDiaryDay,
    PublicEducation,
    PublicEvent,
    PublicExperience,
    PublicExploration,
    PublicLearningStatistics,
    PublicPerson,
    PublicProject,
    PublicRoadmap,
    PublicRoadmapArea,
    PublicService,
    PublicTechnology,
    valid_slug,
)

#: Records one list result may carry; a longer list is rejected, never truncated.
MAX_RECORDS: Final = 30
#: Tokens reserved in the Main input for each request whose result is not admitted yet: room for
#: the longest error result (`context_full` included) with its message overhead.
RESULT_RESERVE: Final = MESSAGE_OVERHEAD + 96
#: Independent reads that may run at the same time.
MAX_CONCURRENT_READS: Final = 3
#: Typed blocks one answer may carry.
MAX_BLOCKS: Final = 3

_NO_ARGUMENTS: Final = {"type": "object", "properties": {}, "additionalProperties": False}

#: The input schema of the record detail reads, which take one bounded slug.
_SLUG_SCHEMA: Final[dict[str, Any]] = {
    "type": "object",
    "properties": {
        "slug": {
            "type": "string",
            "pattern": SLUG_PATTERN,
            "maxLength": SLUG_MAX_LENGTH,
            "description": "The record's slug, as its list read (or an experience) gives it.",
        }
    },
    "required": ["slug"],
    "additionalProperties": False,
}
TOOL_SPECS: Final[tuple[dict[str, Any], ...]] = (
    {
        "name": "get_profile",
        "description": (
            "Read the published professional profile: name, headline, biography, location,"
            " availability, career start, services introduction, collaboration steps, the"
            " services note and, when published, the software and AI engineering focus, the"
            " experience summary and the evaluation evidence of the work its label names."
        ),
        "input_schema": _NO_ARGUMENTS,
    },
    {
        "name": "get_contact",
        "description": "Read the published contact details: name, e-mail address and links.",
        "input_schema": _NO_ARGUMENTS,
    },
    {
        "name": "list_experiences",
        "description": (
            "Read every published experience (job, contract or other role): title, kind,"
            " organization, start and end dates (no end date means current), summary,"
            " responsibilities, technologies and the projects it contains."
        ),
        "input_schema": _NO_ARGUMENTS,
    },
    {
        "name": "list_projects",
        "description": (
            "Read a summary of every published project: the experience it belongs to, summary,"
            " dates, technologies, whether it is selected for the homepage and whether it has a"
            " case study. Its problem, work done, result and case study come from get_project."
        ),
        "input_schema": _NO_ARGUMENTS,
    },
    {
        "name": "get_project",
        "description": (
            "Read one published project by its slug: its problem, work done and result, and its"
            " case study (role and body) when it has one."
        ),
        "input_schema": _SLUG_SCHEMA,
    },
    {
        "name": "list_services",
        "description": (
            "Read every published service: summary, audience, deliverable and the projects and"
            " explorations it rests on, with each exploration's status."
        ),
        "input_schema": _NO_ARGUMENTS,
    },
    {
        "name": "list_explorations",
        "description": (
            "Read every published exploration with its stored status: built, tested (tried, not"
            " delivered) or designed (not implemented); also concepts, dates, technologies,"
            " topics, whether it is selected for the homepage and whether it has a case study."
        ),
        "input_schema": _NO_ARGUMENTS,
    },
    {
        "name": "get_exploration",
        "description": (
            "Read one published exploration by its slug, including its case study (role and body)"
            " when it has one. The case study never changes the exploration's stored status."
        ),
        "input_schema": _SLUG_SCHEMA,
    },
    {
        "name": "get_assistant_facts",
        "description": (
            "Read the approved facts about this chat assistant itself: what it is, the languages"
            " and main libraries it is built with, its model, its pipeline stages, how it keeps"
            " long conversations, that it has a budget and rate limits, its public repository and"
            " its case study with the architecture diagram. Use it only for questions about this"
            " chat itself (you, this chat, this assistant); anything these facts do not state is"
            " unknown."
            " It is not for anything the person built, implemented or designed, such as"
            " conversation memory, their projects, their other assistants, their AI-security or"
            " guardrail work or comparisons of their work: those are read with the career tools,"
            " and this chat's status is never the status of another record."
        ),
        "input_schema": _NO_ARGUMENTS,
    },
    {
        "name": "list_education",
        "description": (
            "Read every published education record: school, course, certification or milestone,"
            " with its institution and dates where they are published."
        ),
        "input_schema": _NO_ARGUMENTS,
    },
    {
        "name": "list_current_focus",
        "description": (
            "Read what the person is focused on now: each focus entry's title, description,"
            " topics and the project it builds on, if any. A focus is current, not past work."
        ),
        "input_schema": _NO_ARGUMENTS,
    },
    {
        "name": "get_roadmap",
        "description": (
            "Read the AI Roadmap of what the person is learning: overall counts and progress, and"
            " every area with its stored progress (completed of total resources, status, estimated"
            " time) and its modules' progress. Estimated time is a plan, not logged time."
        ),
        "input_schema": _NO_ARGUMENTS,
    },
    {
        "name": "get_roadmap_area",
        "description": (
            "Read one AI Roadmap area by its slug with every module and each module's learning"
            " resources: type, stored status, estimated time, linked book and topics."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "area": {
                    "type": "string",
                    "pattern": SLUG_PATTERN,
                    "maxLength": SLUG_MAX_LENGTH,
                    "description": "The area slug that get_roadmap gives.",
                }
            },
            "required": ["area"],
            "additionalProperties": False,
        },
    },
    {
        "name": "get_learning_diary",
        "description": (
            "Read the learning diary: each Europe/Prague calendar day with its notes, the logged"
            " study sessions (resource or attended event, and time) and the day's total logged"
            " time. Newest day first."
        ),
        "input_schema": _NO_ARGUMENTS,
    },
    {
        "name": "get_learning_statistics",
        "description": (
            "Read the logged learning time as the website computes it: totals and active days,"
            " per Monday-start week, per calendar month, per area and module, per resource and"
            " per attended event, split into resource, book and event time."
        ),
        "input_schema": _NO_ARGUMENTS,
    },
    {
        "name": "list_books",
        "description": (
            "Read the bookshelf: each book's author, year, pages, stored status (to-read, reading,"
            " completed), dates, summary, the roadmap resource it belongs to and the reading time"
            " logged on that resource."
        ),
        "input_schema": _NO_ARGUMENTS,
    },
    {
        "name": "list_events",
        "description": (
            "Read the conferences, meetups, workshops and lectures the person attended: organizer,"
            " dates, place, takeaways, topics and the attendance time logged on each."
        ),
        "input_schema": _NO_ARGUMENTS,
    },
)

#: The allowlist, in the order the model is offered it.
TOOLS: Final[tuple[ToolName, ...]] = get_args(ToolName)
#: The canonical site page of a project or exploration that has a case study.
CASE_STUDY_HREF: Final[dict[SourceKind, str]] = {
    "project": "/case-studies/projects/{slug}",
    "exploration": "/case-studies/explorations/{slug}",
}
#: The source kind of the person-level reads.
_PERSON_KIND: Final[dict[ToolName, SourceKind]] = {
    "get_profile": "profile",
    "get_contact": "contact",
}
#: The detail reads whose record supersedes the list summary of the same record.
_DETAIL_READS: Final = ("get_project", "get_exploration", "get_assistant_facts")
#: The canonical site page of the profile and contact sources.
CANONICAL_HREF: Final[dict[SourceKind, str]] = {"profile": "/", "contact": "/#contact"}
#: The canonical site page of a record of each kind (`apps/web` routes and anchors); `{area}` is a
#: module's area slug, `{year}` an event's start year, `{section}` an education record's section
#: (`EDUCATION_SECTION`) and a diary day's slug is its date.
RECORD_HREF: Final[dict[SourceKind, str]] = {
    "experience": "/experience#experience-{slug}",
    "project": "/experience#project-{slug}",
    "exploration": "/experience#exploration-{slug}",
    "service": "/services#service-{slug}",
    "education": "/experience#{section}-heading",
    "current_focus": "/#now-heading",
    "roadmap": "/ai-roadmap",
    "roadmap_area": "/ai-roadmap/{slug}",
    "roadmap_module": "/ai-roadmap/{area}/{slug}",
    "diary_day": "/ai-roadmap/diary/{slug}",
    "statistics": "/ai-roadmap/diary/stats",
    "book": "/ai-roadmap/bookshelf/{slug}",
    "event": "/ai-roadmap/events#events-{year}",
}
#: The `/experience` section of each education kind; the page shows each section only when it has
#: records, so a record links to its own section's heading (#513).
EDUCATION_SECTION: Final[dict[str, str]] = {
    "school": "education",
    "certification": "certifications",
    "course": "courses",
    "milestone": "milestones",
}
#: The word a Czech turn reads for each stored exploration status: done, tried, designed. The
#: stored value stays in the evidence and the cards; only the model's text is localised (#474).
CZECH_STATUS: Final[dict[str, str]] = {
    "built": "hotovo",
    "tested": "vyzkoušeno",
    "designed": "navrženo",
}
#: The record id of the two singleton learning sources.
ROADMAP_ID: Final = "ai-roadmap"
STATISTICS_ID: Final = "learning-statistics"


@dataclass(frozen=True)
class _Record:
    kind: SourceKind
    slug: str
    title: str
    href: str
    data: dict[str, Any]


def _record(kind: SourceKind, slug: str, title: str, data: dict[str, Any], **href: str) -> _Record:
    return _Record(kind, slug, title, RECORD_HREF[kind].format(slug=slug, **href), data)


def _studied(
    kind: SourceKind, record: PublicProject | PublicExploration, data: dict[str, Any]
) -> _Record:
    """A project or exploration record, cited on its case-study page when it has a case study."""
    if record.case_study is None:
        return _record(kind, record.slug, record.name, data)
    href = CASE_STUDY_HREF[kind].format(slug=record.slug)
    return _Record(kind, record.slug, record.name, href, data)


@dataclass(frozen=True)
class _Outcome:
    """What one request produced: its trace status and the result text for the model."""

    status: str
    result: str


class _Rejected(Exception):
    def __init__(self, status: str, code: str, message: str) -> None:
        super().__init__(code)
        self.status = status
        self.code = code
        self.message = message


def _dump(
    model: BaseModel, *, exclude: set[str] | None = None, include: set[str] | None = None
) -> dict[str, Any]:
    return model.model_dump(mode="json", include=include, exclude={"id", *(exclude or set())})


def study_time(seconds: int) -> str:
    """Seconds as the website shows learning time (`formatStudyTime` of `apps/web`)."""
    minutes = int(seconds / 60 + 0.5)
    if minutes == 0:
        return "<1 min" if seconds > 0 else "0 min"
    if minutes < 60:
        return f"{minutes} min"
    hours, rest = divmod(minutes, 60)
    return f"{hours}h {rest}m" if rest else f"{hours}h"


#: Renamed time fields: a session's elapsed seconds are its logged time, not an event's length.
_TIME_KEYS: Final = {"duration_seconds": "time", "estimated_minutes": "estimated_time"}


def _times(value: Any) -> Any:
    """`value` with every logged `*_seconds` and estimated minutes as a formatted `*_time`."""
    if isinstance(value, list):
        return [_times(item) for item in value]
    if not isinstance(value, dict):
        return value
    timed: dict[str, Any] = {}
    for key, item in value.items():
        if key == "estimated_minutes":
            timed[_TIME_KEYS[key]] = None if item is None else study_time(item * 60)
        elif key.endswith("_seconds"):
            timed[_TIME_KEYS.get(key, key.removesuffix("_seconds") + "_time")] = study_time(item)
        else:
            timed[key] = _times(item)
    return timed


def _experiences(items: Sequence[PublicExperience]) -> list[_Record]:
    return [_record("experience", e.slug, f"{e.title}, {e.organization}", _dump(e)) for e in items]


#: The narrative fields a project list leaves to the project's detail read.
_PROJECT_DETAIL: Final = frozenset({"problem", "work_done", "result"})


def _summary(
    record: PublicProject | PublicExploration, *, detail: frozenset[str] = frozenset()
) -> dict[str, Any]:
    """A list item: the record without its case study (and `detail`), and whether it has one."""
    data = _dump(record, exclude={"case_study", *detail})
    return {**data, "has_case_study": bool(record.case_study)}


def _projects(items: Sequence[PublicProject]) -> list[_Record]:
    return [_studied("project", p, _summary(p, detail=_PROJECT_DETAIL)) for p in items]


def _services(items: Sequence[PublicService]) -> list[_Record]:
    return [_record("service", s.slug, s.name, _dump(s)) for s in items]


def _explorations(items: Sequence[PublicExploration]) -> list[_Record]:
    return [_studied("exploration", e, _summary(e)) for e in items]


def _education(items: Sequence[PublicEducation]) -> list[_Record]:
    return [
        _record("education", e.slug, e.title, _dump(e), section=EDUCATION_SECTION[e.kind])
        for e in items
    ]


def _focus(items: Sequence[PublicCurrentFocus]) -> list[_Record]:
    return [_record("current_focus", f.slug, f.title, _dump(f)) for f in items]


def _area(area: PublicRoadmapArea) -> _Record:
    """An area with its modules' progress; the modules' resources are the area detail's."""
    data = _times(_dump(area, exclude={"modules"}))
    data["modules"] = [
        _times(_dump(module, include={"slug", "name", "progress"})) for module in area.modules
    ]
    return _record("roadmap_area", area.slug, area.name, data)


def _roadmap(roadmap: PublicRoadmap) -> list[_Record]:
    summary = _record("roadmap", ROADMAP_ID, "AI Roadmap", _times(_dump(roadmap.summary)))
    return [summary, *(_area(area) for area in roadmap.areas)]


def _area_detail(area: PublicRoadmapArea) -> list[_Record]:
    modules = [
        _record(
            "roadmap_module",
            module.slug,
            module.name,
            {"area": area.slug, **_times(_dump(module))},
            area=area.slug,
        )
        for module in area.modules
    ]
    return [_area(area), *modules]


def _diary(days: Sequence[PublicDiaryDay]) -> list[_Record]:
    return [
        _record(
            "diary_day",
            day.date.isoformat(),
            f"Learning diary, {day.date.isoformat()}",
            _times(_dump(day)),
        )
        for day in days
    ]


def _statistics(statistics: PublicLearningStatistics) -> list[_Record]:
    """The aggregates, each resource naming its module and area (their slugs are not needed)."""
    data = _times(_dump(statistics))
    for resource in data["resources"]:
        resource["module"] = resource["module"]["name"]
        resource["area"] = resource["area"]["name"]
    return [_record("statistics", STATISTICS_ID, "Learning statistics", data)]


def _books(items: Sequence[PublicBook]) -> list[_Record]:
    return [_record("book", b.slug, b.title, _times(_dump(b))) for b in items]


def _events(items: Sequence[PublicEvent]) -> list[_Record]:
    return [
        _record("event", e.slug, e.name, _times(_dump(e)), year=str(e.starts_on.year))
        for e in items
    ]


def profile_view(person: PublicPerson) -> dict[str, Any]:
    """The public profile projection `get_profile` gives the model: no identifier, e-mail or links.

    The software and the AI engineering focus topics are included only when some are marked, the
    focus areas only when some are set, the experience summary and the evaluation evidence only
    when published. The AI service's profile
    capability returns the same projection, so both paths stay equal.
    """
    view = person.model_dump(mode="json", exclude={"id", "email", "links"})
    # Without them, the profile is the one it was before.
    for empty in ("engineering_focus", "ai_engineering_focus", "focus_areas"):
        if not view[empty]:
            del view[empty]
    for absent in ("experience_summary", "assistant_evidence"):
        if view[absent] is None:
            del view[absent]
    return view


def _contact(person: PublicPerson) -> dict[str, Any]:
    return person.model_dump(mode="json", include={"name", "email", "links"})


#: The one slug argument of the tools that take one, and what the model must give.
_SLUG_ARGUMENT: Final[dict[ToolName, tuple[str, str]]] = {
    "get_project": ("slug", "Give one project slug and nothing else."),
    "get_exploration": ("slug", "Give one exploration slug and nothing else."),
    "get_roadmap_area": ("area", "Give one roadmap area slug and nothing else."),
}


def _arguments(tool: ToolName, arguments: Mapping[str, Any]) -> str | None:
    """The validated slug of a tool that takes one, None for the other tools."""
    if tool in _SLUG_ARGUMENT:
        name, message = _SLUG_ARGUMENT[tool]
        if set(arguments) != {name} or not valid_slug(arguments[name]):
            raise _Rejected("invalid_arguments", "invalid_arguments", message)
        return str(arguments[name])
    if arguments:
        raise _Rejected("invalid_arguments", "invalid_arguments", "This tool takes no arguments.")
    return None


class Tools:
    """The read tools of one execution and the evidence they returned."""

    def __init__(
        self,
        content: ContentReader,
        *,
        tracer: Tracer,
        deadline: Deadline,
        call_s: float,
        result_tokens: int,
        language: Language = "en",
    ) -> None:
        self._content = content
        self._language = language
        self._tracer = tracer
        self._deadline = deadline
        self._call_s = call_s
        self._result_tokens = result_tokens
        self._reads: dict[tuple[str, ...], asyncio.Task[Any]] = {}
        self._slots = asyncio.Semaphore(MAX_CONCURRENT_READS)
        self.evidence: list[Evidence] = []

    def by_ref(self) -> dict[str, Evidence]:
        return {item.ref: item for item in self.evidence}

    def has(self, kind: SourceKind) -> bool:
        return any(item.kind == kind for item in self.evidence)

    def contact_card(self) -> ContactCard | None:
        """The card built from this turn's trusted contact evidence, if it was read."""
        for item in self.evidence:
            if item.kind == "contact":
                return ContactCard(
                    name=str(item.data["name"]),
                    email=item.data.get("email"),
                    links=[ContactLink.model_validate(link) for link in item.data["links"]],
                )
        return None

    def blocks(self, refs: Sequence[str]) -> list[Block]:
        """Typed blocks of the cited experiences, services, explorations and roadmap areas or
        modules, in citation order.

        Every field comes from the evidence record; a record that does not fit the block contract
        gets no block rather than a shortened one.
        """
        evidence = self.by_ref()
        built: list[Block] = []
        for ref in dict.fromkeys(refs):
            item = evidence.get(ref)
            if item is None or len(built) == MAX_BLOCKS:
                continue
            try:
                block = _block(item)
            except (ValidationError, KeyError):
                continue
            if block is not None:
                built.append(block)
        return built

    async def call(self, name: str, arguments: Mapping[str, Any]) -> str:
        """Runs one tool request of the model; returns the tool result text for the model."""
        [result] = await self.call_many([(name, arguments)])
        return result

    async def call_many(
        self, requests: Sequence[tuple[str, Mapping[str, Any]]], *, room: int | None = None
    ) -> list[str]:
        """Runs one decision's tool requests; returns their result texts in request order.

        Arguments are validated before any read; the reads run concurrently within the cap; the
        results are admitted (size, context, evidence) and traced in request order. `room` is the
        tokens the results may still add to the model input: a project or exploration detail that
        does not fit beside the reserve for the requests after it is shortened to that room by
        whole case-study blocks; any other result that does not fit, or a record that cannot be
        shortened enough, is withheld as `context_full`, so the results never push the input over
        its cap. None admits by the per-result caps only.
        """
        started = self._tracer.start()
        planned: list[tuple[str, ToolName | None, str | None, _Rejected | None]] = []
        for name, arguments in requests:
            tool = _tool(name)
            if tool is None:
                planned.append((name, None, None, None))
                continue
            try:
                planned.append((name, tool, _arguments(tool, arguments), None))
            except _Rejected as invalid:
                planned.append((name, tool, None, invalid))
        fetched = await asyncio.gather(
            *(
                self._fetch(tool, slug)
                for _, tool, slug, rejected in planned
                if tool is not None and rejected is None
            ),
            return_exceptions=True,
        )
        reads = iter(fetched)
        results: list[str] = []
        for index, (_name, tool, slug, rejected) in enumerate(planned):
            # What this result may use: the room left after the results before it, less a reserve
            # for an error result of each request after it.
            fits = None if room is None else room - RESULT_RESERVE * (len(planned) - index - 1)
            if tool is None:
                self._tracer.finish("guard.tool_rejected", "rejected", started)
                outcome = _Outcome(
                    "rejected", _error("not_available", "This tool is not available.")
                )
            elif rejected is not None:
                outcome = _Outcome(rejected.status, _error(rejected.code, rejected.message))
            else:
                outcome = self._admit(tool, slug, next(reads), model=True, fits=fits)
            if tool is not None:
                self._tracer.finish(f"tool.{tool}", outcome.status, started)
            results.append(outcome.result)
            if room is not None:
                room -= text_tokens(outcome.result) + MESSAGE_OVERHEAD
        return results

    async def ensure(self, tool: ToolName) -> bool:
        """A deterministic read outside the model loop (the trusted contact card)."""
        started = self._tracer.start()
        try:
            read: Any = await self._fetch(tool, None)
        except Exception as error:  # admitted below like any failed read
            read = error
        outcome = self._admit(tool, None, read, model=False)
        self._tracer.finish(f"tool.{tool}", outcome.status, started)
        return outcome.status == "ok"

    async def person_name(self) -> str | None:
        """The published name for the Main opening, or None when the profile cannot be read.

        A deterministic read outside the model loop that adds no evidence, so the profile is cited
        only when the model reads it for what it states; that later get_profile (or get_contact)
        shares this read.
        """
        try:
            person: Any = await self._fetch("get_profile", None)
        except Exception:  # the answer goes on without the name
            return None
        name = getattr(person, "name", None)
        return name if isinstance(name, str) and name.strip() else None

    async def trusted_contact(self) -> ContactCard | None:
        """The contact data the Output Guard trusts links and addresses by (#618).

        This turn's card when `get_contact` was read; otherwise the published contact links alone,
        without the e-mail address, so a draft may name the site's own domain without a contact
        read while an e-mail address still needs one. None when the profile cannot be read, and
        nothing is trusted. A deterministic read outside the model loop that adds no evidence and
        no span; it shares the profile read of `person_name`.
        """
        card = self.contact_card()
        if card is not None:
            return card
        try:
            person: Any = await self._fetch("get_profile", None)
        except Exception:  # nothing more is trusted
            return None
        if not isinstance(person, PublicPerson):
            return None
        contact = _contact(person)
        return ContactCard(
            name=str(contact["name"]),
            email=None,
            links=[ContactLink.model_validate(link) for link in contact["links"]],
        )

    async def close(self) -> None:
        """Cancels the reads still in flight; a stopped execution leaves no read running.

        A read is shared between requests through a shielded task, so cancelling the waiting
        graph does not cancel the read itself; the execution calls this once it ends.
        """
        pending = [task for task in self._reads.values() if not task.done()]
        for task in pending:
            task.cancel()
        await asyncio.gather(*pending, return_exceptions=True)

    # --- Reads ------------------------------------------------------------------------------------

    async def _fetch(self, tool: ToolName, slug: str | None) -> Any:
        key, read = self._read(tool, slug)
        task = self._reads.get(key)
        if task is None:
            task = asyncio.ensure_future(self._bounded(read))
            self._reads[key] = task
        try:
            return await asyncio.shield(task)
        except Exception:
            # A failed read is not cached: a later request may try it again.
            if self._reads.get(key) is task:
                del self._reads[key]
            raise

    def _read(
        self, tool: ToolName, slug: str | None
    ) -> tuple[tuple[str, ...], Callable[[], Awaitable[Any]]]:
        return _reader(self._content, tool, slug)

    async def _bounded(self, read: Callable[[], Awaitable[Any]]) -> Any:
        async with self._slots:
            timeout = self._deadline.bounded(self._call_s)
            try:
                async with asyncio.timeout(timeout):
                    return await read()
            except TimeoutError as error:
                raise ContentUnavailableError("the read timed out") from error

    # --- Admission --------------------------------------------------------------------------------

    def _admit(
        self, tool: ToolName, slug: str | None, read: Any, *, model: bool, fits: int | None = None
    ) -> _Outcome:
        # A withheld result leaves no evidence behind: the ledger is restored on rejection.
        ledger = list(self.evidence)
        try:
            if isinstance(read, ContentNotFoundError):
                raise _Rejected("not_found", "not_found", "No such record is published.")
            if isinstance(read, (ContentUnavailableError, ValueError)):
                raise _Rejected("error", "unavailable", "The published data could not be read.")
            if isinstance(read, BaseException):
                raise read
            if tool in _PERSON_KIND:
                text = _compact(self._person(tool, read))
            else:
                text = self._fitted(tool, read, ledger, fits if model else None)
            if model and fits is not None and text_tokens(text) + MESSAGE_OVERHEAD > fits:
                raise _context_full()
        except _Rejected as rejected:
            self.evidence = ledger
            return _Outcome(rejected.status, _error(rejected.code, rejected.message))
        return _Outcome("ok", text)

    def _fitted(self, tool: ToolName, read: Any, ledger: list[Evidence], fits: int | None) -> str:
        """The result text of a records read, a detail read fitted to the room `fits` leaves.

        A detail read of a record an earlier detail read of this turn already gave the model is
        only a short reference to it (`_again`). Otherwise a detail read over the room is read
        again with its record budget lowered to the size it was shown at less the excess, so
        `_fit` shortens it by whole case-study blocks (then its optional fields) until the result
        fits; each round starts from `ledger`, so the evidence keeps exactly what the model is
        shown under its ref. A detail read whose record cannot be shortened to the room is
        withheld as `context_full`; a list is never shortened (decision 0031) and is left to the
        caller's room check.
        """
        if tool in _DETAIL_READS:
            earlier = self._earlier_detail(tool, read)
            if earlier is not None:
                return _compact(self._again(tool, earlier))
        budget = self._result_tokens
        while True:
            self.evidence = list(ledger)
            records = _records(tool, read, budget)
            shown = json_tokens([r.data for r in records])
            if budget < self._result_tokens and shown > budget:
                raise _context_full()  # not even the bare record fits the room
            try:
                text = _compact(self._records(tool, records))
            except _Rejected as rejected:
                if budget < self._result_tokens and rejected.code == "too_large":
                    raise _context_full() from None
                raise
            if fits is None or tool not in _DETAIL_READS:
                return text
            excess = text_tokens(text) + MESSAGE_OVERHEAD - fits
            if excess <= 0:
                return text
            budget = min(budget, shown) - excess
            if budget <= 0:
                raise _context_full()

    def _earlier_detail(self, tool: ToolName, read: Any) -> Evidence | None:
        """The evidence of an earlier detail read (or the approved facts) of this record."""
        kind = "project" if tool == "get_project" else "exploration"
        for item in self.evidence:
            if item.kind == kind and item.record_id == read.slug and item.tool in _DETAIL_READS:
                return item
        return None

    def _again(self, tool: ToolName, earlier: Evidence) -> dict[str, Any]:
        """The result of a detail read whose record the model already read under `earlier.ref`.

        It is a short ok reference to that ref, never the record again (C17, C32), and it never
        replaces the evidence, which keeps everything shown under the ref. The approved facts
        after a plain read of the case study are the one part that read did not show: the result
        gives only them, and the evidence of the ref gains them beside the record (#579 review).
        """
        record: dict[str, Any] = {"ref": earlier.ref, "kind": earlier.kind}
        if tool == "get_assistant_facts" and earlier.tool != "get_assistant_facts":
            record["note"] = (
                f"Already read in this answer as {earlier.ref};"
                " these are the approved facts it did not include."
            )
            record["data"] = {"assistant": FACTS}
            index = self.evidence.index(earlier)
            self.evidence[index] = earlier.model_copy(
                update={"tool": tool, "data": {**earlier.data, "assistant": FACTS}}
            )
        else:
            record["note"] = (
                f"Already read in this answer as {earlier.ref}; use that earlier result."
            )
        return {"ok": True, "records": [record]}

    def _person(self, tool: ToolName, person: PublicPerson) -> dict[str, Any]:
        kind = _PERSON_KIND[tool]
        data = profile_view(person) if kind == "profile" else _contact(person)
        existing = next((item for item in self.evidence if item.kind == kind), None)
        if existing is None:
            if json_tokens(data) > self._result_tokens:
                raise _Rejected("too_large", "too_large", "The result is too large to use.")
            existing = self._record(tool, kind, person.id, person.name, CANONICAL_HREF[kind], data)
        return {"ref": existing.ref, "kind": kind, "data": existing.data}

    def _records(self, tool: ToolName, records: list[_Record]) -> dict[str, Any]:
        if len(records) > MAX_RECORDS:
            raise _Rejected("too_large", "too_large", "The result has too many records to use.")
        if len({(record.kind, record.slug) for record in records}) != len(records):
            raise _Rejected("error", "unavailable", "The published data could not be read.")
        if json_tokens([record.data for record in records]) > self._result_tokens:
            raise _Rejected("too_large", "too_large", "The result is too large to use.")
        items: list[dict[str, Any]] = []
        for record in records:
            evidence = self._evidence(tool, record)
            data = record.data
            if self._language == "cs":
                data = _czech_statuses(record.kind, data)
            items.append({"ref": evidence.ref, "kind": record.kind, "data": data})
        return {"ok": True, "records": items}

    def _evidence(self, tool: ToolName, record: _Record) -> Evidence:
        """The evidence of `record` under its ref, holding everything this turn showed of it.

        A detail read supersedes the list summary of the same record, and a list read after a
        detail keeps the detail; either way a field the detail left out to fit (`left_out`) is
        held as the summary showed it (#579 review). An earlier detail read never reaches here
        (`_again`).
        """
        for index, item in enumerate(self.evidence):
            if item.kind != record.kind or item.record_id != record.slug:
                continue
            if tool in _DETAIL_READS:
                item = item.model_copy(
                    update={"tool": tool, "data": _union(record.data, item.data)}
                )
            elif item.tool in _DETAIL_READS:
                item = item.model_copy(update={"data": _union(item.data, record.data)})
            else:
                return item  # a list summary shown again
            self.evidence[index] = item
            return item
        return self._record(tool, record.kind, record.slug, record.title, record.href, record.data)

    def _record(
        self,
        tool: ToolName,
        kind: SourceKind,
        record_id: str,
        title: str,
        href: str,
        data: dict[str, Any],
    ) -> Evidence:
        evidence = Evidence(
            ref=f"src-{len(self.evidence) + 1}",
            tool=tool,
            kind=kind,
            record_id=record_id,
            title=title,
            href=href,
            data=data,
        )
        self.evidence.append(evidence)
        return evidence


def _reader(
    content: ContentReader, tool: ToolName, slug: str | None
) -> tuple[tuple[str, ...], Callable[[], Awaitable[Any]]]:
    if tool in ("get_profile", "get_contact"):
        return ("person",), content.read_person
    if tool == "get_project" and slug is not None:
        return ("project", slug), lambda: content.read_project(slug)
    if tool == "get_exploration" and slug is not None:
        return ("exploration", slug), lambda: content.read_exploration(slug)
    if tool == "get_assistant_facts":
        # The same read as `get_exploration` of the case study, so the two share it.
        return ("exploration", CASE_STUDY), lambda: content.read_exploration(CASE_STUDY)
    if tool == "get_roadmap_area" and slug is not None:
        return ("roadmap_area", slug), lambda: content.read_roadmap_area(slug)
    reads: dict[str, Callable[[], Awaitable[Any]]] = {
        "list_experiences": content.read_experiences,
        "list_projects": content.read_projects,
        "list_services": content.read_services,
        "list_explorations": content.read_explorations,
        "list_education": content.read_education,
        "list_current_focus": content.read_current_focus,
        "get_roadmap": content.read_roadmap,
        "get_learning_diary": content.read_diary,
        "get_learning_statistics": content.read_statistics,
        "list_books": content.read_books,
        "list_events": content.read_events,
    }
    return (tool,), reads[tool]


def _tool(name: str) -> ToolName | None:
    for tool in TOOLS:
        if tool == name:
            return tool
    return None


def _records(tool: ToolName, read: Any, budget: int) -> list[_Record]:
    """The records of one read; a detail read's one record is fitted to `budget` tokens."""
    if tool == "get_project":
        return [_fit(_studied("project", read, _dump(read)), read, budget)]
    if tool == "get_exploration":
        return [_fit(_studied("exploration", read, _dump(read)), read, budget)]
    if tool == "get_assistant_facts":
        facts = {**_dump(read), "assistant": FACTS}
        return [_fit(_studied("exploration", read, facts), read, budget)]
    projections: dict[str, Callable[[Any], list[_Record]]] = {
        "list_experiences": _experiences,
        "list_projects": _projects,
        "list_services": _services,
        "list_explorations": _explorations,
        "list_education": _education,
        "list_current_focus": _focus,
        "get_roadmap": _roadmap,
        "get_roadmap_area": _area_detail,
        "get_learning_diary": _diary,
        "get_learning_statistics": _statistics,
        "list_books": _books,
        "list_events": _events,
    }
    return projections[tool](read)


#: The own fields of a project or exploration a detail read may leave out when the record does not
#: fit even without its case study, larger first, in this order on a tie (#579). The identity,
#: dates, status, experience, homepage placement, the case study's role and note and the approved
#: assistant facts are never left out.
_DROPPABLE: Final = (
    "homepage_card",
    "topics",
    "concepts",
    "technologies",
    "work_done",
    "problem",
    "result",
    "summary",
)


#: The note beside `left_out`, so the model does not read a field left out as unpublished.
LEFT_OUT_NOTE: Final = (
    "The fields named in left_out are published but not shown here to fit this answer; do not"
    " say they are not published."
)


def _fit(record: _Record, read: PublicProject | PublicExploration, budget: int) -> _Record:
    """The record within `budget` tokens, shortened rather than refused (#579).

    A record that fits is unchanged. Otherwise its case study shows whole blocks in order until the
    first that does not fit beside those already shown, with a `more` note naming how many of how
    many and the case-study link; never a cut inside a block. A block too large to show even on its
    own is skipped rather than ending the case study there, so one oversized block does not hide
    every block after it. When not even the case study's role fits, the largest droppable own
    fields go first, named in `left_out`, and the freed room is filled with blocks again. A record
    whose kept fields alone exceed the budget stays too large for the caller to refuse.
    """
    data = record.data
    if json_tokens([data]) <= budget:
        return record
    study = read.case_study
    blocks = study.blocks if study is not None else ()
    candidates = sorted(
        (key for key in _DROPPABLE if data.get(key)),
        key=lambda key: (-json_tokens(data[key]), _DROPPABLE.index(key)),
    )

    def shortened(shown: list[int], dropped: list[str]) -> dict[str, Any]:
        fitted = {key: value for key, value in data.items() if key not in dropped}
        if study is not None and len(shown) < len(blocks):
            fitted["case_study"] = {
                **data["case_study"],
                "body": "\n\n".join(blocks[index] for index in shown),
                "more": (
                    f"{len(shown)} of {len(blocks)} case-study blocks shown;"
                    f" more in the case study at {record.href}"
                ),
            }
        if dropped:
            fitted["left_out"] = list(dropped)
            fitted["left_out_note"] = LEFT_OUT_NOTE
        return fitted

    def fits(fitted: dict[str, Any]) -> bool:
        return json_tokens([fitted]) <= budget

    dropped: list[str] = []
    while not fits(shortened([], dropped)):
        if len(dropped) == len(candidates):
            return record
        dropped.append(candidates[len(dropped)])
    shown: list[int] = []
    for index in range(len(blocks)):
        if fits(shortened([*shown, index], dropped)):
            shown.append(index)
        elif fits(shortened([index], dropped)):
            break
    return _Record(record.kind, record.slug, record.title, record.href, shortened(shown, dropped))


def _union(detail: dict[str, Any], summary: dict[str, Any]) -> dict[str, Any]:
    """`detail` with the fields it left out to fit restored as the list `summary` showed them."""
    left_out = detail.get("left_out", [])
    restored = {key: summary[key] for key in left_out if key in summary}
    if not restored:
        return detail
    data = {key: value for key, value in detail.items() if key not in ("left_out", "left_out_note")}
    data.update(restored)
    still = [key for key in left_out if key not in restored]
    if still:
        data["left_out"] = still
        data["left_out_note"] = detail["left_out_note"]
    return data


def _context_full() -> _Rejected:
    return _Rejected(
        "context_full",
        "context_full",
        "No more published data fits this answer; answer with what you have.",
    )


def _block(item: Evidence) -> Block | None:
    data = item.data
    if item.kind == "experience":
        return ExperienceCard(
            title=data["title"],
            organization=data["organization"],
            started_on=data["started_on"],
            ended_on=data["ended_on"],
            summary=data["summary"],
            technologies=data["technologies"],
            href=item.href,
        )
    if item.kind == "service":
        return ServiceCard(title=data["name"], summary=data["summary"], href=item.href)
    if item.kind == "exploration":
        return ExplorationCard(
            title=data["name"], summary=data["summary"], status=data["status"], href=item.href
        )
    if item.kind in ("roadmap_area", "roadmap_module"):
        return RoadmapCard(title=data["name"], summary=data["description"], href=item.href)
    return None


def _czech_statuses(kind: SourceKind, data: dict[str, Any]) -> dict[str, Any]:
    """`data` as a Czech turn reads it: an exploration's status, and that of each exploration a
    service rests on, as its `CZECH_STATUS` word."""
    if kind == "exploration":
        return {**data, "status": CZECH_STATUS[data["status"]]}
    if kind == "service":
        evidence = [
            {**item, "status": CZECH_STATUS[item["status"]]} if item.get("status") else item
            for item in data["evidence"]
        ]
        return {**data, "evidence": evidence}
    return data


def _compact(value: Any) -> str:
    """The result text the model reads: compact JSON, the form its tokens are estimated in."""
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def _error(code: str, message: str) -> str:
    return _compact({"error": code, "message": message})


# --- Read capabilities ----------------------------------------------------------------------------

#: The read capabilities: every read tool but the contact read, whose e-mail and links reach a
#: visitor only as the chat's trusted contact card, and the technology catalogue, which no model
#: tool reads (the model sees technologies inside the career records).
CapabilityName = Literal[
    "get_profile",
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
    "list_technologies",
]
#: The kind of a capability record: a source kind, or a technology of the catalogue.
RecordKind = Literal[SourceKind, "technology"]
READ_CAPABILITIES: Final[tuple[CapabilityName, ...]] = get_args(CapabilityName)
#: The canonical site section of the technology catalogue.
TECHNOLOGY_HREF: Final = "/experience#technologies-heading"
_TECHNOLOGY_SPEC: Final[dict[str, Any]] = {
    "name": "list_technologies",
    "description": (
        "Read the published technology catalogue: each technology's name, its tier (primary or"
        " secondary) and, for a primary technology, its group (core or AI engineering focus)."
    ),
    "input_schema": _NO_ARGUMENTS,
}
#: The name, description and input schema of each read capability, in `READ_CAPABILITIES` order;
#: a capability that is a model tool keeps the tool's own spec.
READ_CAPABILITY_SPECS: Final[tuple[dict[str, Any], ...]] = tuple(
    next(spec for spec in (*TOOL_SPECS, _TECHNOLOGY_SPEC) if spec["name"] == name)
    for name in READ_CAPABILITIES
)
#: Records one capability page carries by default.
PAGE_RECORDS: Final = 10
#: Records one capability read may list across all its pages; a longer list is refused.
MAX_LISTED_RECORDS: Final = 300
#: Tokens one capability page may carry (`ExecutionLimits.tool_result_tokens`).
PAGE_TOKENS: Final = 5000


class ToolNotAvailableError(LookupError):
    """The name is not one of the read capabilities; nothing was read."""


class InvalidToolArgumentsError(ValueError):
    """The arguments or the page are not ones the capability takes; nothing was read."""


class ToolResultTooLargeError(Exception):
    """The result exceeds the record or token bounds; it is refused, never silently truncated.

    A detail record is first shortened visibly to the page budget (a case study by whole blocks
    with a note, then named own fields); only a record whose kept fields alone exceed it is refused.
    """


@dataclass(frozen=True)
class ToolRecord:
    """One projected record: its kind, its own identifier, title and canonical site path."""

    kind: RecordKind
    record_id: str
    title: str
    href: str
    data: dict[str, Any]


@dataclass(frozen=True)
class ToolPage:
    capability: CapabilityName
    records: tuple[ToolRecord, ...]
    page: int
    page_count: int


async def read_tool(
    content: ContentReader,
    name: str,
    arguments: Mapping[str, Any],
    *,
    page: int = 1,
    page_records: int = PAGE_RECORDS,
    page_tokens: int = PAGE_TOKENS,
) -> ToolPage:
    """One page of a read capability: the in-process tool's projection of the same read.

    The name and arguments are validated before any read, with the tools' own rules; the records
    are the projections `Tools` gives the model, in the same order. `list_technologies`, which no
    model tool reads, takes no arguments and lists the catalogue in its published order, each
    record without its identifier or logo. Raises `ToolNotAvailableError`,
    `InvalidToolArgumentsError` (also for a page outside the result), `ToolResultTooLargeError`,
    `ContentNotFoundError` or `ContentUnavailableError`.
    """
    capability = next((item for item in READ_CAPABILITIES if item == name), None)
    if capability is None:
        raise ToolNotAvailableError(name)
    if capability == "list_technologies":
        if arguments:
            raise InvalidToolArgumentsError("This capability takes no arguments.")
        slug = None
    else:
        try:
            slug = _arguments(capability, arguments)
        except _Rejected as rejected:
            raise InvalidToolArgumentsError(rejected.message) from None
    if page < 1 or page_records < 1:
        raise InvalidToolArgumentsError("The page must be a positive number.")
    records = await _capability_records(content, capability, slug, page_tokens)
    if len({(record.kind, record.record_id) for record in records}) != len(records):
        raise ContentUnavailableError("the published data has duplicate records")
    if len(records) > MAX_LISTED_RECORDS:
        raise ToolResultTooLargeError("the result has too many records")
    page_count = max(1, -(-len(records) // page_records))
    if page > page_count:
        raise InvalidToolArgumentsError("There is no such page.")
    selected = tuple(records[(page - 1) * page_records : page * page_records])
    if json_tokens([record.data for record in selected]) > page_tokens:
        raise ToolResultTooLargeError("the page is too large")
    return ToolPage(capability, selected, page, page_count)


async def _capability_records(
    content: ContentReader, capability: CapabilityName, slug: str | None, budget: int
) -> list[ToolRecord]:
    if capability == "list_technologies":
        technologies: list[PublicTechnology] = await content.read_technologies()
        return [
            ToolRecord("technology", t.slug, t.name, TECHNOLOGY_HREF, _dump(t))
            for t in technologies
        ]
    _, read = _reader(content, capability, slug)
    value = await read()
    if capability == "get_profile":
        # The profile view omits the person's identifier; the record is the one profile.
        return [
            ToolRecord(
                "profile", "profile", value.name, CANONICAL_HREF["profile"], profile_view(value)
            )
        ]
    return [
        ToolRecord(record.kind, record.slug, record.title, record.href, record.data)
        for record in _records(capability, value, budget)
    ]
