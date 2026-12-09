"""The public content the agent may read, over the generated client of the content API.

This module is the handwritten allowlist: it calls only public read routes, sends no credential and
maps the generated models to the package's own read models. Every failure (connection, status,
malformed body) becomes `ContentUnavailableError`, so callers never see transport details; a missing
project, exploration or roadmap area is the narrower `ContentNotFoundError`. A project, exploration
or area slug is validated before any request. The read models carry no outside URL, id, ISBN or
timestamp: project, focus, resource and event links, service link evidence, logos, covers and
testimonials are not read. Learning progress, statuses and time totals are the API's own; nothing
here recomputes them. A diary session names its resource's module and area by their names, never
their slugs, so the model has no identifier to repeat; the names come from the roadmap tree, read
beside the diary.
"""

from __future__ import annotations

import datetime
import re
from collections.abc import Awaitable, Callable
from types import TracebackType
from typing import Annotated, Any, Final, Literal, Protocol, Self, cast, get_args
from urllib.parse import urlsplit

import httpx2
from pydantic import BaseModel, ConfigDict, Field, model_validator
from sebela_api_client import Client
from sebela_api_client.api.default import (
    get_exploration,
    get_person,
    get_project,
    get_roadmap,
    get_roadmap_area_detail,
    get_roadmap_diary,
    get_roadmap_statistics,
    list_current_focus,
    list_education,
    list_experiences,
    list_explorations,
    list_projects,
    list_roadmap_books,
    list_roadmap_events,
    list_services,
    list_technologies,
    list_topics,
)
from sebela_api_client.models.case_study import CaseStudy
from sebela_api_client.models.current_focus import CurrentFocus
from sebela_api_client.models.diary import Diary
from sebela_api_client.models.diary_day import DiaryDay
from sebela_api_client.models.diary_event import DiaryEvent
from sebela_api_client.models.diary_resource import DiaryResource
from sebela_api_client.models.education import Education
from sebela_api_client.models.experience import Experience
from sebela_api_client.models.exploration import Exploration
from sebela_api_client.models.exploration_case_study import ExplorationCaseStudy
from sebela_api_client.models.exploration_homepage_card_output import (
    ExplorationHomepageCardOutput,
)
from sebela_api_client.models.learning_time_area import LearningTimeArea
from sebela_api_client.models.learning_time_event import LearningTimeEvent
from sebela_api_client.models.learning_time_resource import LearningTimeResource
from sebela_api_client.models.person import Person
from sebela_api_client.models.project import Project
from sebela_api_client.models.project_homepage_card_output import ProjectHomepageCardOutput
from sebela_api_client.models.roadmap import Roadmap
from sebela_api_client.models.roadmap_area_detail import RoadmapAreaDetail
from sebela_api_client.models.roadmap_book import RoadmapBook
from sebela_api_client.models.roadmap_event import RoadmapEvent
from sebela_api_client.models.roadmap_progress import RoadmapProgress
from sebela_api_client.models.roadmap_statistics import RoadmapStatistics
from sebela_api_client.models.roadmap_tree_area import RoadmapTreeArea
from sebela_api_client.models.roadmap_tree_module import RoadmapTreeModule
from sebela_api_client.models.roadmap_tree_resource import RoadmapTreeResource
from sebela_api_client.models.service import Service
from sebela_api_client.models.service_exploration_evidence import (
    ServiceExplorationEvidence,
)
from sebela_api_client.models.service_project_evidence import (
    ServiceProjectEvidence,
)
from sebela_api_client.models.technology import Technology
from sebela_api_client.models.topic import Topic
from sebela_api_client.models.topic_group_type_0 import TopicGroupType0
from sebela_api_client.types import Response

#: Transport timeout of one content read; the tool call timeout bounds it further.
READ_TIMEOUT_S = 5.0


#: A record slug as the content API defines it; also the bound of the `get_project` and
#: `get_exploration` arguments.
SLUG_PATTERN: Final = r"^[a-z0-9]+(?:-[a-z0-9]+)*$"
SLUG_MAX_LENGTH: Final = 100
_SLUG = re.compile(SLUG_PATTERN)

Slug = Annotated[str, Field(pattern=SLUG_PATTERN, max_length=SLUG_MAX_LENGTH)]
ExplorationStatus = Literal["built", "tested", "designed"]


def valid_slug(value: object) -> bool:
    return isinstance(value, str) and len(value) <= SLUG_MAX_LENGTH and bool(_SLUG.match(value))


class ContentUnavailableError(Exception):
    """The content API could not return the requested public record."""


class ContentNotFoundError(ContentUnavailableError):
    """The requested public record does not exist."""


