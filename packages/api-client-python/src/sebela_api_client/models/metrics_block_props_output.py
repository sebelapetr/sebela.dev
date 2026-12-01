from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, Self, TypeVar, cast

from attrs import define as _attrs_define

if TYPE_CHECKING:
    from ..models.metric_item_output import MetricItemOutput


T = TypeVar("T", bound="MetricsBlockPropsOutput")


@_attrs_define
class MetricsBlockPropsOutput:
    """
    Attributes:
        title (None | str): A short heading shown above the block, or `null`.
        items (list[MetricItemOutput]): One to eight figures.
    """

    title: None | str
    items: list[MetricItemOutput]

    def to_dict(self) -> dict[str, Any]:
        title: None | str
        title = self.title

        items = []
        for items_item_data in self.items:
            items_item = items_item_data.to_dict()
            items.append(items_item)

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "title": title,
                "items": items,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        from ..models.metric_item_output import MetricItemOutput

        d = dict(src_dict)

        def _parse_title(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        title = _parse_title(d.pop("title"))

        items = []
        _items = d.pop("items")
        for items_item_data in _items:
            items_item = MetricItemOutput.from_dict(items_item_data)

            items.append(items_item)

        metrics_block_props_output = cls(
            title=title,
            items=items,
        )

        return metrics_block_props_output
