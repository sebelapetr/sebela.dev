from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar

from attrs import define as _attrs_define

from ..types import UNSET, Unset

T = TypeVar("T", bound="MetricItem")


@_attrs_define
class MetricItem:
    """
    Attributes:
        value (str): The figure as shown, for example `4`, `−38 %` or `120/120`. A number counts up.
        label (str): What is measured, for example `Minutes to plan`.
        detail (str | Unset): A short qualifier, for example `down from two hours`.
    """

    value: str
    label: str
    detail: str | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        value = self.value

        label = self.label

        detail = self.detail

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "value": value,
                "label": label,
            }
        )
        if detail is not UNSET:
            field_dict["detail"] = detail

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        value = d.pop("value")

        label = d.pop("label")

        detail = d.pop("detail", UNSET)

        metric_item = cls(
            value=value,
            label=label,
            detail=detail,
        )

        return metric_item
