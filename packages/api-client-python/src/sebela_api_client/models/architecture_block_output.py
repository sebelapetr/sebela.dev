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
    from ..models.architecture_block_props_output import ArchitectureBlockPropsOutput


T = TypeVar("T", bound="ArchitectureBlockOutput")


@_attrs_define
class ArchitectureBlockOutput:
    """Components in tiers and their connections.

    Attributes:
        type_ (Literal['architecture']):
        props (ArchitectureBlockPropsOutput):
    """

    type_: Literal["architecture"]
    props: ArchitectureBlockPropsOutput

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
        from ..models.architecture_block_props_output import (
            ArchitectureBlockPropsOutput,
        )

        d = dict(src_dict)
        type_ = cast(Literal["architecture"], d.pop("type"))
        if type_ != "architecture":
            raise ValueError(f"type must match const 'architecture', got '{type_}'")

        props = ArchitectureBlockPropsOutput.from_dict(d.pop("props"))

        architecture_block_output = cls(
            type_=type_,
            props=props,
        )

        return architecture_block_output
