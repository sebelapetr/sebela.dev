from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar

from attrs import define as _attrs_define

T = TypeVar("T", bound="ComparisonRow")


@_attrs_define
class ComparisonRow:
    """
    Attributes:
        aspect (str): What the row compares, for example `Time`.
        left (str): The left option's side.
        right (str): The right option's side.
    """

    aspect: str
    left: str
    right: str

    def to_dict(self) -> dict[str, Any]:
        aspect = self.aspect

        left = self.left

        right = self.right

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "aspect": aspect,
                "left": left,
                "right": right,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        aspect = d.pop("aspect")

        left = d.pop("left")

        right = d.pop("right")

        comparison_row = cls(
            aspect=aspect,
            left=left,
            right=right,
        )

        return comparison_row
