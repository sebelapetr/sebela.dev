from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar, cast

from attrs import define as _attrs_define

from ..models.topic_update_group_type_0 import TopicUpdateGroupType0
from ..types import UNSET, Unset

T = TypeVar("T", bound="TopicUpdate")


@_attrs_define
class TopicUpdate:
    """
    Attributes:
        name (str | Unset):
        position (int | Unset): Ascending order in the list; ties are ordered by slug.
        group (None | TopicUpdateGroupType0 | Unset): `engineering_focus` lists the topic in the software engineering
            focus and `ai_engineering_focus` in the AI engineering focus of the profile, in position order; `null` leaves it
            out of both.
    """

    name: str | Unset = UNSET
    position: int | Unset = UNSET
    group: None | TopicUpdateGroupType0 | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        name = self.name

        position = self.position

        group: None | str | Unset
        if isinstance(self.group, Unset):
            group = UNSET
        elif isinstance(self.group, TopicUpdateGroupType0):
            group = self.group.value
        else:
            group = self.group

        field_dict: dict[str, Any] = {}

        field_dict.update({})
        if name is not UNSET:
            field_dict["name"] = name
        if position is not UNSET:
            field_dict["position"] = position
        if group is not UNSET:
            field_dict["group"] = group

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        name = d.pop("name", UNSET)

        position = d.pop("position", UNSET)

        def _parse_group(data: object) -> None | TopicUpdateGroupType0 | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                group_type_0 = TopicUpdateGroupType0(data)

                return group_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | TopicUpdateGroupType0 | Unset, data)

        group = _parse_group(d.pop("group", UNSET))

        topic_update = cls(
            name=name,
            position=position,
            group=group,
        )

        return topic_update
