from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, Self, TypeVar

from attrs import define as _attrs_define

from ..models.gallery_block_props_layout import GalleryBlockPropsLayout
from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.gallery_item import GalleryItem


T = TypeVar("T", bound="GalleryBlockProps")


@_attrs_define
class GalleryBlockProps:
    """
    Attributes:
        items (list[GalleryItem]): Two to eight images in reading order; one image is a figure block.
        eyebrow (str | Unset): A short label above the heading, for example `Step two`.
        heading (str | Unset): The block's heading.
        intro (str | Unset): A sentence or two under the heading.
        layout (GalleryBlockPropsLayout | Unset): `grid` (the default) wraps the thumbnails into rows; `row` keeps them
            in one row. Default: GalleryBlockPropsLayout.GRID.
    """

    items: list[GalleryItem]
    eyebrow: str | Unset = UNSET
    heading: str | Unset = UNSET
    intro: str | Unset = UNSET
    layout: GalleryBlockPropsLayout | Unset = GalleryBlockPropsLayout.GRID

    def to_dict(self) -> dict[str, Any]:
        items = []
        for items_item_data in self.items:
            items_item = items_item_data.to_dict()
            items.append(items_item)

        eyebrow = self.eyebrow

        heading = self.heading

        intro = self.intro

        layout: str | Unset = UNSET
        if not isinstance(self.layout, Unset):
            layout = self.layout.value

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "items": items,
            }
        )
        if eyebrow is not UNSET:
            field_dict["eyebrow"] = eyebrow
        if heading is not UNSET:
            field_dict["heading"] = heading
        if intro is not UNSET:
            field_dict["intro"] = intro
        if layout is not UNSET:
            field_dict["layout"] = layout

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        from ..models.gallery_item import GalleryItem

        d = dict(src_dict)
        items = []
        _items = d.pop("items")
        for items_item_data in _items:
            items_item = GalleryItem.from_dict(items_item_data)

            items.append(items_item)

        eyebrow = d.pop("eyebrow", UNSET)

        heading = d.pop("heading", UNSET)

        intro = d.pop("intro", UNSET)

        _layout = d.pop("layout", UNSET)
        layout: GalleryBlockPropsLayout | Unset
        if isinstance(_layout, Unset):
            layout = UNSET
        else:
            layout = GalleryBlockPropsLayout(_layout)

        gallery_block_props = cls(
            items=items,
            eyebrow=eyebrow,
            heading=heading,
            intro=intro,
            layout=layout,
        )

        return gallery_block_props
