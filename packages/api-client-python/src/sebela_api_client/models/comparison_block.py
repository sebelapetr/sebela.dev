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
    from ..models.comparison_block_props import ComparisonBlockProps


T = TypeVar("T", bound="ComparisonBlock")


@_attrs_define
class ComparisonBlock:
    """Two options side by side, row by row; the visitor can highlight either side.

    Attributes:
        type_ (Literal['comparison']):
        props (ComparisonBlockProps):
    """

    type_: Literal["comparison"]
    props: ComparisonBlockProps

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
        from ..models.comparison_block_props import ComparisonBlockProps

        d = dict(src_dict)
        type_ = cast(Literal["comparison"], d.pop("type"))
        if type_ != "comparison":
            raise ValueError(f"type must match const 'comparison', got '{type_}'")

        props = ComparisonBlockProps.from_dict(d.pop("props"))

        comparison_block = cls(
            type_=type_,
            props=props,
        )

        return comparison_block
