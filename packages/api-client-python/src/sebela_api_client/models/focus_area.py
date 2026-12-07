from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar

from attrs import define as _attrs_define

T = TypeVar("T", bound="FocusArea")


@_attrs_define
class FocusArea:
    """One area of the person's work, shown on the homepage, in its intended order.

    Attributes:
        title (str): Plain text: the name of the area.
        sentence (str): Plain text: one sentence on the area.
    """

    title: str
    sentence: str

    def to_dict(self) -> dict[str, Any]:
        title = self.title

        sentence = self.sentence

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "title": title,
                "sentence": sentence,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        title = d.pop("title")

        sentence = d.pop("sentence")

        focus_area = cls(
            title=title,
            sentence=sentence,
        )

        return focus_area
