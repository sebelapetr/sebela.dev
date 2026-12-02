from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar, cast
from uuid import UUID

from attrs import define as _attrs_define

from ..types import UNSET, Unset

T = TypeVar("T", bound="FigureBlockProps")


@_attrs_define
class FigureBlockProps:
    """
    Attributes:
        image_id (UUID): The identifier of the uploaded image.
        alt (str): What the image shows, for readers who cannot see it.
        caption (str): The visible caption under the image.
        eyebrow (str | Unset): A short label above the heading, for example `Step two`.
        heading (str | Unset): The block's heading.
        intro (str | Unset): A sentence or two under the heading.
        image_dark_id (None | Unset | UUID): The identifier of an uploaded image shown instead in the dark theme, or
            `null` to show the same image in both themes.
    """

    image_id: UUID
    alt: str
    caption: str
    eyebrow: str | Unset = UNSET
    heading: str | Unset = UNSET
    intro: str | Unset = UNSET
    image_dark_id: None | Unset | UUID = UNSET

    def to_dict(self) -> dict[str, Any]:
        image_id = str(self.image_id)

        alt = self.alt

        caption = self.caption

        eyebrow = self.eyebrow

        heading = self.heading

        intro = self.intro

        image_dark_id: None | str | Unset
        if isinstance(self.image_dark_id, Unset):
            image_dark_id = UNSET
        elif isinstance(self.image_dark_id, UUID):
            image_dark_id = str(self.image_dark_id)
        else:
            image_dark_id = self.image_dark_id

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "imageId": image_id,
                "alt": alt,
                "caption": caption,
            }
        )
        if eyebrow is not UNSET:
            field_dict["eyebrow"] = eyebrow
        if heading is not UNSET:
            field_dict["heading"] = heading
        if intro is not UNSET:
            field_dict["intro"] = intro
        if image_dark_id is not UNSET:
            field_dict["imageDarkId"] = image_dark_id

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        image_id = UUID(d.pop("imageId"))

        alt = d.pop("alt")

        caption = d.pop("caption")

        eyebrow = d.pop("eyebrow", UNSET)

        heading = d.pop("heading", UNSET)

        intro = d.pop("intro", UNSET)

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

        figure_block_props = cls(
            image_id=image_id,
            alt=alt,
            caption=caption,
            eyebrow=eyebrow,
            heading=heading,
            intro=intro,
            image_dark_id=image_dark_id,
        )

        return figure_block_props
