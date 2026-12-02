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
    from ..models.figure_block_props import FigureBlockProps


T = TypeVar("T", bound="FigureBlock")


@_attrs_define
class FigureBlock:
    """An uploaded image with alt text and a caption.

    Attributes:
        type_ (Literal['figure']):
        props (FigureBlockProps):
    """

    type_: Literal["figure"]
    props: FigureBlockProps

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
        from ..models.figure_block_props import FigureBlockProps

        d = dict(src_dict)
        type_ = cast(Literal["figure"], d.pop("type"))
        if type_ != "figure":
            raise ValueError(f"type must match const 'figure', got '{type_}'")

        props = FigureBlockProps.from_dict(d.pop("props"))

        figure_block = cls(
            type_=type_,
            props=props,
        )

        return figure_block