class _Read(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class PublicLink(_Read):
    label: str
    url: str


class PublicStep(_Read):
    title: str
    description: str


class PublicEvidenceItem(_Read):
    value: str
    label: str


class PublicAssistantEvidence(_Read):
    """Evaluation numbers the profile shows; they belong to what `label` names."""

    label: str
    status: str
    items: list[PublicEvidenceItem]


class PublicHomepageCard(_Read):
    """The Selected work card's teaser and tags; they describe the work, not its status."""

    teaser: str
    tags: list[str]


class PublicFocusArea(_Read):
    """One area of the person's work the homepage shows under What I do."""

    title: str
    sentence: str


class PublicPerson(_Read):
    """The public profile of the person the site is about."""

    id: str
    name: str
    headline: str
    short_bio: str
    long_bio: str | None
    location: str | None
    email: str | None
    links: list[PublicLink]
    availability: str | None
    career_started_on: datetime.date | None
    services_intro: str | None
    collaboration_steps: list[PublicStep]
    services_note: str | None
    #: The names of the topics the profile lists as its software engineering focus, in the API's
    #: order; empty when no topic is marked.
    engineering_focus: list[str] = Field(default_factory=list)
    #: The names of the topics the profile lists as its AI engineering focus, in the API's order.
    ai_engineering_focus: list[str] = Field(default_factory=list)
    #: One sentence on what the experience is about.
    experience_summary: str | None = None
    #: Evaluation numbers of the work its label names; the link is left out.
    assistant_evidence: PublicAssistantEvidence | None = None
    #: The areas of the person's work the homepage shows under What I do, in their order.
    focus_areas: list[PublicFocusArea] = Field(default_factory=list)


class PublicProjectSummary(_Read):
    """A project as its experience lists it."""

    slug: Slug
    name: str
    started_on: datetime.date
    ended_on: datetime.date | None


class PublicExperience(_Read):
    """A job, contract or other role; `organization` is the organisation's name."""

    id: str
    slug: Slug
    title: str
    kind: str
    organization: str
    started_on: datetime.date
    ended_on: datetime.date | None
    summary: str
    responsibilities: list[str]
    technologies: list[str]
    projects: list[PublicProjectSummary]


class PublicCaseStudy(_Read):
    """A case study; `body` is the readable text of all its blocks, in order.

    `blocks` keeps the text of each block apart, so a case study over the tool-result budget can be
    shortened by whole blocks (#579). It is not part of the record: `model_dump` and the JSON the
    model reads carry only `role` and `body`. Built from `body` alone, the case study is one block.
    """

    role: str
    body: str
    blocks: tuple[str, ...] = Field(default=(), exclude=True)

    @model_validator(mode="after")
    def _one_block_by_default(self) -> Self:
        if not self.blocks:
            object.__setattr__(self, "blocks", (self.body,))
        return self


class PublicProject(_Read):
    """A project; `experience` is the slug of the experience it belongs to."""

    id: str
    slug: Slug
    experience: Slug
    name: str
    summary: str
    problem: str
    work_done: str
    result: str
    started_on: datetime.date
    ended_on: datetime.date | None
    technologies: list[str]
    case_study: PublicCaseStudy | None
    #: Whether the project is in the homepage's Selected work, and its place there.
    selected_for_homepage: bool = False
    homepage_position: int | None = None
    #: The teaser and tags of its homepage card, when it has one.
    homepage_card: PublicHomepageCard | None = None


class PublicExploration(_Read):
    """Exploratory work with its stored status: built, tested or only designed.

    Its case study, when it has one, describes the trial; it never raises the stored status.
    """

    id: str
    slug: Slug
    name: str
    summary: str
    status: ExplorationStatus
    concepts: list[str]
    started_on: datetime.date
    ended_on: datetime.date | None
    technologies: list[str]
    topics: list[str]
    case_study: PublicCaseStudy | None = None
    #: Whether the exploration is in the homepage's Selected work, and its place there.
    selected_for_homepage: bool = False
    homepage_position: int | None = None
    #: The teaser and tags of its homepage card, when it has one; they never raise the status.
    homepage_card: PublicHomepageCard | None = None


class PublicServiceEvidence(_Read):
    """A project or exploration a service rests on; only an exploration has a status."""

    kind: Literal["project", "exploration"]
    slug: Slug
    name: str
    summary: str
    status: ExplorationStatus | None


class PublicService(_Read):
    id: str
    slug: Slug
    name: str
    summary: str
    audience: str
    deliverable: str
    evidence: list[PublicServiceEvidence]


TechnologyTier = Literal["primary", "secondary"]
TechnologyGroup = Literal["core", "ai_engineering_focus"]


class PublicTechnology(_Read):
    """A technology of the catalogue: its tier and, when primary, its group; no logo."""

    id: str
    slug: Slug
    name: str
    tier: TechnologyTier
    group: TechnologyGroup | None


class PublicEducation(_Read):
    """A school, course, certification or milestone; missing dates stay missing."""

    id: str
    slug: Slug
    kind: str
    title: str
    institution: str | None
    started_on: datetime.date | None
    ended_on: datetime.date | None
    description: str | None


RoadmapStatus = Literal["planned", "in-progress", "completed"]
ResourceStatus = Literal["planned", "in-progress", "paused", "completed", "skipped"]
BookStatus = Literal["to-read", "reading", "completed"]
EventKind = Literal["conference", "meetup", "workshop", "lecture"]


class PublicFocusProject(_Read):
    """The project a current-focus entry builds on, with the slug of its experience."""

    slug: Slug
    name: str
    experience: Slug


class PublicCurrentFocus(_Read):
    """What the person is focused on now; a focus, not delivered work."""

    slug: Slug
    title: str
    description: str
    project: PublicFocusProject | None
    topics: list[str]


class PublicProgress(_Read):
    """The API's own progress of an area or module: completed of total resources and status."""

    completed: int
    total: int
    status: RoadmapStatus
    estimated_minutes: int


class PublicRoadmapResource(_Read):
    """A learning resource of a module; `book` is the slug of the book it links, if any."""

    slug: Slug
    name: str
    description: str | None
    type: str
    status: ResourceStatus
    estimated_minutes: int | None
    book: Slug | None
    topics: list[str]


class PublicRoadmapModule(_Read):
    slug: Slug
    name: str
    description: str | None
    progress: PublicProgress
    resources: list[PublicRoadmapResource]


class PublicRoadmapArea(_Read):
    slug: Slug
    name: str
    description: str | None
    progress: PublicProgress
    modules: list[PublicRoadmapModule]


class PublicRoadmapSummary(_Read):
    """The whole roadmap's counts as the API computes them; estimated minutes are not logged."""

    area_count: int
    module_count: int
    resource_count: int
    completed: int
    total: int
    estimated_minutes: int


class PublicRoadmap(_Read):
    summary: PublicRoadmapSummary
    areas: list[PublicRoadmapArea]


class PublicDiaryResource(_Read):
    """The resource a session was logged on, with the names of its module and area."""

    slug: Slug
    name: str
    type: str
    module_name: str
    area_name: str


class PublicDiaryEvent(_Read):
    """An attended event with its inclusive calendar dates."""

    slug: Slug
    name: str
    kind: EventKind
    starts_on: datetime.date
    ends_on: datetime.date


class PublicDiarySession(_Read):
    """One logged session: exactly one of resource or event, and its elapsed seconds."""

    resource: PublicDiaryResource | None
    event: PublicDiaryEvent | None
    duration_seconds: int


class PublicDiaryDay(_Read):
    """One Europe/Prague calendar day of the learning diary, as the API derives it."""

    date: datetime.date
    notes: str | None
    sessions: list[PublicDiarySession]
    events: list[PublicDiaryEvent]
    total_seconds: int


class PublicLearningTime(_Read):
    """Logged seconds split by target: roadmap resources, books (resource time) and events."""

    total_seconds: int
    resource_seconds: int
    book_seconds: int
    event_seconds: int


class PublicLearningTotals(PublicLearningTime):
    active_days: int


class PublicLearningWeek(PublicLearningTime):
    """A Monday-start Europe/Prague week."""

    starts_on: datetime.date


class PublicLearningMonth(PublicLearningTime):
    """A Europe/Prague calendar month, such as `2026-03`."""

    month: str


class PublicLearningModule(_Read):
    slug: Slug
    name: str
    total_seconds: int
    resource_seconds: int
    book_seconds: int


class PublicLearningArea(_Read):
    slug: Slug
    name: str
    total_seconds: int
    resource_seconds: int
    book_seconds: int
    modules: list[PublicLearningModule]


class PublicNamed(_Read):
    slug: Slug
    name: str


class PublicLearningResource(_Read):
    """A resource's logged seconds; `book` is the title of the book it links, if any."""

    slug: Slug
    name: str
    type: str
    category: str
    module: PublicNamed
    area: PublicNamed
    book: str | None
    total_seconds: int


class PublicLearningEvent(_Read):
    slug: Slug
    name: str
    kind: EventKind
    starts_on: datetime.date
    ends_on: datetime.date
    total_seconds: int


class PublicLearningStatistics(_Read):
    """The API's learning-time aggregates; the per-day series is not read."""

    totals: PublicLearningTotals
    weeks: list[PublicLearningWeek]
    months: list[PublicLearningMonth]
    areas: list[PublicLearningArea]
    resources: list[PublicLearningResource]
    events: list[PublicLearningEvent]


class PublicBookResource(_Read):
    """The roadmap resource that links a book; `module` and `area` are slugs."""

    slug: Slug
    name: str
    module: Slug
    area: Slug


class PublicBook(_Read):
    """A bookshelf entry; `reading_seconds` is the logged time of its linked resource."""

    slug: Slug
    title: str
    author: str | None
    description: str | None
    pages: int | None
    year: int | None
    started_on: datetime.date | None
    ended_on: datetime.date | None
    summary: str | None
    status: BookStatus
    resource: PublicBookResource | None
    reading_seconds: int


class PublicEvent(_Read):
    """An attended event; `attendance_seconds` is the time logged on it, not its length."""

    slug: Slug
    name: str
    kind: EventKind
    organizer: str | None
    starts_on: datetime.date
    ends_on: datetime.date
    place: str | None
    online: bool
    takeaways: str | None
    topics: list[str]
    attendance_seconds: int


class ContentReader(Protocol):
    """The public reads the agent's tools use."""

    async def read_person(self) -> PublicPerson: ...

    async def read_experiences(self) -> list[PublicExperience]: ...

    async def read_projects(self) -> list[PublicProject]: ...

    async def read_project(self, slug: str) -> PublicProject: ...

    async def read_explorations(self) -> list[PublicExploration]: ...

    async def read_exploration(self, slug: str) -> PublicExploration: ...

    async def read_services(self) -> list[PublicService]: ...

    async def read_education(self) -> list[PublicEducation]: ...

    async def read_technologies(self) -> list[PublicTechnology]: ...

    async def read_current_focus(self) -> list[PublicCurrentFocus]: ...

    async def read_roadmap(self) -> PublicRoadmap: ...

    async def read_roadmap_area(self, area: str) -> PublicRoadmapArea: ...

    async def read_diary(self) -> list[PublicDiaryDay]: ...

    async def read_statistics(self) -> PublicLearningStatistics: ...

    async def read_books(self) -> list[PublicBook]: ...

    async def read_events(self) -> list[PublicEvent]: ...


def _person(person: Person, topics: list[Topic]) -> PublicPerson:
    software, ai = _engineering_focus(topics)
    evidence = person.assistant_evidence
    return PublicPerson(
        id=str(person.id),
        name=person.name,
        headline=person.headline,
        short_bio=person.short_bio,
        long_bio=person.long_bio,
        location=person.location,
        email=person.email,
        links=[PublicLink(label=link.label, url=link.url) for link in person.links],
        availability=person.availability,
        career_started_on=person.career_started_on,
        services_intro=person.services_intro,
        collaboration_steps=[
            PublicStep(title=step.title, description=step.description)
            for step in person.collaboration_steps
        ],
        services_note=person.services_note,
        engineering_focus=software,
        ai_engineering_focus=ai,
        experience_summary=person.experience_summary,
        focus_areas=[
            PublicFocusArea(title=area.title, sentence=area.sentence) for area in person.focus_areas
        ],
        assistant_evidence=(
            PublicAssistantEvidence(
                label=evidence.label,
                status=evidence.status,
                items=[
                    PublicEvidenceItem(value=item.value, label=item.label)
                    for item in evidence.items
                ],
            )
            if evidence is not None
            else None
        ),
    )


def _engineering_focus(topics: list[Topic]) -> tuple[list[str], list[str]]:
    """The software and the AI engineering focus topic names, each in the API's order.

    The generated parser passes an unknown group through as a plain string; it is malformed data.
    """
    software: list[str] = []
    ai: list[str] = []
    for topic in topics:
        if topic.group is None:
            continue
        if not isinstance(topic.group, TopicGroupType0):
            raise ValueError("a topic has an unknown group")
        if topic.group is TopicGroupType0.ENGINEERING_FOCUS:
            software.append(topic.name)
        elif topic.group is TopicGroupType0.AI_ENGINEERING_FOCUS:
            ai.append(topic.name)
    return software, ai


def _card(
    card: ProjectHomepageCardOutput | ExplorationHomepageCardOutput | None,
) -> PublicHomepageCard | None:
    """Only the teaser and tags; the category, facts, link and badge stay out of model input."""
    return None if card is None else PublicHomepageCard(teaser=card.teaser, tags=list(card.tags))


def _status(value: object) -> ExplorationStatus:
    status = str(value)
    for known in get_args(ExplorationStatus):
        if status == known:
            return cast("ExplorationStatus", known)
    raise ValueError("an unknown exploration status")


def _project_summary(project: Project) -> PublicProjectSummary:
    return PublicProjectSummary(
        slug=project.slug,
        name=project.name,
        started_on=project.started_on,
        ended_on=project.ended_on,
    )


def _experience(experience: Experience) -> PublicExperience:
    return PublicExperience(
        id=str(experience.id),
        slug=experience.slug,
        title=experience.title,
        kind=str(experience.kind),
        organization=experience.organization.name,
        started_on=experience.started_on,
        ended_on=experience.ended_on,
        summary=experience.summary,
        responsibilities=list(experience.responsibilities),
        technologies=[technology.name for technology in experience.technologies],
        projects=[_project_summary(project) for project in experience.projects],
    )


def _number(value: float) -> str:
    """A number as JavaScript's `String(value)` writes it: `90`, not `90.0`."""
    return str(int(value)) if float(value).is_integer() else repr(float(value))


def _with_unit(value: float, unit: str | None) -> str:
    return _number(value) if unit is None else f"{_number(value)} {unit}"


def _suffix(value: str | None, before: str, after: str = "") -> str:
    return "" if value is None else f"{before}{value}{after}"


def _planned(value: bool | None) -> str:
    return " (planned)" if value is True else ""


def _own_text(kind: str, props: dict[str, Any]) -> list[str]:
    """The lines of a block's own text, after its common props (`contentBlocksText`'s rules)."""
    if kind in ("markdown", "callout"):
        return [props["text"]]
    if kind == "figure":
        return [props["alt"], props["caption"]]
    if kind == "gallery":
        return [
            line
            for item in props["items"]
            for line in (item["alt"], item.get("caption"))
            if line is not None
        ]
    if kind in ("diagram", "code"):
        source = props["mermaid"] if kind == "diagram" else props["code"]
        caption = props.get("caption")
        return [source] if caption is None else [caption, source]
    if kind == "metrics":
        return [
            f"{item['value']} {item['label']}{_suffix(item.get('detail'), ' (', ')')}"
            for item in props["items"]
        ]
    if kind == "comparison":
        left, right = props["left"], props["right"]

        def side(each: dict[str, Any]) -> str:
            return f"{each['label']}{_suffix(each.get('tag'), ' (', ')')}"

        return [
            f"{side(left)} vs {side(right)}",
            *(
                f"{row['aspect']}: {left['label']}: {row['left']}; {right['label']}: {row['right']}"
                for row in props["rows"]
            ),
        ]
    if kind == "pipeline":
        labels = {step["id"]: step["label"] for step in props["steps"]}
        lines = [
            f"{step['label']}: {step['does']}{_suffix(step.get('output'), ' → ')}"
            for step in props["steps"]
        ]
        example = props.get("example")
        if example is not None:
            lines.append(f"{example['label']}: {example['input']}")
        for scenario in props.get("scenarios") or []:
            lines.append(f"{scenario['label']}: {scenario['input']}")
            lines.extend(
                f"{labels.get(step['stage'], step['stage'])}: {step['verdict']}. {step['text']}"
                for step in scenario["steps"]
            )
            outcome = scenario["outcome"]
            lines.append(f"Outcome: {outcome['verdict']}. {outcome['text']}")
        if props.get("note") is not None:
            lines.append(props["note"])
        return lines
    if kind == "architecture":
        names = {node["id"]: node["label"] for node in props["nodes"]}
        lines = [
            f"{node['label']}{_suffix(node.get('sub'), ' (', ')')}{_planned(node.get('planned'))}"
            f"{_suffix(node.get('eyebrow'), ': ')}{_suffix(node.get('details'), ': ')}"
            for node in props["nodes"]
        ]
        lines.extend(
            f"{names.get(edge['from'], edge['from'])} {'↔' if edge.get('both') is True else '→'} "
            f"{names.get(edge['to'], edge['to'])}{_planned(edge.get('planned'))}"
            f"{_suffix(edge.get('label'), ': ')}"
            for edge in props["edges"]
        )
        lines.extend(f"{path['label']}: {path['caption']}" for path in props.get("paths") or [])
        return lines
    if kind == "chart":
        unit = props.get("unit")
        lines = [
            f"{bar['label']}: {_with_unit(bar['value'], unit)}"
            f"{' (accepted)' if bar.get('accepted') is True else ''}"
            for bar in props["series"]
        ]
        threshold = props.get("threshold")
        if threshold is not None:
            lines.append(f"{threshold['label']}: {_with_unit(threshold['value'], unit)}")
        lines.extend(
            f"{gate['label']}: {gate['threshold']}, {'met' if gate['met'] else 'not met'}"
            for gate in props.get("gates") or []
        )
        if props.get("note") is not None:
            lines.append(props["note"])
        return lines
    return []


def _case_study_blocks(study: CaseStudy | ExplorationCaseStudy) -> tuple[str, ...]:
    """The text of each block of a case study, as search reads it.

    Mirrors `contentBlocksText` in `@sebela/contracts`, held to the same shared cases
    (`text-cases.json`): per block its eyebrow, heading and intro, then the text of its props, one
    per line, blocks a blank line apart (the caller joins them). A case study of Markdown blocks
    reads as the Markdown body it replaced, so the eval fixtures' model input is unchanged.
    """
    texts: list[str] = []
    for block in study.blocks:
        data = block.to_dict()
        props: dict[str, Any] = data["props"]
        common = [props.get(key) for key in ("eyebrow", "heading", "intro")]
        lines = [line for line in common if line is not None]
        texts.append("\n".join([*lines, *_own_text(str(data["type"]), props)]))
    return tuple(texts)


def _project(project: Project) -> PublicProject:
    study = project.case_study
    return PublicProject(
        id=str(project.id),
        slug=project.slug,
        experience=project.experience,
        name=project.name,
        summary=project.summary,
        problem=project.problem,
        work_done=project.work_done,
        result=project.result,
        started_on=project.started_on,
        ended_on=project.ended_on,
        technologies=[technology.name for technology in project.technologies],
        case_study=_case_study(study) if study else None,
        selected_for_homepage=project.selected_for_homepage,
        homepage_position=project.homepage_position,
        homepage_card=_card(project.homepage_card),
    )


def _case_study(study: CaseStudy | ExplorationCaseStudy) -> PublicCaseStudy:
    blocks = _case_study_blocks(study)
    return PublicCaseStudy(role=study.role, body="\n\n".join(blocks), blocks=blocks)


def _exploration(exploration: Exploration) -> PublicExploration:
    study = exploration.case_study
    return PublicExploration(
        id=str(exploration.id),
        slug=exploration.slug,
        name=exploration.name,
        summary=exploration.summary,
        status=_status(exploration.status),
        concepts=list(exploration.concepts),
        started_on=exploration.started_on,
        ended_on=exploration.ended_on,
        technologies=[technology.name for technology in exploration.technologies],
        topics=[topic.name for topic in exploration.topics],
        case_study=_case_study(study) if study else None,
        selected_for_homepage=exploration.selected_for_homepage,
        homepage_position=exploration.homepage_position,
        homepage_card=_card(exploration.homepage_card),
    )


def _service(service: Service) -> PublicService:
    evidence: list[PublicServiceEvidence] = []
    for item in service.evidence:
        if isinstance(item, ServiceProjectEvidence):
            project = item.project
            evidence.append(
                PublicServiceEvidence(
                    kind="project",
                    slug=project.slug,
                    name=project.name,
                    summary=project.summary,
                    status=None,
                )
            )
        elif isinstance(item, ServiceExplorationEvidence):
            exploration = item.exploration
            evidence.append(
                PublicServiceEvidence(
                    kind="exploration",
                    slug=exploration.slug,
                    name=exploration.name,
                    summary=exploration.summary,
                    status=_status(exploration.status),
                )
            )
    return PublicService(
        id=str(service.id),
        slug=service.slug,
        name=service.name,
        summary=service.summary,
        audience=service.audience,
        deliverable=service.deliverable,
        evidence=evidence,
    )


def _education(education: Education) -> PublicEducation:
    return PublicEducation(
        id=str(education.id),
        slug=education.slug,
        kind=str(education.kind),
        title=education.title,
        institution=education.institution,
        started_on=education.started_on,
        ended_on=education.ended_on,
        description=education.description,
    )


def _technology(technology: Technology) -> PublicTechnology:
    return PublicTechnology.model_validate(
        {
            "id": str(technology.id),
            "slug": technology.slug,
            "name": technology.name,
            "tier": str(technology.tier),
            "group": None if technology.group is None else str(technology.group),
        }
    )


def _focus(focus: CurrentFocus) -> PublicCurrentFocus:
    project = focus.project
    return PublicCurrentFocus(
        slug=focus.slug,
        title=focus.title,
        description=focus.description,
        project=PublicFocusProject(
            slug=project.slug, name=project.name, experience=project.experience
        )
        if project
        else None,
        topics=[topic.name for topic in focus.topics],
    )


def _progress(progress: RoadmapProgress) -> PublicProgress:
    return PublicProgress.model_validate(
        {
            "completed": progress.completed,
            "total": progress.total,
            "status": str(progress.status),
            "estimated_minutes": progress.estimated_minutes,
        }
    )


def _resource(resource: RoadmapTreeResource) -> PublicRoadmapResource:
    return PublicRoadmapResource.model_validate(
        {
            "slug": resource.slug,
            "name": resource.name,
            "description": resource.description,
            "type": str(resource.type_),
            "status": str(resource.status),
            "estimated_minutes": resource.estimated_minutes,
            "book": resource.book,
            "topics": [topic.name for topic in resource.topics],
        }
    )


def _module(module: RoadmapTreeModule) -> PublicRoadmapModule:
    return PublicRoadmapModule(
        slug=module.slug,
        name=module.name,
        description=module.description,
        progress=_progress(module.progress),
        resources=[_resource(resource) for resource in module.resources],
    )


def _area(area: RoadmapTreeArea) -> PublicRoadmapArea:
    return PublicRoadmapArea(
        slug=area.slug,
        name=area.name,
        description=area.description,
        progress=_progress(area.progress),
        modules=[_module(module) for module in area.modules],
    )


def _roadmap(roadmap: Roadmap) -> PublicRoadmap:
    summary = roadmap.summary
    return PublicRoadmap(
        summary=PublicRoadmapSummary(
            area_count=summary.area_count,
            module_count=summary.module_count,
            resource_count=summary.resource_count,
            completed=summary.completed,
            total=summary.total,
            estimated_minutes=summary.estimated_minutes,
        ),
        areas=[_area(area) for area in roadmap.areas],
    )


def _diary_event(event: DiaryEvent) -> PublicDiaryEvent:
    return PublicDiaryEvent.model_validate(
        {
            "slug": event.slug,
            "name": event.name,
            "kind": str(event.kind),
            "starts_on": event.starts_on,
            "ends_on": event.ends_on,
        }
    )


#: The names of the roadmap's areas and modules by slug, as a diary session names them.
_Names = tuple[dict[str, str], dict[str, str]]


def _roadmap_names(roadmap: Roadmap) -> _Names:
    areas = {area.slug: area.name for area in roadmap.areas}
    modules = {module.slug: module.name for area in roadmap.areas for module in area.modules}
    return areas, modules


def _diary_resource(resource: DiaryResource, names: _Names) -> PublicDiaryResource:
    """The resource with its module's and area's names; one missing from the tree is malformed."""
    areas, modules = names
    if resource.module not in modules or resource.area not in areas:
        raise ValueError("a diary resource outside the roadmap")
    return PublicDiaryResource(
        slug=resource.slug,
        name=resource.name,
        type=str(resource.type_),
        module_name=modules[resource.module],
        area_name=areas[resource.area],
    )


def _diary_day(day: DiaryDay, names: _Names) -> PublicDiaryDay:
    return PublicDiaryDay(
        date=day.date,
        notes=day.notes,
        sessions=[
            PublicDiarySession(
                resource=_diary_resource(entry.resource, names) if entry.resource else None,
                event=_diary_event(entry.event) if entry.event else None,
                duration_seconds=entry.duration_seconds,
            )
            for entry in day.entries
        ],
        events=[_diary_event(event) for event in day.events],
        total_seconds=day.total_seconds,
    )


def _time(value: Any) -> dict[str, int]:
    return {
        "total_seconds": value.total_seconds,
        "resource_seconds": value.resource_seconds,
        "book_seconds": value.book_seconds,
        "event_seconds": value.event_seconds,
    }


def _learning_area(area: LearningTimeArea) -> PublicLearningArea:
    return PublicLearningArea(
        slug=area.slug,
        name=area.name,
        total_seconds=area.total_seconds,
        resource_seconds=area.resource_seconds,
        book_seconds=area.book_seconds,
        modules=[
            PublicLearningModule(
                slug=module.slug,
                name=module.name,
                total_seconds=module.total_seconds,
                resource_seconds=module.resource_seconds,
                book_seconds=module.book_seconds,
            )
            for module in area.modules
        ],
    )


def _learning_resource(resource: LearningTimeResource) -> PublicLearningResource:
    return PublicLearningResource(
        slug=resource.slug,
        name=resource.name,
        type=str(resource.type_),
        category=str(resource.category),
        module=PublicNamed(slug=resource.module.slug, name=resource.module.name),
        area=PublicNamed(slug=resource.area.slug, name=resource.area.name),
        book=resource.book.title if resource.book else None,
        total_seconds=resource.total_seconds,
    )


def _learning_event(event: LearningTimeEvent) -> PublicLearningEvent:
    return PublicLearningEvent.model_validate(
        {
            "slug": event.slug,
            "name": event.name,
            "kind": str(event.kind),
            "starts_on": event.starts_on,
            "ends_on": event.ends_on,
            "total_seconds": event.total_seconds,
        }
    )


def _statistics(statistics: RoadmapStatistics) -> PublicLearningStatistics:
    totals = statistics.totals
    return PublicLearningStatistics(
        totals=PublicLearningTotals(**_time(totals), active_days=totals.active_days),
        weeks=[
            PublicLearningWeek(starts_on=week.starts_on, **_time(week)) for week in statistics.weeks
        ],
        months=[
            PublicLearningMonth(month=month.month, **_time(month)) for month in statistics.months
        ],
        areas=[_learning_area(area) for area in statistics.areas],
        resources=[_learning_resource(resource) for resource in statistics.resources],
        events=[_learning_event(event) for event in statistics.events],
    )


def _book(book: RoadmapBook) -> PublicBook:
    resource = book.resource
    return PublicBook.model_validate(
        {
            "slug": book.slug,
            "title": book.title,
            "author": book.author,
            "description": book.description,
            "pages": book.pages,
            "year": book.year,
            "started_on": book.started_on,
            "ended_on": book.ended_on,
            "summary": book.summary,
            "status": str(book.status),
            "resource": PublicBookResource(
                slug=resource.slug, name=resource.name, module=resource.module, area=resource.area
            )
            if resource
            else None,
            "reading_seconds": book.reading_seconds,
        }
    )


def _event(event: RoadmapEvent) -> PublicEvent:
    return PublicEvent.model_validate(
        {
            "slug": event.slug,
            "name": event.name,
            "kind": str(event.kind),
            "organizer": event.organizer,
            "starts_on": event.starts_on,
            "ends_on": event.ends_on,
            "place": event.place,
            "online": event.online,
            "takeaways": event.takeaways,
            "topics": [topic.name for topic in event.topics],
            "attendance_seconds": event.attendance_seconds,
        }
    )


class ApiContentReader:
    """Reads public content from the API at `base_url`. Use it as an async context manager."""

    def __init__(
        self, base_url: str, *, transport: httpx2.AsyncBaseTransport | None = None
    ) -> None:
        if urlsplit(base_url).scheme not in ("http", "https"):
            raise ValueError("the content API URL must be an http or https URL")
        self._http = httpx2.AsyncClient(
            base_url=base_url, timeout=READ_TIMEOUT_S, transport=transport, follow_redirects=False
        )
        self._client = Client(base_url=base_url).set_async_httpx_client(self._http)

    async def __aenter__(self) -> Self:
        return self

    async def __aexit__(
        self,
        exc_type: type[BaseException] | None,
        exc: BaseException | None,
        traceback: TracebackType | None,
    ) -> None:
        await self._http.aclose()

    async def read_person(self) -> PublicPerson:
        person = await self._fetch(get_person.asyncio_detailed(client=self._client), Person)
        topics = await self._fetch(list_topics.asyncio_detailed(client=self._client), list)
        return self._map(lambda value: _person(value, topics), person)

    async def read_experiences(self) -> list[PublicExperience]:
        items = await self._fetch(list_experiences.asyncio_detailed(client=self._client), list)
        return self._map(lambda rows: [_experience(row) for row in rows], items)

    async def read_projects(self) -> list[PublicProject]:
        items = await self._fetch(list_projects.asyncio_detailed(client=self._client), list)
        return self._map(lambda rows: [_project(row) for row in rows], items)

    async def read_project(self, slug: str) -> PublicProject:
        if not valid_slug(slug):
            raise ValueError("the project slug is not a valid slug")
        project = await self._fetch(
            get_project.asyncio_detailed(slug, client=self._client), Project, found=True
        )
        return self._map(_project, project)

    async def read_explorations(self) -> list[PublicExploration]:
        items = await self._fetch(list_explorations.asyncio_detailed(client=self._client), list)
        return self._map(lambda rows: [_exploration(row) for row in rows], items)

    async def read_exploration(self, slug: str) -> PublicExploration:
        if not valid_slug(slug):
            raise ValueError("the exploration slug is not a valid slug")
        exploration = await self._fetch(
            get_exploration.asyncio_detailed(slug, client=self._client), Exploration, found=True
        )
        return self._map(_exploration, exploration)

    async def read_services(self) -> list[PublicService]:
        items = await self._fetch(list_services.asyncio_detailed(client=self._client), list)
        return self._map(lambda rows: [_service(row) for row in rows], items)

    async def read_education(self) -> list[PublicEducation]:
        items = await self._fetch(list_education.asyncio_detailed(client=self._client), list)
        return self._map(lambda rows: [_education(row) for row in rows], items)

    async def read_technologies(self) -> list[PublicTechnology]:
        items = await self._fetch(list_technologies.asyncio_detailed(client=self._client), list)
        return self._map(lambda rows: [_technology(row) for row in rows], items)

    async def read_current_focus(self) -> list[PublicCurrentFocus]:
        items = await self._fetch(list_current_focus.asyncio_detailed(client=self._client), list)
        return self._map(lambda rows: [_focus(row) for row in rows], items)

    async def read_roadmap(self) -> PublicRoadmap:
        roadmap = await self._fetch(get_roadmap.asyncio_detailed(client=self._client), Roadmap)
        return self._map(_roadmap, roadmap)

    async def read_roadmap_area(self, area: str) -> PublicRoadmapArea:
        if not valid_slug(area):
            raise ValueError("the roadmap area slug is not a valid slug")
        detail = await self._fetch(
            get_roadmap_area_detail.asyncio_detailed(area, client=self._client),
            RoadmapAreaDetail,
            found=True,
        )
        return self._map(_area, detail.area)

    async def read_diary(self) -> list[PublicDiaryDay]:
        diary = await self._fetch(get_roadmap_diary.asyncio_detailed(client=self._client), Diary)
        roadmap = await self._fetch(get_roadmap.asyncio_detailed(client=self._client), Roadmap)
        names = self._map(_roadmap_names, roadmap)
        return self._map(lambda value: [_diary_day(day, names) for day in value.days], diary)

    async def read_statistics(self) -> PublicLearningStatistics:
        statistics = await self._fetch(
            get_roadmap_statistics.asyncio_detailed(client=self._client), RoadmapStatistics
        )
        return self._map(_statistics, statistics)

    async def read_books(self) -> list[PublicBook]:
        items = await self._fetch(list_roadmap_books.asyncio_detailed(client=self._client), list)
        return self._map(lambda rows: [_book(row) for row in rows], items)

    async def read_events(self) -> list[PublicEvent]:
        items = await self._fetch(list_roadmap_events.asyncio_detailed(client=self._client), list)
        return self._map(lambda rows: [_event(row) for row in rows], items)

    @staticmethod
    async def _fetch[T](
        request: Awaitable[Response[Any]], expected: type[T], *, found: bool = False
    ) -> T:
        """The parsed 200 body; with `found`, a 404 is `ContentNotFoundError`."""
        try:
            response = await request
        except (httpx2.HTTPError, KeyError, TypeError, ValueError, AttributeError) as error:
            raise ContentUnavailableError("the public content could not be read") from error
        if found and response.status_code == 404:
            raise ContentNotFoundError("the public record does not exist")
        if response.status_code != 200 or not isinstance(response.parsed, expected):
            raise ContentUnavailableError("the public content could not be read")
        return response.parsed

    @staticmethod
    def _map[S, T](mapping: Callable[[S], T], value: S) -> T:
        try:
            return mapping(value)
        except (ValueError, AttributeError, TypeError) as error:
            raise ContentUnavailableError("the public content is malformed") from error
