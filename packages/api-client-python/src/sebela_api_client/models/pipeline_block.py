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
    from ..models.pipeline_block_props import PipelineBlockProps


T = TypeVar("T", bound="PipelineBlock")


@_attrs_define
class PipelineBlock:
    """Ordered steps a visitor plays, with optional scenarios that may stop early.

    Attributes:
        type_ (Literal['pipeline']):
        props (PipelineBlockProps):
    """

    type_: Literal["pipeline"]
    props: PipelineBlockProps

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
        from ..models.pipeline_block_props import PipelineBlockProps

        d = dict(src_dict)
        type_ = cast(Literal["pipeline"], d.pop("type"))
        if type_ != "pipeline":
            raise ValueError(f"type must match const 'pipeline', got '{type_}'")

        props = PipelineBlockProps.from_dict(d.pop("props"))

        pipeline_block = cls(
            type_=type_,
            props=props,
        )

        return pipeline_block
