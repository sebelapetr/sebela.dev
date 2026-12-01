from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar, cast

from attrs import define as _attrs_define

T = TypeVar("T", bound="ChartXAxis")


@_attrs_define
class ChartXAxis:
    """
    Attributes:
        label (str): The axis title.
        categories (list[str]): One to twenty-four category labels, in their order.
    """

    label: str
    categories: list[str]

    def to_dict(self) -> dict[str, Any]:
        label = self.label

        categories = self.categories

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "label": label,
                "categories": categories,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        label = d.pop("label")

        categories = cast(list[str], d.pop("categories"))

        chart_x_axis = cls(
            label=label,
            categories=categories,
        )

        return chart_x_axis
