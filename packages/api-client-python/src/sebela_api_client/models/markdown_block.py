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
    from ..models.markdown_block_props import MarkdownBlockProps


T = TypeVar("T", bound="MarkdownBlock")


@_attrs_define
class MarkdownBlock:
    """Prose in Markdown.

    Attributes:
        type_ (Literal['markdown']):
        props (MarkdownBlockProps):
    """

    type_: Literal["markdown"]
    props: MarkdownBlockProps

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
        from ..models.markdown_block_props import MarkdownBlockProps

        d = dict(src_dict)
        type_ = cast(Literal["markdown"], d.pop("type"))
        if type_ != "markdown":
            raise ValueError(f"type must match const 'markdown', got '{type_}'")

        props = MarkdownBlockProps.from_dict(d.pop("props"))

        markdown_block = cls(
            type_=type_,
            props=props,
        )

        return markdown_block
