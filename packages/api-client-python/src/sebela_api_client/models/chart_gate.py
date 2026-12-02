from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar

from attrs import define as _attrs_define

T = TypeVar("T", bound="ChartGate")


@_attrs_define
class ChartGate:
    """
    Attributes:
        label (str): What is checked.
        threshold (str): What passing means, for example `all pass`.
        met (bool): Whether the gate is met.
    """

    label: str
    threshold: str
    met: bool

    def to_dict(self) -> dict[str, Any]:
        label = self.label

        threshold = self.threshold

        met = self.met

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "label": label,
                "threshold": threshold,
                "met": met,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        label = d.pop("label")

        threshold = d.pop("threshold")

        met = d.pop("met")

        chart_gate = cls(
            label=label,
            threshold=threshold,
            met=met,
        )

        return chart_gate
