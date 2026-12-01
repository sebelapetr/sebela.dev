from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar, cast

from attrs import define as _attrs_define

from ..types import UNSET, Unset

T = TypeVar("T", bound="MetricItem")


@_attrs_define
class MetricItem:
    """
    Attributes:
        label (str): What is measured, for example `Planning time`.
        value (str): The figure as shown, for example `4 min`, `−38 %` or `120`.
        note (None | str | Unset): A short qualifier under the value, or `null`.
    """

    label: str
    value: str
    note: None | str | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        label = self.label

        value = self.value

        note: None | str | Unset
        if isinstance(self.note, Unset):
            note = UNSET
        else:
            note = self.note

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "label": label,
                "value": value,
            }
        )
        if note is not UNSET:
            field_dict["note"] = note

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        label = d.pop("label")

        value = d.pop("value")

        def _parse_note(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        note = _parse_note(d.pop("note", UNSET))

        metric_item = cls(
            label=label,
            value=value,
            note=note,
        )

        return metric_item
