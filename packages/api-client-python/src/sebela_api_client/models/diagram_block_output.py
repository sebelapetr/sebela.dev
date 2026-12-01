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
    from ..models.diagram_block_props_output import DiagramBlockPropsOutput


T = TypeVar("T", bound="DiagramBlockOutput")


@_attrs_define
class DiagramBlockOutput:
    """A Mermaid diagram with a text alternative.

    Attributes:
        type_ (Literal['diagram']):
        props (DiagramBlockPropsOutput):
    """

    type_: Literal["diagram"]
    props: DiagramBlockPropsOutput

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
        from ..models.diagram_block_props_output import DiagramBlockPropsOutput

        d = dict(src_dict)
        type_ = cast(Literal["diagram"], d.pop("type"))
        if type_ != "diagram":
            raise ValueError(f"type must match const 'diagram', got '{type_}'")

        props = DiagramBlockPropsOutput.from_dict(d.pop("props"))

        diagram_block_output = cls(
            type_=type_,
            props=props,
        )

        return diagram_block_output
