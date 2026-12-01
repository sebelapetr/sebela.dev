from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar, cast

from attrs import define as _attrs_define

from ..models.callout_block_props_output_tone import CalloutBlockPropsOutputTone

T = TypeVar("T", bound="CalloutBlockPropsOutput")


@_attrs_define
class CalloutBlockPropsOutput:
    """
    Attributes:
        tone (CalloutBlockPropsOutputTone): `note` for context, `insight` for a lesson learned, `warning` for a pitfall.
        title (None | str): A short heading shown above the block, or `null`.
        text (str): Markdown without images; HTML is shown as text.
    """

    tone: CalloutBlockPropsOutputTone
    title: None | str
    text: str

    def to_dict(self) -> dict[str, Any]:
        tone = self.tone.value

        title: None | str
        title = self.title

        text = self.text

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "tone": tone,
                "title": title,
                "text": text,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        tone = CalloutBlockPropsOutputTone(d.pop("tone"))

        def _parse_title(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        title = _parse_title(d.pop("title"))

        text = d.pop("text")

        callout_block_props_output = cls(
            tone=tone,
            title=title,
            text=text,
        )

        return callout_block_props_output
