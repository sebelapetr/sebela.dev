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
    from ..models.metrics_block_props_output import MetricsBlockPropsOutput


T = TypeVar("T", bound="MetricsBlockOutput")


@_attrs_define
class MetricsBlockOutput:
    """A row of headline figures.

    Attributes:
        type_ (Literal['metrics']):
        props (MetricsBlockPropsOutput):
    """

    type_: Literal["metrics"]
    props: MetricsBlockPropsOutput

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
        from ..models.metrics_block_props_output import MetricsBlockPropsOutput

        d = dict(src_dict)
        type_ = cast(Literal["metrics"], d.pop("type"))
        if type_ != "metrics":
            raise ValueError(f"type must match const 'metrics', got '{type_}'")

        props = MetricsBlockPropsOutput.from_dict(d.pop("props"))

        metrics_block_output = cls(
            type_=type_,
            props=props,
        )

        return metrics_block_output
