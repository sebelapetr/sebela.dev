from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar

from attrs import define as _attrs_define

from ..types import UNSET, Unset

T = TypeVar("T", bound="ComparisonSide")


@_attrs_define
class ComparisonSide:
    """
    Attributes:
        label (str): The option's name, for example `By hand`.
        tag (str | Unset): A short tag beside the name, for example `before`.
    """

    label: str
    tag: str | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        label = self.label

        tag = self.tag

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "label": label,
            }
        )
        if tag is not UNSET:
            field_dict["tag"] = tag

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        label = d.pop("label")

        tag = d.pop("tag", UNSET)

        comparison_side = cls(
            label=label,
            tag=tag,
        )

        return comparison_side
