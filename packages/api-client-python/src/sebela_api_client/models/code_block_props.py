from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar

from attrs import define as _attrs_define

from ..types import UNSET, Unset

T = TypeVar("T", bound="CodeBlockProps")


@_attrs_define
class CodeBlockProps:
    """
    Attributes:
        language (str): The language for highlighting, for example `typescript`.
        code (str): The code exactly as written, at most 20,000 characters; never run.
        eyebrow (str | Unset): A short label above the heading, for example `Step two`.
        heading (str | Unset): The block's heading.
        intro (str | Unset): A sentence or two under the heading.
        caption (str | Unset): A visible caption under the block.
    """

    language: str
    code: str
    eyebrow: str | Unset = UNSET
    heading: str | Unset = UNSET
    intro: str | Unset = UNSET
    caption: str | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        language = self.language

        code = self.code

        eyebrow = self.eyebrow

        heading = self.heading

        intro = self.intro

        caption = self.caption

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "language": language,
                "code": code,
            }
        )
        if eyebrow is not UNSET:
            field_dict["eyebrow"] = eyebrow
        if heading is not UNSET:
            field_dict["heading"] = heading
        if intro is not UNSET:
            field_dict["intro"] = intro
        if caption is not UNSET:
            field_dict["caption"] = caption

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        language = d.pop("language")

        code = d.pop("code")

        eyebrow = d.pop("eyebrow", UNSET)

        heading = d.pop("heading", UNSET)

        intro = d.pop("intro", UNSET)

        caption = d.pop("caption", UNSET)

        code_block_props = cls(
            language=language,
            code=code,
            eyebrow=eyebrow,
            heading=heading,
            intro=intro,
            caption=caption,
        )

        return code_block_props
