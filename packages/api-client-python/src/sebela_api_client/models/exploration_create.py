from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, Self, TypeVar, cast
from uuid import UUID

from attrs import define as _attrs_define

from ..models.exploration_create_status import ExplorationCreateStatus
from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.exploration_homepage_card import ExplorationHomepageCard


T = TypeVar("T", bound="ExplorationCreate")


@_attrs_define
class ExplorationCreate:
    """
    Attributes:
        slug (str): The stable, unique address of the record, for example `northwind-freight`.
        name (str):
        summary (str): Markdown.
        status (ExplorationCreateStatus): How far the exploration got: `built` (it exists and runs), `tested` (it was
            tried out) or `designed` (it exists only as a design). Returned exactly as stored.
        started_on (datetime.date): The first day of the exploration, an ISO date.
        position (int): Ascending order in the list; ties are ordered by slug.
        concepts (list[str] | Unset): Plain-text concepts the exploration covers, in their intended order.
        ended_on (datetime.date | None | Unset): The last day of the exploration, an ISO date; `null` marks an ongoing
            one.
        selected_for_homepage (bool | Unset): Whether the exploration is shown in the homepage's Selected work beside
            the selected projects. Only a `built` or `tested` exploration can be selected; a designed one is refused, so
            unselect it before or while its status becomes `designed`. Default: False.
        homepage_position (int | None | Unset): Ascending place in the homepage's Selected work, shared by projects and
            explorations. `null` puts the record after the ordered ones: projects in their list order, then explorations in
            theirs. Ignored while the record is not selected for the homepage.
        cover_id (None | Unset | UUID): The identifier of the exploration's cover, an uploaded image shown on its
            homepage card and at the top of its case study.
        cover_dark_id (None | Unset | UUID): The identifier of the cover's dark-theme variant, an uploaded image; `null`
            shows the cover in both themes.
        homepage_card (ExplorationHomepageCard | None | Unset):
        technologies (list[str] | Unset): Slugs of existing technologies, each once, in their intended order. On an
            update the list replaces every link; an omitted list leaves the links unchanged.
        topics (list[str] | Unset): Slugs of existing topics, each once, in their intended order. On an update the list
            replaces every link; an omitted list leaves the links unchanged.
    """

    slug: str
    name: str
    summary: str
    status: ExplorationCreateStatus
    started_on: datetime.date
    position: int
    concepts: list[str] | Unset = UNSET
    ended_on: datetime.date | None | Unset = UNSET
    selected_for_homepage: bool | Unset = False
    homepage_position: int | None | Unset = UNSET
    cover_id: None | Unset | UUID = UNSET
    cover_dark_id: None | Unset | UUID = UNSET
    homepage_card: ExplorationHomepageCard | None | Unset = UNSET
    technologies: list[str] | Unset = UNSET
    topics: list[str] | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        from ..models.exploration_homepage_card import ExplorationHomepageCard

        slug = self.slug

        name = self.name

        summary = self.summary

        status = self.status.value

        started_on = self.started_on.isoformat()

        position = self.position

        concepts: list[str] | Unset = UNSET
        if not isinstance(self.concepts, Unset):
            concepts = self.concepts

        ended_on: None | str | Unset
        if isinstance(self.ended_on, Unset):
            ended_on = UNSET
        elif isinstance(self.ended_on, datetime.date):
            ended_on = self.ended_on.isoformat()
        else:
            ended_on = self.ended_on

        selected_for_homepage = self.selected_for_homepage

        homepage_position: int | None | Unset
        if isinstance(self.homepage_position, Unset):
            homepage_position = UNSET
        else:
            homepage_position = self.homepage_position

        cover_id: None | str | Unset
        if isinstance(self.cover_id, Unset):
            cover_id = UNSET
        elif isinstance(self.cover_id, UUID):
            cover_id = str(self.cover_id)
        else:
            cover_id = self.cover_id

        cover_dark_id: None | str | Unset
        if isinstance(self.cover_dark_id, Unset):
            cover_dark_id = UNSET
        elif isinstance(self.cover_dark_id, UUID):
            cover_dark_id = str(self.cover_dark_id)
        else:
            cover_dark_id = self.cover_dark_id

        homepage_card: dict[str, Any] | None | Unset
        if isinstance(self.homepage_card, Unset):
            homepage_card = UNSET
        elif isinstance(self.homepage_card, ExplorationHomepageCard):
            homepage_card = self.homepage_card.to_dict()
        else:
            homepage_card = self.homepage_card

        technologies: list[str] | Unset = UNSET
        if not isinstance(self.technologies, Unset):
            technologies = self.technologies

        topics: list[str] | Unset = UNSET
        if not isinstance(self.topics, Unset):
            topics = self.topics

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "slug": slug,
                "name": name,
                "summary": summary,
                "status": status,
                "startedOn": started_on,
                "position": position,
            }
        )
        if concepts is not UNSET:
            field_dict["concepts"] = concepts
        if ended_on is not UNSET:
            field_dict["endedOn"] = ended_on
        if selected_for_homepage is not UNSET:
            field_dict["selectedForHomepage"] = selected_for_homepage
        if homepage_position is not UNSET:
            field_dict["homepagePosition"] = homepage_position
        if cover_id is not UNSET:
            field_dict["coverId"] = cover_id
        if cover_dark_id is not UNSET:
            field_dict["coverDarkId"] = cover_dark_id
        if homepage_card is not UNSET:
            field_dict["homepageCard"] = homepage_card
        if technologies is not UNSET:
            field_dict["technologies"] = technologies
        if topics is not UNSET:
            field_dict["topics"] = topics

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        from ..models.exploration_homepage_card import ExplorationHomepageCard

        d = dict(src_dict)
        slug = d.pop("slug")

        name = d.pop("name")

        summary = d.pop("summary")

        status = ExplorationCreateStatus(d.pop("status"))

        started_on = datetime.date.fromisoformat(d.pop("startedOn"))

        position = d.pop("position")

        concepts = cast(list[str], d.pop("concepts", UNSET))

        def _parse_ended_on(data: object) -> datetime.date | None | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                ended_on_type_0 = datetime.date.fromisoformat(data)

                return ended_on_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(datetime.date | None | Unset, data)

        ended_on = _parse_ended_on(d.pop("endedOn", UNSET))

        selected_for_homepage = d.pop("selectedForHomepage", UNSET)

        def _parse_homepage_position(data: object) -> int | None | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(int | None | Unset, data)

        homepage_position = _parse_homepage_position(d.pop("homepagePosition", UNSET))

        def _parse_cover_id(data: object) -> None | Unset | UUID:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                cover_id_type_0 = UUID(data)

                return cover_id_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | Unset | UUID, data)

        cover_id = _parse_cover_id(d.pop("coverId", UNSET))

        def _parse_cover_dark_id(data: object) -> None | Unset | UUID:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                cover_dark_id_type_0 = UUID(data)

                return cover_dark_id_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | Unset | UUID, data)

        cover_dark_id = _parse_cover_dark_id(d.pop("coverDarkId", UNSET))

        def _parse_homepage_card(
            data: object,
        ) -> ExplorationHomepageCard | None | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, dict):
                    raise TypeError()
                homepage_card_type_0 = ExplorationHomepageCard.from_dict(data)

                return homepage_card_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(ExplorationHomepageCard | None | Unset, data)

        homepage_card = _parse_homepage_card(d.pop("homepageCard", UNSET))

        technologies = cast(list[str], d.pop("technologies", UNSET))

        topics = cast(list[str], d.pop("topics", UNSET))

        exploration_create = cls(
            slug=slug,
            name=name,
            summary=summary,
            status=status,
            started_on=started_on,
            position=position,
            concepts=concepts,
            ended_on=ended_on,
            selected_for_homepage=selected_for_homepage,
            homepage_position=homepage_position,
            cover_id=cover_id,
            cover_dark_id=cover_dark_id,
            homepage_card=homepage_card,
            technologies=technologies,
            topics=topics,
        )

        return exploration_create
