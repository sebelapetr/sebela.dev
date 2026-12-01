from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar, cast

from attrs import define as _attrs_define

T = TypeVar("T", bound="ComparisonRow")


@_attrs_define
class ComparisonRow:
    """
    Attributes:
        label (str): What the row compares, for example `Cost`.
        cells (list[str]): One plain-text cell per column.
    """

    label: str
    cells: list[str]

    def to_dict(self) -> dict[str, Any]:
        label = self.label

        cells = self.cells

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "label": label,
                "cells": cells,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        label = d.pop("label")

        cells = cast(list[str], d.pop("cells"))

        comparison_row = cls(
            label=label,
            cells=cells,
        )

        return comparison_row
