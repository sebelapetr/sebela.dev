from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar, cast

from attrs import define as _attrs_define

T = TypeVar("T", bound="CodeBlockPropsOutput")


@_attrs_define
class CodeBlockPropsOutput:
    """
    Attributes:
        language (None | str):
        code (str): The code exactly as written, at most 20,000 characters.
        caption (None | str): A visible caption under the block, or `null`.
    """

    language: None | str
    code: str
    caption: None | str

    def to_dict(self) -> dict[str, Any]:
        language: None | str
        language = self.language

        code = self.code

        caption: None | str
        caption = self.caption

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "language": language,
                "code": code,
                "caption": caption,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)

        def _parse_language(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        language = _parse_language(d.pop("language"))

        code = d.pop("code")

        def _parse_caption(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        caption = _parse_caption(d.pop("caption"))

        code_block_props_output = cls(
            language=language,
            code=code,
            caption=caption,
        )

        return code_block_props_output
