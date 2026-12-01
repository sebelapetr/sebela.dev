from __future__ import annotations

from collections.abc import Mapping
from typing import (
    TYPE_CHECKING,
    Any,
    Literal,
    Self,
    TypeVar,
    cast,
)

from attrs import define as _attrs_define

from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.chart_bar import ChartBar
    from ..models.chart_gate import ChartGate
    from ..models.chart_threshold import ChartThreshold


T = TypeVar("T", bound="ChartBlockProps")


@_attrs_define
class ChartBlockProps:
    """
    Attributes:
        kind (Literal['bar']): Bars; the chart always has a table view too.
        max_ (float): The top of the scale.
        series (list[ChartBar]): One to twenty-four bars, in their order.
        eyebrow (str | Unset): A short label above the heading, for example `Step two`.
        heading (str | Unset): The block's heading.
        intro (str | Unset): A sentence or two under the heading.
        unit (str | Unset): The unit of the values, for example `%` or `cases`.
        threshold (ChartThreshold | Unset):
        gates (list[ChartGate] | Unset): One to twelve gates, shown as a checklist.
        note (str | Unset): A visible note under the chart.
    """

    kind: Literal["bar"]
    max_: float
    series: list[ChartBar]
    eyebrow: str | Unset = UNSET
    heading: str | Unset = UNSET
    intro: str | Unset = UNSET
    unit: str | Unset = UNSET
    threshold: ChartThreshold | Unset = UNSET
    gates: list[ChartGate] | Unset = UNSET
    note: str | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        kind = self.kind

        max_ = self.max_

        series = []
        for series_item_data in self.series:
            series_item = series_item_data.to_dict()
            series.append(series_item)

        eyebrow = self.eyebrow

        heading = self.heading

        intro = self.intro

        unit = self.unit

        threshold: dict[str, Any] | Unset = UNSET
        if not isinstance(self.threshold, Unset):
            threshold = self.threshold.to_dict()

        gates: list[dict[str, Any]] | Unset = UNSET
        if not isinstance(self.gates, Unset):
            gates = []
            for gates_item_data in self.gates:
                gates_item = gates_item_data.to_dict()
                gates.append(gates_item)

        note = self.note

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "kind": kind,
                "max": max_,
                "series": series,
            }
        )
        if eyebrow is not UNSET:
            field_dict["eyebrow"] = eyebrow
        if heading is not UNSET:
            field_dict["heading"] = heading
        if intro is not UNSET:
            field_dict["intro"] = intro
        if unit is not UNSET:
            field_dict["unit"] = unit
        if threshold is not UNSET:
            field_dict["threshold"] = threshold
        if gates is not UNSET:
            field_dict["gates"] = gates
        if note is not UNSET:
            field_dict["note"] = note

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        from ..models.chart_bar import ChartBar
        from ..models.chart_gate import ChartGate
        from ..models.chart_threshold import ChartThreshold

        d = dict(src_dict)
        kind = cast(Literal["bar"], d.pop("kind"))
        if kind != "bar":
            raise ValueError(f"kind must match const 'bar', got '{kind}'")

        max_ = d.pop("max")

        series = []
        _series = d.pop("series")
        for series_item_data in _series:
            series_item = ChartBar.from_dict(series_item_data)

            series.append(series_item)

        eyebrow = d.pop("eyebrow", UNSET)

        heading = d.pop("heading", UNSET)

        intro = d.pop("intro", UNSET)

        unit = d.pop("unit", UNSET)

        _threshold = d.pop("threshold", UNSET)
        threshold: ChartThreshold | Unset
        if isinstance(_threshold, Unset):
            threshold = UNSET
        else:
            threshold = ChartThreshold.from_dict(_threshold)

        _gates = d.pop("gates", UNSET)
        gates: list[ChartGate] | Unset = UNSET
        if _gates is not UNSET:
            gates = []
            for gates_item_data in _gates:
                gates_item = ChartGate.from_dict(gates_item_data)

                gates.append(gates_item)

        note = d.pop("note", UNSET)

        chart_block_props = cls(
            kind=kind,
            max_=max_,
            series=series,
            eyebrow=eyebrow,
            heading=heading,
            intro=intro,
            unit=unit,
            threshold=threshold,
            gates=gates,
            note=note,
        )

        return chart_block_props
