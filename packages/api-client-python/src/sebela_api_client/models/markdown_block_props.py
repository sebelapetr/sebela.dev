from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar

from attrs import define as _attrs_define

from ..types import UNSET, Unset

T = TypeVar("T", bound="MarkdownBlockProps")


@_attrs_define
class MarkdownBlockProps:
    """
    Attributes:
        text (str): Markdown (GitHub flavoured: headings, lists, tables, links, inline code). HTML is dropped, never
            rendered; links may point anywhere; images are not allowed: use a figure block.
        eyebrow (str | Unset): A short label above the heading, for example `Step two`.
        heading (str | Unset): The block's heading.
        intro (str | Unset): A sentence or two under the heading.
    """

    text: str
    eyebrow: str | Unset = UNSET
    heading: str | Unset = UNSET
    intro: str | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        text = self.text

        eyebrow = self.eyebrow

        heading = self.heading

        intro = self.intro

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "text": text,
            }
        )
        if eyebrow is not UNSET:
            field_dict["eyebrow"] = eyebrow
        if heading is not UNSET:
            field_dict["heading"] = heading
        if intro is not UNSET:
            field_dict["intro"] = intro

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        text = d.pop("text")

        eyebrow = d.pop("eyebrow", UNSET)

        heading = d.pop("heading", UNSET)

        intro = d.pop("intro", UNSET)

        markdown_block_props = cls(
            text=text,
            eyebrow=eyebrow,
            heading=heading,
            intro=intro,
        )

        return markdown_block_props
