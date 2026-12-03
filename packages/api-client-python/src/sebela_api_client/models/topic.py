from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, Self, TypeVar, cast
from uuid import UUID

from attrs import define as _attrs_define

from ..models.topic_group_type_0 import TopicGroupType0

T = TypeVar("T", bound="Topic")


@_attrs_define
class Topic:
    """
    Attributes:
        id (UUID):
        slug (str): The stable, unique address of the record, for example `northwind-freight`.
        name (str):
        position (int): Ascending order in the list; ties are ordered by slug.
        group (None | TopicGroupType0): `engineering_focus` lists the topic in the software engineering focus and
            `ai_engineering_focus` in the AI engineering focus of the profile, in position order; `null` leaves it out of
            both.
        created_at (datetime.datetime):
        updated_at (datetime.datetime):
    """

    id: UUID
    slug: str
    name: str
    position: int
    group: None | TopicGroupType0
    created_at: datetime.datetime
    updated_at: datetime.datetime

    def to_dict(self) -> dict[str, Any]:
        id = str(self.id)

        slug = self.slug

        name = self.name

        position = self.position

        group: None | str
        if isinstance(self.group, TopicGroupType0):
            group = self.group.value
        else:
            group = self.group

        created_at = self.created_at.isoformat()

        updated_at = self.updated_at.isoformat()

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "id": id,
                "slug": slug,
                "name": name,
                "position": position,
                "group": group,
                "createdAt": created_at,
                "updatedAt": updated_at,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        id = UUID(d.pop("id"))

        slug = d.pop("slug")

        name = d.pop("name")

        position = d.pop("position")

        def _parse_group(data: object) -> None | TopicGroupType0:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                group_type_0 = TopicGroupType0(data)

                return group_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | TopicGroupType0, data)

        group = _parse_group(d.pop("group"))

        created_at = datetime.datetime.fromisoformat(d.pop("createdAt"))

        updated_at = datetime.datetime.fromisoformat(d.pop("updatedAt"))

        topic = cls(
            id=id,
            slug=slug,
            name=name,
            position=position,
            group=group,
            created_at=created_at,
            updated_at=updated_at,
        )

        return topic
