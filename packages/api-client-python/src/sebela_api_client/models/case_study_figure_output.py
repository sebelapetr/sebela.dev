from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar, cast
from uuid import UUID

from attrs import define as _attrs_define

T = TypeVar("T", bound="CaseStudyFigureOutput")


@_attrs_define
class CaseStudyFigureOutput:
    """
    Attributes:
        key (str): The figure's name within its case study, for example `route-map`; the body refers to it as
            `![](figure:route-map)` on a line of its own.
        image_id (UUID): The identifier of the figure, an uploaded image.
        image_dark_id (None | UUID): The identifier of an uploaded image shown instead in the dark theme, or `null` to
            show the same image in both themes.
        alt (str): What the image shows, for readers who cannot see it.
        caption (str): The visible caption under the image. Plain text.
    """

    key: str
    image_id: UUID
    image_dark_id: None | UUID
    alt: str
    caption: str

    def to_dict(self) -> dict[str, Any]:
        key = self.key

        image_id = str(self.image_id)

        image_dark_id: None | str
        if isinstance(self.image_dark_id, UUID):
            image_dark_id = str(self.image_dark_id)
        else:
            image_dark_id = self.image_dark_id

        alt = self.alt

        caption = self.caption

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "key": key,
                "imageId": image_id,
                "imageDarkId": image_dark_id,
                "alt": alt,
                "caption": caption,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        key = d.pop("key")

        image_id = UUID(d.pop("imageId"))

        def _parse_image_dark_id(data: object) -> None | UUID:
            if data is None:
                return data
            try:
                if not isinstance(data, str):
                    raise TypeError()
                image_dark_id_type_0 = UUID(data)

                return image_dark_id_type_0
            except (TypeError, ValueError, AttributeError, KeyError):
                pass
            return cast(None | UUID, data)

        image_dark_id = _parse_image_dark_id(d.pop("imageDarkId"))

        alt = d.pop("alt")

        caption = d.pop("caption")

        case_study_figure_output = cls(
            key=key,
            image_id=image_id,
            image_dark_id=image_dark_id,
            alt=alt,
            caption=caption,
        )

        return case_study_figure_output
