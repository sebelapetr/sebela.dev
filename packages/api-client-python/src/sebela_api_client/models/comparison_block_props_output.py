from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, Self, TypeVar, cast

from attrs import define as _attrs_define

if TYPE_CHECKING:
    from ..models.comparison_row import ComparisonRow


T = TypeVar("T", bound="ComparisonBlockPropsOutput")


@_attrs_define
class ComparisonBlockPropsOutput:
    """
    Attributes:
        title (None | str): A short heading shown above the block, or `null`.
        columns (list[str]): Two to six headings of the options compared.
        rows (list[ComparisonRow]): One to thirty rows.
        caption (None | str): A visible caption under the block, or `null`.
    """

    title: None | str
    columns: list[str]
    rows: list[ComparisonRow]
    caption: None | str

    def to_dict(self) -> dict[str, Any]:
        title: None | str
        title = self.title

        columns = self.columns

        rows = []
        for rows_item_data in self.rows:
            rows_item = rows_item_data.to_dict()
            rows.append(rows_item)

        caption: None | str
        caption = self.caption

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "title": title,
                "columns": columns,
                "rows": rows,
                "caption": caption,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        from ..models.comparison_row import ComparisonRow

        d = dict(src_dict)

        def _parse_title(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        title = _parse_title(d.pop("title"))

        columns = cast(list[str], d.pop("columns"))

        rows = []
        _rows = d.pop("rows")
        for rows_item_data in _rows:
            rows_item = ComparisonRow.from_dict(rows_item_data)

            rows.append(rows_item)

        def _parse_caption(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        caption = _parse_caption(d.pop("caption"))

        comparison_block_props_output = cls(
            title=title,
            columns=columns,
            rows=rows,
            caption=caption,
        )

        return comparison_block_props_output
