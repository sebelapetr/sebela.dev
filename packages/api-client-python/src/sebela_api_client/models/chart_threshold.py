from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar

from attrs import define as _attrs_define

T = TypeVar("T", bound="ChartThreshold")


@_attrs_define
class ChartThreshold:
    """
    Attributes:
        value (float): Where the line is drawn, 0 to `max`.
        label (str): The line's name, for example `Pass mark`.
    """

    value: float
    label: str

    def to_dict(self) -> dict[str, Any]:
        value = self.value

        label = self.label

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "value": value,
                "label": label,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        value = d.pop("value")

        label = d.pop("label")

        chart_threshold = cls(
            value=value,
            label=label,
        )

        return chart_threshold
