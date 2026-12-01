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
    from ..models.metrics_block_props import MetricsBlockProps


T = TypeVar("T", bound="MetricsBlock")


@_attrs_define
class MetricsBlock:
    """Two to four headline figures; numbers count up.

    Attributes:
        type_ (Literal['metrics']):
        props (MetricsBlockProps):
    """

    type_: Literal["metrics"]
    props: MetricsBlockProps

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
        from ..models.metrics_block_props import MetricsBlockProps

        d = dict(src_dict)
        type_ = cast(Literal["metrics"], d.pop("type"))
        if type_ != "metrics":
            raise ValueError(f"type must match const 'metrics', got '{type_}'")

        props = MetricsBlockProps.from_dict(d.pop("props"))

        metrics_block = cls(
            type_=type_,
            props=props,
        )

        return metrics_block
