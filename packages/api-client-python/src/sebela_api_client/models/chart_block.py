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

if TYPE_CHECKING:
    from ..models.chart_block_props import ChartBlockProps


T = TypeVar("T", bound="ChartBlock")


@_attrs_define
class ChartBlock:
    """A bar chart with a table view, threshold and gates.

    Attributes:
        type_ (Literal['chart']):
        props (ChartBlockProps):
    """

    type_: Literal["chart"]
    props: ChartBlockProps

    def to_dict(self) -> dict[str, Any]:
        type_ = self.type_

        props = self.props.to_dict()

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "type": type_,
                "props": props,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        from ..models.chart_block_props import ChartBlockProps

        d = dict(src_dict)
        type_ = cast(Literal["chart"], d.pop("type"))
        if type_ != "chart":
            raise ValueError(f"type must match const 'chart', got '{type_}'")

        props = ChartBlockProps.from_dict(d.pop("props"))

        chart_block = cls(
            type_=type_,
            props=props,
        )

        return chart_block
