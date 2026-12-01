from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, Self, TypeVar, cast

from attrs import define as _attrs_define

from ..models.chart_block_props_output_kind import ChartBlockPropsOutputKind

if TYPE_CHECKING:
    from ..models.chart_series import ChartSeries
    from ..models.chart_x_axis import ChartXAxis
    from ..models.chart_y_axis_output import ChartYAxisOutput


T = TypeVar("T", bound="ChartBlockPropsOutput")


@_attrs_define
class ChartBlockPropsOutput:
    """
    Attributes:
        title (None | str): A short heading shown above the block, or `null`.
        kind (ChartBlockPropsOutputKind): Grouped bars or lines.
        x_axis (ChartXAxis):
        y_axis (ChartYAxisOutput):
        series (list[ChartSeries]): One to six series.
        caption (None | str): A visible caption under the block, or `null`.
    """

    title: None | str
    kind: ChartBlockPropsOutputKind
    x_axis: ChartXAxis
    y_axis: ChartYAxisOutput
    series: list[ChartSeries]
    caption: None | str

    def to_dict(self) -> dict[str, Any]:
        title: None | str
        title = self.title

        kind = self.kind.value

        x_axis = self.x_axis.to_dict()

        y_axis = self.y_axis.to_dict()

        series = []
        for series_item_data in self.series:
            series_item = series_item_data.to_dict()
            series.append(series_item)

        caption: None | str
        caption = self.caption

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "title": title,
                "kind": kind,
                "xAxis": x_axis,
                "yAxis": y_axis,
                "series": series,
                "caption": caption,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        from ..models.chart_series import ChartSeries
        from ..models.chart_x_axis import ChartXAxis
        from ..models.chart_y_axis_output import ChartYAxisOutput

        d = dict(src_dict)

        def _parse_title(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        title = _parse_title(d.pop("title"))

        kind = ChartBlockPropsOutputKind(d.pop("kind"))

        x_axis = ChartXAxis.from_dict(d.pop("xAxis"))

        y_axis = ChartYAxisOutput.from_dict(d.pop("yAxis"))

        series = []
        _series = d.pop("series")
        for series_item_data in _series:
            series_item = ChartSeries.from_dict(series_item_data)

            series.append(series_item)

        def _parse_caption(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        caption = _parse_caption(d.pop("caption"))

        chart_block_props_output = cls(
            title=title,
            kind=kind,
            x_axis=x_axis,
            y_axis=y_axis,
            series=series,
            caption=caption,
        )

        return chart_block_props_output
