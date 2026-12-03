from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, Self, TypeVar

from attrs import define as _attrs_define

from ..models.gallery_block_props_output_layout import GalleryBlockPropsOutputLayout
from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.gallery_item_output import GalleryItemOutput


T = TypeVar("T", bound="GalleryBlockPropsOutput")


@_attrs_define
class GalleryBlockPropsOutput:
    """
    Attributes:
        items (list[GalleryItemOutput]): Two to eight images in reading order; one image is a figure block.
        layout (GalleryBlockPropsOutputLayout): `grid` (the default) wraps the thumbnails into rows; `row` keeps them in
            one row. Default: GalleryBlockPropsOutputLayout.GRID.
        eyebrow (str | Unset): A short label above the heading, for example `Step two`.
        heading (str | Unset): The block's heading.
        intro (str | Unset): A sentence or two under the heading.
    """

    items: list[GalleryItemOutput]
    layout: GalleryBlockPropsOutputLayout = GalleryBlockPropsOutputLayout.GRID
    eyebrow: str | Unset = UNSET
    heading: str | Unset = UNSET
    intro: str | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        items = []
        for items_item_data in self.items:
            items_item = items_item_data.to_dict()
            items.append(items_item)

        layout = self.layout.value

        eyebrow = self.eyebrow

        heading = self.heading

        intro = self.intro

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "items": items,
                "layout": layout,
            }
        )
        if eyebrow is not UNSET:
            field_dict["eyebrow"] = eyebrow
        if heading is not UNSET:
            field_dict["heading"] = heading
        if intro is not UNSET:
            field_dict["intro"] = intro

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        from ..models.gallery_item_output import GalleryItemOutput

        d = dict(src_dict)
        items = []
        _items = d.pop("items")
        for items_item_data in _items:
            items_item = GalleryItemOutput.from_dict(items_item_data)

            items.append(items_item)

        layout = GalleryBlockPropsOutputLayout(d.pop("layout"))

        eyebrow = d.pop("eyebrow", UNSET)

        heading = d.pop("heading", UNSET)

        intro = d.pop("intro", UNSET)

        gallery_block_props_output = cls(
            items=items,
            layout=layout,
            eyebrow=eyebrow,
            heading=heading,
            intro=intro,
        )

        return gallery_block_props_output
