from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar, cast

from attrs import define as _attrs_define

from ..models.topic_create_group_type_0 import TopicCreateGroupType0
from ..types import UNSET, Unset

T = TypeVar("T", bound="TopicCreate")


@_attrs_define
class TopicCreate:
    """
    Attributes:
        slug (str): The stable, unique address of the record, for example `northwind-freight`.
        name (str):
        position (int): Ascending order in the list; ties are ordered by slug.
        group (None | TopicCreateGroupType0 | Unset): `engineering_focus` lists the topic in the software engineering
            focus and `ai_engineering_focus` in the AI engineering focus of the profile, in position order; `null` leaves it
            out of both.
    """

    slug: str
    name: str
    position: int
    group: None | TopicCreateGroupType0 | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        slug = self.slug

        name = self.name

        position = self.position

        group: None | str | Unset
        if isinstance(self.group, Unset):
            group = UNSET
        elif isinstance(self.group, TopicCreateGroupType0):
            group = self.group.value
        else:
            group = self.group

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "slug": slug,
                "name": name,
                "position": position,
            }
        )
        if group is not UNSET:
            field_dict["group"] = group

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        slug = d.pop("slug")

        name = d.pop("name")

        position = d.pop("position")

        def _parse_group(data: object) -> None | TopicCreateGroupType0 | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                group_type_0 = TopicCreateGroupType0(data)

                return group_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | TopicCreateGroupType0 | Unset, data)

        group = _parse_group(d.pop("group", UNSET))

        topic_create = cls(
            slug=slug,
            name=name,
            position=position,
            group=group,
        )

        return topic_create
