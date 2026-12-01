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
    from ..models.comparison_block_props_output import ComparisonBlockPropsOutput


T = TypeVar("T", bound="ComparisonBlockOutput")


@_attrs_define
class ComparisonBlockOutput:
    """A table comparing options side by side.

    Attributes:
        type_ (Literal['comparison']):
        props (ComparisonBlockPropsOutput):
    """

    type_: Literal["comparison"]
    props: ComparisonBlockPropsOutput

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
        from ..models.comparison_block_props_output import ComparisonBlockPropsOutput

        d = dict(src_dict)
        type_ = cast(Literal["comparison"], d.pop("type"))
        if type_ != "comparison":
            raise ValueError(f"type must match const 'comparison', got '{type_}'")

        props = ComparisonBlockPropsOutput.from_dict(d.pop("props"))

        comparison_block_output = cls(
            type_=type_,
            props=props,
        )

        return comparison_block_output
