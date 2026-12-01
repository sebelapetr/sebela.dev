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
    from ..models.pipeline_block_props_output import PipelineBlockPropsOutput


T = TypeVar("T", bound="PipelineBlockOutput")


@_attrs_define
class PipelineBlockOutput:
    """Ordered steps of a process.

    Attributes:
        type_ (Literal['pipeline']):
        props (PipelineBlockPropsOutput):
    """

    type_: Literal["pipeline"]
    props: PipelineBlockPropsOutput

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
        from ..models.pipeline_block_props_output import PipelineBlockPropsOutput

        d = dict(src_dict)
        type_ = cast(Literal["pipeline"], d.pop("type"))
        if type_ != "pipeline":
            raise ValueError(f"type must match const 'pipeline', got '{type_}'")

        props = PipelineBlockPropsOutput.from_dict(d.pop("props"))

        pipeline_block_output = cls(
            type_=type_,
            props=props,
        )

        return pipeline_block_output
