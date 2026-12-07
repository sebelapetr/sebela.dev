from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar

from attrs import define as _attrs_define

from ..types import UNSET, Unset

T = TypeVar("T", bound="PageCreate")


@_attrs_define
class PageCreate:
    """
    Attributes:
        slug (str): The stable address of the page on the website, `/<slug>`; it cannot change and is never one of the
            website's own segments (ai-roadmap, api, ask, case-studies, cv, experience, health, internal, mcp, media, og,
            privacy, services, _next).
        title (str): Plain text; the page's only heading.
        body (str): Markdown; the website renders a safe subset of it.
        in_footer (bool | Unset): Whether the website's footer links to the page; `false` when omitted. Default: False.
    """

    slug: str
    title: str
    body: str
    in_footer: bool | Unset = False

    def to_dict(self) -> dict[str, Any]:
        slug = self.slug

        title = self.title

        body = self.body

        in_footer = self.in_footer

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "slug": slug,
                "title": title,
                "body": body,
            }
        )
        if in_footer is not UNSET:
            field_dict["inFooter"] = in_footer

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        slug = d.pop("slug")

        title = d.pop("title")

        body = d.pop("body")

        in_footer = d.pop("inFooter", UNSET)

        page_create = cls(
            slug=slug,
            title=title,
            body=body,
            in_footer=in_footer,
        )

        return page_create
