from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar, cast

from attrs import define as _attrs_define

from ..types import UNSET, Unset

T = TypeVar("T", bound="ChartYAxis")


@_attrs_define
class ChartYAxis:
    """
    Attributes:
        label (str): The axis title.
        unit (None | str | Unset): The unit of the values, for example `ms`, or `null`.
    """

    label: str
    unit: None | str | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        label = self.label

        unit: None | str | Unset
        if isinstance(self.unit, Unset):
            unit = UNSET
        else:
            unit = self.unit

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "label": label,
            }
        )
        if unit is not UNSET:
            field_dict["unit"] = unit

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        label = d.pop("label")

        def _parse_unit(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        unit = _parse_unit(d.pop("unit", UNSET))

        chart_y_axis = cls(
            label=label,
            unit=unit,
        )

        return chart_y_axis
