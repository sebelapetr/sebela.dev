from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar

from attrs import define as _attrs_define

from ..models.callout_block_props_tone import CalloutBlockPropsTone
from ..types import UNSET, Unset

T = TypeVar("T", bound="CalloutBlockProps")


@_attrs_define
class CalloutBlockProps:
    """
    Attributes:
        tone (CalloutBlockPropsTone): `note` for context, `warning` for a pitfall, `result` for an outcome or lesson.
        text (str): Markdown without images; HTML is dropped, never rendered.
        eyebrow (str | Unset): A short label above the heading, for example `Step two`.
        heading (str | Unset): The block's heading.
        intro (str | Unset): A sentence or two under the heading.
    """

    tone: CalloutBlockPropsTone
    text: str
    eyebrow: str | Unset = UNSET
    heading: str | Unset = UNSET
    intro: str | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        tone = self.tone.value

        text = self.text

        eyebrow = self.eyebrow

        heading = self.heading

        intro = self.intro

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "tone": tone,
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
        tone = CalloutBlockPropsTone(d.pop("tone"))

        text = d.pop("text")

        eyebrow = d.pop("eyebrow", UNSET)

        heading = d.pop("heading", UNSET)

        intro = d.pop("intro", UNSET)

        callout_block_props = cls(
            tone=tone,
            text=text,
            eyebrow=eyebrow,
            heading=heading,
            intro=intro,
        )

        return callout_block_props
