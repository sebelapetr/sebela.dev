from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, Self, TypeVar, cast

from attrs import define as _attrs_define

from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.homepage_card_fact import HomepageCardFact
    from ..models.homepage_card_link import HomepageCardLink


T = TypeVar("T", bound="ProjectHomepageCard")


@_attrs_define
class ProjectHomepageCard:
    """How the project shows in the homepage's Selected work. Sent as a whole: a written card replaces the stored one and
    `null` removes it. Without a card the homepage shows the first sentence of an exploration's summary or a project's
    problem, and an exploration's topics.

        Attributes:
            category (str): A short category shown above the name, for example `Applied AI · Open Source`.
            teaser (str): One or two plain-text sentences under the name; no Markdown.
            tags (list[str]): One to five plain labels shown as chips, in their intended order. They are not topics.
            facts (list[HomepageCardFact] | Unset): Up to three label–value facts; omitted means none.
            link (HomepageCardLink | None | Unset): An external link shown beside the case-study link, `https` only; omitted
                or `null` means none.
            badge (None | str | Unset): A short claim shown under the name before the period, for example `In production`.
                Only a project carries one, and it must be true of the project.
    """

    category: str
    teaser: str
    tags: list[str]
    facts: list[HomepageCardFact] | Unset = UNSET
    link: HomepageCardLink | None | Unset = UNSET
    badge: None | str | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        from ..models.homepage_card_link import HomepageCardLink

        category = self.category

        teaser = self.teaser

        tags = self.tags

        facts: list[dict[str, Any]] | Unset = UNSET
        if not isinstance(self.facts, Unset):
            facts = []
            for facts_item_data in self.facts:
                facts_item = facts_item_data.to_dict()
                facts.append(facts_item)

        link: dict[str, Any] | None | Unset
        if isinstance(self.link, Unset):
            link = UNSET
        elif isinstance(self.link, HomepageCardLink):
            link = self.link.to_dict()
        else:
            link = self.link

        badge: None | str | Unset
        if isinstance(self.badge, Unset):
            badge = UNSET
        else:
            badge = self.badge

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "category": category,
                "teaser": teaser,
                "tags": tags,
            }
        )
        if facts is not UNSET:
            field_dict["facts"] = facts
        if link is not UNSET:
            field_dict["link"] = link
        if badge is not UNSET:
            field_dict["badge"] = badge

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        from ..models.homepage_card_fact import HomepageCardFact
        from ..models.homepage_card_link import HomepageCardLink

        d = dict(src_dict)
        category = d.pop("category")

        teaser = d.pop("teaser")

        tags = cast(list[str], d.pop("tags"))

        _facts = d.pop("facts", UNSET)
        facts: list[HomepageCardFact] | Unset = UNSET
        if _facts is not UNSET:
            facts = []
            for facts_item_data in _facts:
                facts_item = HomepageCardFact.from_dict(facts_item_data)

                facts.append(facts_item)

        def _parse_link(data: object) -> HomepageCardLink | None | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, dict):
                    raise TypeError()
                link_type_0 = HomepageCardLink.from_dict(data)

                return link_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(HomepageCardLink | None | Unset, data)

        link = _parse_link(d.pop("link", UNSET))

        def _parse_badge(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        badge = _parse_badge(d.pop("badge", UNSET))

        project_homepage_card = cls(
            category=category,
            teaser=teaser,
            tags=tags,
            facts=facts,
            link=link,
            badge=badge,
        )

        return project_homepage_card
