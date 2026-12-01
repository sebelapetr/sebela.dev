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
    from ..models.code_block_props_output import CodeBlockPropsOutput


T = TypeVar("T", bound="CodeBlockOutput")


@_attrs_define
class CodeBlockOutput:
    """A code listing.

    Attributes:
        type_ (Literal['code']):
        props (CodeBlockPropsOutput):
    """

    type_: Literal["code"]
    props: CodeBlockPropsOutput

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
        from ..models.code_block_props_output import CodeBlockPropsOutput

        d = dict(src_dict)
        type_ = cast(Literal["code"], d.pop("type"))
        if type_ != "code":
            raise ValueError(f"type must match const 'code', got '{type_}'")

        props = CodeBlockPropsOutput.from_dict(d.pop("props"))

        code_block_output = cls(
            type_=type_,
            props=props,
        )

        return code_block_output
