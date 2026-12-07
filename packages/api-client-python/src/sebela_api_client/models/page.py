from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, Self, TypeVar
from uuid import UUID

from attrs import define as _attrs_define

T = TypeVar("T", bound="Page")


@_attrs_define
class Page:
    """
    Attributes:
        id (UUID):
        slug (str): The stable address of the page on the website, `/<slug>`; it cannot change.
        title (str): Plain text; the page's only heading.
        body (str): Markdown; the website renders a safe subset of it.
        in_footer (bool): Whether the website's footer links to the page.
        created_at (datetime.datetime):
        updated_at (datetime.datetime): When the page last changed in any field.
    """

    id: UUID
    slug: str
    title: str
    body: str
    in_footer: bool
    created_at: datetime.datetime
    updated_at: datetime.datetime

    def to_dict(self) -> dict[str, Any]:
        id = str(self.id)

        slug = self.slug

        title = self.title

        body = self.body

        in_footer = self.in_footer

        created_at = self.created_at.isoformat()

        updated_at = self.updated_at.isoformat()

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "id": id,
                "slug": slug,
                "title": title,
                "body": body,
                "inFooter": in_footer,
                "createdAt": created_at,
                "updatedAt": updated_at,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        id = UUID(d.pop("id"))

        slug = d.pop("slug")

        title = d.pop("title")

        body = d.pop("body")

        in_footer = d.pop("inFooter")

        created_at = datetime.datetime.fromisoformat(d.pop("createdAt"))

        updated_at = datetime.datetime.fromisoformat(d.pop("updatedAt"))

        page = cls(
            id=id,
            slug=slug,
            title=title,
            body=body,
            in_footer=in_footer,
            created_at=created_at,
            updated_at=updated_at,
        )

        return page
