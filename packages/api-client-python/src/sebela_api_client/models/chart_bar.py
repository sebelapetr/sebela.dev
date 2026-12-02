from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar

from attrs import define as _attrs_define

from ..types import UNSET, Unset

T = TypeVar("T", bound="ChartBar")


@_attrs_define
class ChartBar:
    """
    Attributes:
        label (str): The bar's name, for example `Run 3`.
        value (float): The value, 0 to `max`.
        accepted (bool | Unset): `true` for the run that was accepted.
    """

    label: str
    value: float
    accepted: bool | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        label = self.label

        value = self.value

        accepted = self.accepted

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "label": label,
                "value": value,
            }
        )
        if accepted is not UNSET:
            field_dict["accepted"] = accepted

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        label = d.pop("label")

        value = d.pop("value")

        accepted = d.pop("accepted", UNSET)

        chart_bar = cls(
            label=label,
            value=value,
            accepted=accepted,
        )

        return chart_bar
