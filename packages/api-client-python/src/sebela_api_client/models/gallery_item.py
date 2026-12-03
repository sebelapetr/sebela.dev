from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar, cast
from uuid import UUID

from attrs import define as _attrs_define

from ..types import UNSET, Unset

T = TypeVar("T", bound="GalleryItem")


@_attrs_define
class GalleryItem:
    """
    Attributes:
        image_id (UUID): The identifier of the uploaded image.
        alt (str): What the image shows, for readers who cannot see it.
        image_dark_id (None | Unset | UUID): The identifier of an uploaded image shown instead in the dark theme, or
            `null` to show the same image in both themes.
        caption (str | Unset): A short visible caption under the thumbnail.
    """

    image_id: UUID
    alt: str
    image_dark_id: None | Unset | UUID = UNSET
    caption: str | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        image_id = str(self.image_id)

        alt = self.alt

        image_dark_id: None | str | Unset
        if isinstance(self.image_dark_id, Unset):
            image_dark_id = UNSET
        elif isinstance(self.image_dark_id, UUID):
            image_dark_id = str(self.image_dark_id)
        else:
            image_dark_id = self.image_dark_id

        caption = self.caption

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "imageId": image_id,
                "alt": alt,
            }
        )
        if image_dark_id is not UNSET:
            field_dict["imageDarkId"] = image_dark_id
        if caption is not UNSET:
            field_dict["caption"] = caption

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        image_id = UUID(d.pop("imageId"))

        alt = d.pop("alt")

        def _parse_image_dark_id(data: object) -> None | Unset | UUID:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                image_dark_id_type_0 = UUID(data)

                return image_dark_id_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | Unset | UUID, data)

        image_dark_id = _parse_image_dark_id(d.pop("imageDarkId", UNSET))

        caption = d.pop("caption", UNSET)

        gallery_item = cls(
            image_id=image_id,
            alt=alt,
            image_dark_id=image_dark_id,
            caption=caption,
        )

        return gallery_item
