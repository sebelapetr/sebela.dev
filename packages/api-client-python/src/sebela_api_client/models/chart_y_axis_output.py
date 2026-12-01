from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar, cast

from attrs import define as _attrs_define

T = TypeVar("T", bound="ChartYAxisOutput")


@_attrs_define
class ChartYAxisOutput:
    """
    Attributes:
        label (str): The axis title.
        unit (None | str): The unit of the values, for example `ms`, or `null`.
    """

    label: str
    unit: None | str

    def to_dict(self) -> dict[str, Any]:
        label = self.label

        unit: None | str
        unit = self.unit

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "label": label,
                "unit": unit,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        label = d.pop("label")

        def _parse_unit(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        unit = _parse_unit(d.pop("unit"))

        chart_y_axis_output = cls(
            label=label,
            unit=unit,
        )

        return chart_y_axis_output
