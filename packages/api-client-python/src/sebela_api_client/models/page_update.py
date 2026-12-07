from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar

from attrs import define as _attrs_define

from ..types import UNSET, Unset

T = TypeVar("T", bound="PageUpdate")


@_attrs_define
class PageUpdate:
    """
    Attributes:
        title (str | Unset): Plain text; the page's only heading.
        body (str | Unset): Markdown; the website renders a safe subset of it.
        in_footer (bool | Unset): Whether the website's footer links to the page.
    """

    title: str | Unset = UNSET
    body: str | Unset = UNSET
    in_footer: bool | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        title = self.title

        body = self.body

        in_footer = self.in_footer

        field_dict: dict[str, Any] = {}

        field_dict.update({})
        if title is not UNSET:
            field_dict["title"] = title
        if body is not UNSET:
            field_dict["body"] = body
        if in_footer is not UNSET:
            field_dict["inFooter"] = in_footer

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        title = d.pop("title", UNSET)

        body = d.pop("body", UNSET)

        in_footer = d.pop("inFooter", UNSET)

        page_update = cls(
            title=title,
            body=body,
            in_footer=in_footer,
        )

        return page_update
