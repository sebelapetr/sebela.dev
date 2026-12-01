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
    from ..models.diagram_block_props import DiagramBlockProps


T = TypeVar("T", bound="DiagramBlock")


@_attrs_define
class DiagramBlock:
    """A Mermaid diagram with a text alternative.

    Attributes:
        type_ (Literal['diagram']):
        props (DiagramBlockProps):
    """

    type_: Literal["diagram"]
    props: DiagramBlockProps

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
        from ..models.diagram_block_props import DiagramBlockProps

        d = dict(src_dict)
        type_ = cast(Literal["diagram"], d.pop("type"))
        if type_ != "diagram":
            raise ValueError(f"type must match const 'diagram', got '{type_}'")

        props = DiagramBlockProps.from_dict(d.pop("props"))

        diagram_block = cls(
            type_=type_,
            props=props,
        )

        return diagram_block
