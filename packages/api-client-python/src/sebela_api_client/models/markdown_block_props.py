from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar

from attrs import define as _attrs_define

T = TypeVar("T", bound="MarkdownBlockProps")


@_attrs_define
class MarkdownBlockProps:
    """
    Attributes:
        text (str): Markdown (GitHub flavoured: headings, lists, tables, links, inline code). HTML is shown as text,
            never rendered, and images are not allowed: use a figure block.
    """

    text: str

    def to_dict(self) -> dict[str, Any]:
        text = self.text

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "text": text,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        text = d.pop("text")

        markdown_block_props = cls(
            text=text,
        )

        return markdown_block_props
