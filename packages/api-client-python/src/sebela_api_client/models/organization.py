from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, Self, TypeVar, cast
from uuid import UUID

from attrs import define as _attrs_define

T = TypeVar("T", bound="Organization")


@_attrs_define
class Organization:
    """
    Attributes:
        id (UUID):
        slug (str): The stable, unique address of the record, for example `northwind-freight`.
        name (str):
        website (None | str): The organization's own website.
        description (None | str): Markdown.
        logo_id (None | UUID): The identifier of the organization's logo, an uploaded image.
        logo_dark_id (None | UUID): The identifier of an optional variant of the logo for the dark theme, an uploaded
            image. Set only when the logo does not work on a dark background; without it the logo shows in both themes.
        created_at (datetime.datetime):
        updated_at (datetime.datetime):
    """

    id: UUID
    slug: str
    name: str
    website: None | str
    description: None | str
    logo_id: None | UUID
    logo_dark_id: None | UUID
    created_at: datetime.datetime
    updated_at: datetime.datetime

    def to_dict(self) -> dict[str, Any]:
        id = str(self.id)

        slug = self.slug

        name = self.name

        website: None | str
        website = self.website

        description: None | str
        description = self.description

        logo_id: None | str
        if isinstance(self.logo_id, UUID):
            logo_id = str(self.logo_id)
        else:
            logo_id = self.logo_id

        logo_dark_id: None | str
        if isinstance(self.logo_dark_id, UUID):
            logo_dark_id = str(self.logo_dark_id)
        else:
            logo_dark_id = self.logo_dark_id

        created_at = self.created_at.isoformat()

        updated_at = self.updated_at.isoformat()

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "id": id,
                "slug": slug,
                "name": name,
                "website": website,
                "description": description,
                "logoId": logo_id,
                "logoDarkId": logo_dark_id,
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

        name = d.pop("name")

        def _parse_website(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        website = _parse_website(d.pop("website"))

        def _parse_description(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        description = _parse_description(d.pop("description"))

        def _parse_logo_id(data: object) -> None | UUID:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                logo_id_type_0 = UUID(data)

                return logo_id_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | UUID, data)

        logo_id = _parse_logo_id(d.pop("logoId"))

        def _parse_logo_dark_id(data: object) -> None | UUID:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                logo_dark_id_type_0 = UUID(data)

                return logo_dark_id_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | UUID, data)

        logo_dark_id = _parse_logo_dark_id(d.pop("logoDarkId"))

        created_at = datetime.datetime.fromisoformat(d.pop("createdAt"))

        updated_at = datetime.datetime.fromisoformat(d.pop("updatedAt"))

        organization = cls(
            id=id,
            slug=slug,
            name=name,
            website=website,
            description=description,
            logo_id=logo_id,
            logo_dark_id=logo_dark_id,
            created_at=created_at,
            updated_at=updated_at,
        )

        return organization
