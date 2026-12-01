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
    from ..models.callout_block_props import CalloutBlockProps


T = TypeVar("T", bound="CalloutBlock")


@_attrs_define
class CalloutBlock:
    """A highlighted note, insight or warning.

    Attributes:
        type_ (Literal['callout']):
        props (CalloutBlockProps):
    """

    type_: Literal["callout"]
    props: CalloutBlockProps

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
        from ..models.callout_block_props import CalloutBlockProps

        d = dict(src_dict)
        type_ = cast(Literal["callout"], d.pop("type"))
        if type_ != "callout":
            raise ValueError(f"type must match const 'callout', got '{type_}'")

        props = CalloutBlockProps.from_dict(d.pop("props"))

        callout_block = cls(
            type_=type_,
            props=props,
        )

        return callout_block
