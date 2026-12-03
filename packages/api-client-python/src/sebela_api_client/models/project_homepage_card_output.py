from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, Self, TypeVar, cast

from attrs import define as _attrs_define

if TYPE_CHECKING:
    from ..models.homepage_card_fact import HomepageCardFact
    from ..models.homepage_card_link import HomepageCardLink


T = TypeVar("T", bound="ProjectHomepageCardOutput")


@_attrs_define
class ProjectHomepageCardOutput:
    """How the project shows in the homepage's Selected work. Sent as a whole: a written card replaces the stored one and
    `null` removes it. Without a card the homepage shows the first sentence of an exploration's summary or a project's
    problem, and an exploration's topics.

        Attributes:
            category (str): A short category shown above the name, for example `Applied AI · Open Source`.
            teaser (str): One or two plain-text sentences under the name; no Markdown.
            tags (list[str]): One to five plain labels shown as chips, in their intended order. They are not topics.
            facts (list[HomepageCardFact]): Up to three label–value facts; omitted means none.
            link (HomepageCardLink | None): An external link shown beside the case-study link, `https` only; omitted or
                `null` means none.
            badge (None | str): A short claim shown under the name before the period, for example `In production`. Only a
                project carries one, and it must be true of the project.
    """

    category: str
    teaser: str
    tags: list[str]
    facts: list[HomepageCardFact]
    link: HomepageCardLink | None
    badge: None | str

    def to_dict(self) -> dict[str, Any]:
        from ..models.homepage_card_link import HomepageCardLink

        category = self.category

        teaser = self.teaser

        tags = self.tags

        facts = []
        for facts_item_data in self.facts:
            facts_item = facts_item_data.to_dict()
            facts.append(facts_item)

        link: dict[str, Any] | None
        if isinstance(self.link, HomepageCardLink):
            link = self.link.to_dict()
        else:
            link = self.link

        badge: None | str
        badge = self.badge

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "category": category,
                "teaser": teaser,
                "tags": tags,
                "facts": facts,
                "link": link,
                "badge": badge,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        from ..models.homepage_card_fact import HomepageCardFact
        from ..models.homepage_card_link import HomepageCardLink

        d = dict(src_dict)
        category = d.pop("category")

        teaser = d.pop("teaser")

        tags = cast(list[str], d.pop("tags"))

        facts = []
        _facts = d.pop("facts")
        for facts_item_data in _facts:
            facts_item = HomepageCardFact.from_dict(facts_item_data)

            facts.append(facts_item)

        def _parse_link(data: object) -> HomepageCardLink | None:
            if data is None:
                return data
            try:
                if not isinstance(data, dict):
                    raise TypeError()
                link_type_0 = HomepageCardLink.from_dict(data)

                return link_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(HomepageCardLink | None, data)

        link = _parse_link(d.pop("link"))

        def _parse_badge(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        badge = _parse_badge(d.pop("badge"))

        project_homepage_card_output = cls(
            category=category,
            teaser=teaser,
            tags=tags,
            facts=facts,
            link=link,
            badge=badge,
        )

        return project_homepage_card_output
