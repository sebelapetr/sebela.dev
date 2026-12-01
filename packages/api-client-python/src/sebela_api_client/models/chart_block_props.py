from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, Self, TypeVar, cast

from attrs import define as _attrs_define

from ..models.chart_block_props_kind import ChartBlockPropsKind
from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.chart_series import ChartSeries
    from ..models.chart_x_axis import ChartXAxis
    from ..models.chart_y_axis import ChartYAxis


T = TypeVar("T", bound="ChartBlockProps")


@_attrs_define
class ChartBlockProps:
    """
    Attributes:
        kind (ChartBlockPropsKind): Grouped bars or lines.
        x_axis (ChartXAxis):
        y_axis (ChartYAxis):
        series (list[ChartSeries]): One to six series.
        title (None | str | Unset): A short heading shown above the block, or `null`.
        caption (None | str | Unset): A visible caption under the block, or `null`.
    """

    kind: ChartBlockPropsKind
    x_axis: ChartXAxis
    y_axis: ChartYAxis
    series: list[ChartSeries]
    title: None | str | Unset = UNSET
    caption: None | str | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        kind = self.kind.value

        x_axis = self.x_axis.to_dict()

        y_axis = self.y_axis.to_dict()

        series = []
        for series_item_data in self.series:
            series_item = series_item_data.to_dict()
            series.append(series_item)

        title: None | str | Unset
        if isinstance(self.title, Unset):
            title = UNSET
        else:
            title = self.title

        caption: None | str | Unset
        if isinstance(self.caption, Unset):
            caption = UNSET
        else:
            caption = self.caption

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "kind": kind,
                "xAxis": x_axis,
                "yAxis": y_axis,
                "series": series,
            }
        )
        if title is not UNSET:
            field_dict["title"] = title
        if caption is not UNSET:
            field_dict["caption"] = caption

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        from ..models.chart_series import ChartSeries
        from ..models.chart_x_axis import ChartXAxis
        from ..models.chart_y_axis import ChartYAxis

        d = dict(src_dict)
        kind = ChartBlockPropsKind(d.pop("kind"))

        x_axis = ChartXAxis.from_dict(d.pop("xAxis"))

        y_axis = ChartYAxis.from_dict(d.pop("yAxis"))

        series = []
        _series = d.pop("series")
        for series_item_data in _series:
            series_item = ChartSeries.from_dict(series_item_data)

            series.append(series_item)

        def _parse_title(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        title = _parse_title(d.pop("title", UNSET))

        def _parse_caption(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        caption = _parse_caption(d.pop("caption", UNSET))

        chart_block_props = cls(
            kind=kind,
            x_axis=x_axis,
            y_axis=y_axis,
            series=series,
            title=title,
            caption=caption,
        )

        return chart_block_props
