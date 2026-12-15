from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import Any, Self, TypeVar, cast
from uuid import UUID

from attrs import define as _attrs_define

T = TypeVar("T", bound="Testimonial")


@_attrs_define
class Testimonial:
    """
    Attributes:
        id (UUID):
        slug (str): The stable, unique address of the record, for example `northwind-freight`.
        experience (str): The slug of the experience the testimonial belongs to; every testimonial has exactly one.
        quote (str): What the author said, in the author's own words and language, plain text without quotation marks. A
            translation never replaces it.
        quote_language (str): The ISO 639-1 code of the language the quote is written in, for example `cs`.
        translation (None | str): An English translation of the quote, plain text without quotation marks, stored only
            once the author has approved it; `null` without one. Refused when `quoteLanguage` is `en`.
        selected_for_homepage (bool): Shows the testimonial on the homepage. At most one testimonial is selected:
            selecting a second is refused with a conflict until the first is unselected.
        author_name (str): The name of the client or colleague who said it.
        author_role (str): The author's role, for example `Head of Operations`; the organization comes from the
            experience.
        position (int): Ascending order within the experience; ties are ordered by slug.
        author_photo_id (None | UUID): The identifier of the author's photo, an uploaded image; `null` without one.
        created_at (datetime.datetime):
        updated_at (datetime.datetime):
    """

    id: UUID
    slug: str
    experience: str
    quote: str
    quote_language: str
    translation: None | str
    selected_for_homepage: bool
    author_name: str
    author_role: str
    position: int
    author_photo_id: None | UUID
    created_at: datetime.datetime
    updated_at: datetime.datetime

    def to_dict(self) -> dict[str, Any]:
        id = str(self.id)

        slug = self.slug

        experience = self.experience

        quote = self.quote

        quote_language = self.quote_language

        translation: None | str
        translation = self.translation

        selected_for_homepage = self.selected_for_homepage

        author_name = self.author_name

        author_role = self.author_role

        position = self.position

        author_photo_id: None | str
        if isinstance(self.author_photo_id, UUID):
            author_photo_id = str(self.author_photo_id)
        else:
            author_photo_id = self.author_photo_id

        created_at = self.created_at.isoformat()

        updated_at = self.updated_at.isoformat()

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "id": id,
                "slug": slug,
                "experience": experience,
                "quote": quote,
                "quoteLanguage": quote_language,
                "translation": translation,
                "selectedForHomepage": selected_for_homepage,
                "authorName": author_name,
                "authorRole": author_role,
                "position": position,
                "authorPhotoId": author_photo_id,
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

        experience = d.pop("experience")

        quote = d.pop("quote")

        quote_language = d.pop("quoteLanguage")

        def _parse_translation(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        translation = _parse_translation(d.pop("translation"))

        selected_for_homepage = d.pop("selectedForHomepage")

        author_name = d.pop("authorName")

        author_role = d.pop("authorRole")

        position = d.pop("position")

        def _parse_author_photo_id(data: object) -> None | UUID:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                author_photo_id_type_0 = UUID(data)

                return author_photo_id_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | UUID, data)

        author_photo_id = _parse_author_photo_id(d.pop("authorPhotoId"))

        created_at = datetime.datetime.fromisoformat(d.pop("createdAt"))

        updated_at = datetime.datetime.fromisoformat(d.pop("updatedAt"))

        testimonial = cls(
            id=id,
            slug=slug,
            experience=experience,
            quote=quote,
            quote_language=quote_language,
            translation=translation,
            selected_for_homepage=selected_for_homepage,
            author_name=author_name,
            author_role=author_role,
            position=position,
            author_photo_id=author_photo_id,
            created_at=created_at,
            updated_at=updated_at,
        )

        return testimonial
