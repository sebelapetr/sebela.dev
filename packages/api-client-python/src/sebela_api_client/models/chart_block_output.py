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
    from ..models.chart_block_props_output import ChartBlockPropsOutput


T = TypeVar("T", bound="ChartBlockOutput")


@_attrs_define
class ChartBlockOutput:
    """A bar or line chart of a few series.

    Attributes:
        type_ (Literal['chart']):
        props (ChartBlockPropsOutput):
    """

    type_: Literal["chart"]
    props: ChartBlockPropsOutput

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
        from ..models.chart_block_props_output import ChartBlockPropsOutput

        d = dict(src_dict)
        type_ = cast(Literal["chart"], d.pop("type"))
        if type_ != "chart":
            raise ValueError(f"type must match const 'chart', got '{type_}'")

        props = ChartBlockPropsOutput.from_dict(d.pop("props"))

        chart_block_output = cls(
            type_=type_,
            props=props,
        )

        return chart_block_output
