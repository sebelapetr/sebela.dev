from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar, cast

from attrs import define as _attrs_define

T = TypeVar("T", bound="MetricItemOutput")


@_attrs_define
class MetricItemOutput:
    """
    Attributes:
        label (str): What is measured, for example `Planning time`.
        value (str): The figure as shown, for example `4 min`, `−38 %` or `120`.
        note (None | str): A short qualifier under the value, or `null`.
    """

    label: str
    value: str
    note: None | str

    def to_dict(self) -> dict[str, Any]:
        label = self.label

        value = self.value

        note: None | str
        note = self.note

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "label": label,
                "value": value,
                "note": note,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        label = d.pop("label")

        value = d.pop("value")

        def _parse_note(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        note = _parse_note(d.pop("note"))

        metric_item_output = cls(
            label=label,
            value=value,
            note=note,
        )

        return metric_item_output
