from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, Self, TypeVar

from attrs import define as _attrs_define

from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.comparison_row import ComparisonRow
    from ..models.comparison_side import ComparisonSide


T = TypeVar("T", bound="ComparisonBlockProps")


@_attrs_define
class ComparisonBlockProps:
    """
    Attributes:
        left (ComparisonSide):
        right (ComparisonSide):
        rows (list[ComparisonRow]): One to thirty rows.
        eyebrow (str | Unset): A short label above the heading, for example `Step two`.
        heading (str | Unset): The block's heading.
        intro (str | Unset): A sentence or two under the heading.
    """

    left: ComparisonSide
    right: ComparisonSide
    rows: list[ComparisonRow]
    eyebrow: str | Unset = UNSET
    heading: str | Unset = UNSET
    intro: str | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        left = self.left.to_dict()

        right = self.right.to_dict()

        rows = []
        for rows_item_data in self.rows:
            rows_item = rows_item_data.to_dict()
            rows.append(rows_item)

        eyebrow = self.eyebrow

        heading = self.heading

        intro = self.intro

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "left": left,
                "right": right,
                "rows": rows,
            }
        )
        if eyebrow is not UNSET:
            field_dict["eyebrow"] = eyebrow
        if heading is not UNSET:
            field_dict["heading"] = heading
        if intro is not UNSET:
            field_dict["intro"] = intro

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        from ..models.comparison_row import ComparisonRow
        from ..models.comparison_side import ComparisonSide

        d = dict(src_dict)
        left = ComparisonSide.from_dict(d.pop("left"))

        right = ComparisonSide.from_dict(d.pop("right"))

        rows = []
        _rows = d.pop("rows")
        for rows_item_data in _rows:
            rows_item = ComparisonRow.from_dict(rows_item_data)

            rows.append(rows_item)

        eyebrow = d.pop("eyebrow", UNSET)

        heading = d.pop("heading", UNSET)

        intro = d.pop("intro", UNSET)

        comparison_block_props = cls(
            left=left,
            right=right,
            rows=rows,
            eyebrow=eyebrow,
            heading=heading,
            intro=intro,
        )

        return comparison_block_props
