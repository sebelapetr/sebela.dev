from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar, cast

from attrs import define as _attrs_define

from ..models.callout_block_props_tone import CalloutBlockPropsTone
from ..types import UNSET, Unset

T = TypeVar("T", bound="CalloutBlockProps")


@_attrs_define
class CalloutBlockProps:
    """
    Attributes:
        tone (CalloutBlockPropsTone): `note` for context, `insight` for a lesson learned, `warning` for a pitfall.
        text (str): Markdown without images; HTML is shown as text.
        title (None | str | Unset): A short heading shown above the block, or `null`.
    """

    tone: CalloutBlockPropsTone
    text: str
    title: None | str | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        tone = self.tone.value

        text = self.text

        title: None | str | Unset
        if isinstance(self.title, Unset):
            title = UNSET
        else:
            title = self.title

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "tone": tone,
                "text": text,
            }
        )
        if title is not UNSET:
            field_dict["title"] = title

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        tone = CalloutBlockPropsTone(d.pop("tone"))

        text = d.pop("text")

        def _parse_title(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        title = _parse_title(d.pop("title", UNSET))

        callout_block_props = cls(
            tone=tone,
            text=text,
            title=title,
        )

        return callout_block_props
