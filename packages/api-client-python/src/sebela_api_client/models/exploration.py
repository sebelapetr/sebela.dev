from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, Self, TypeVar, cast
from uuid import UUID

from attrs import define as _attrs_define

from ..models.exploration_status import ExplorationStatus

if TYPE_CHECKING:
    from ..models.exploration_case_study import ExplorationCaseStudy
    from ..models.technology import Technology
    from ..models.topic import Topic


T = TypeVar("T", bound="Exploration")


@_attrs_define
class Exploration:
    """
    Attributes:
        id (UUID):
        slug (str): The stable, unique address of the record, for example `northwind-freight`.
        name (str):
        summary (str): Markdown.
        status (ExplorationStatus): How far the exploration got: `built` (it exists and runs), `tested` (it was tried
            out) or `designed` (it exists only as a design). Returned exactly as stored.
        concepts (list[str]): Plain-text concepts the exploration covers, in their intended order.
        started_on (datetime.date): The first day of the exploration, an ISO date.
        ended_on (datetime.date | None): The last day of the exploration, an ISO date; `null` marks an ongoing one.
        position (int): Ascending order in the list; ties are ordered by slug.
        selected_for_homepage (bool): Whether the exploration is shown in the homepage's Selected work beside the
            selected projects. Only a `built` or `tested` exploration can be selected; a designed one is refused, so
            unselect it before or while its status becomes `designed`.
        homepage_position (int | None): Ascending place in the homepage's Selected work, shared by projects and
            explorations. `null` puts the record after the ordered ones: projects in their list order, then explorations in
            theirs. Ignored while the record is not selected for the homepage.
        technologies (list[Technology]): The linked technologies, in their intended order.
        topics (list[Topic]): The linked topics, in their intended order.
        case_study (ExplorationCaseStudy | None): The long-form case study of the exploration, or `null` while it has
            none. It is written at `/v1/explorations/{slug}/case-study`, never in an exploration body.
        created_at (datetime.datetime):
        updated_at (datetime.datetime):
    """

    id: UUID
    slug: str
    name: str
    summary: str
    status: ExplorationStatus
    concepts: list[str]
    started_on: datetime.date
    ended_on: datetime.date | None
    position: int
    selected_for_homepage: bool
    homepage_position: int | None
    technologies: list[Technology]
    topics: list[Topic]
    case_study: ExplorationCaseStudy | None
    created_at: datetime.datetime
    updated_at: datetime.datetime

    def to_dict(self) -> dict[str, Any]:
        from ..models.exploration_case_study import ExplorationCaseStudy

        id = str(self.id)

        slug = self.slug

        name = self.name

        summary = self.summary

        status = self.status.value

        concepts = self.concepts

        started_on = self.started_on.isoformat()

        ended_on: None | str
        if isinstance(self.ended_on, datetime.date):
            ended_on = self.ended_on.isoformat()
        else:
            ended_on = self.ended_on

        position = self.position

        selected_for_homepage = self.selected_for_homepage

        homepage_position: int | None
        homepage_position = self.homepage_position

        technologies = []
        for technologies_item_data in self.technologies:
            technologies_item = technologies_item_data.to_dict()
            technologies.append(technologies_item)

        topics = []
        for topics_item_data in self.topics:
            topics_item = topics_item_data.to_dict()
            topics.append(topics_item)

        case_study: dict[str, Any] | None
        if isinstance(self.case_study, ExplorationCaseStudy):
            case_study = self.case_study.to_dict()
        else:
            case_study = self.case_study

        created_at = self.created_at.isoformat()

        updated_at = self.updated_at.isoformat()

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "id": id,
                "slug": slug,
                "name": name,
                "summary": summary,
                "status": status,
                "concepts": concepts,
                "startedOn": started_on,
                "endedOn": ended_on,
                "position": position,
                "selectedForHomepage": selected_for_homepage,
                "homepagePosition": homepage_position,
                "technologies": technologies,
                "topics": topics,
                "caseStudy": case_study,
                "createdAt": created_at,
                "updatedAt": updated_at,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        from ..models.exploration_case_study import ExplorationCaseStudy
        from ..models.technology import Technology
        from ..models.topic import Topic

        d = dict(src_dict)
        id = UUID(d.pop("id"))

        slug = d.pop("slug")

        name = d.pop("name")

        summary = d.pop("summary")

        status = ExplorationStatus(d.pop("status"))

        concepts = cast(list[str], d.pop("concepts"))

        started_on = datetime.date.fromisoformat(d.pop("startedOn"))

        def _parse_ended_on(data: object) -> datetime.date | None:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                ended_on_type_0 = datetime.date.fromisoformat(data)

                return ended_on_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.date | None, data)

        ended_on = _parse_ended_on(d.pop("endedOn"))

        position = d.pop("position")

        selected_for_homepage = d.pop("selectedForHomepage")

        def _parse_homepage_position(data: object) -> int | None:
            if data is None:
                return data
            return cast(int | None, data)

        homepage_position = _parse_homepage_position(d.pop("homepagePosition"))

        technologies = []
        _technologies = d.pop("technologies")
        for technologies_item_data in _technologies:
            technologies_item = Technology.from_dict(technologies_item_data)

            technologies.append(technologies_item)

        topics = []
        _topics = d.pop("topics")
        for topics_item_data in _topics:
            topics_item = Topic.from_dict(topics_item_data)

            topics.append(topics_item)

        def _parse_case_study(data: object) -> ExplorationCaseStudy | None:
            if data is None:
                return data
            try:
                if not isinstance(data, dict):
                    raise TypeError()
                case_study_type_0 = ExplorationCaseStudy.from_dict(data)

                return case_study_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(ExplorationCaseStudy | None, data)

        case_study = _parse_case_study(d.pop("caseStudy"))

        created_at = datetime.datetime.fromisoformat(d.pop("createdAt"))

        updated_at = datetime.datetime.fromisoformat(d.pop("updatedAt"))

        exploration = cls(
            id=id,
            slug=slug,
            name=name,
            summary=summary,
            status=status,
            concepts=concepts,
            started_on=started_on,
            ended_on=ended_on,
            position=position,
            selected_for_homepage=selected_for_homepage,
            homepage_position=homepage_position,
            technologies=technologies,
            topics=topics,
            case_study=case_study,
            created_at=created_at,
            updated_at=updated_at,
        )

        return exploration
