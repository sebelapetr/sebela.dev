from __future__ import annotations

from collections.abc import Mapping
from typing import (
    TYPE_CHECKING,
    Any,
    Literal,
    Self,
    TypeVar,
    cast,
)

from attrs import define as _attrs_define

if TYPE_CHECKING:
    from ..models.gallery_block_props_output import GalleryBlockPropsOutput


T = TypeVar("T", bound="GalleryBlockOutput")


@_attrs_define
class GalleryBlockOutput:
    """Two to eight uploaded images as compact thumbnails, each opening large.

    Attributes:
        type_ (Literal['gallery']):
        props (GalleryBlockPropsOutput):
    """

    type_: Literal["gallery"]
    props: GalleryBlockPropsOutput

    def to_dict(self) -> dict[str, Any]:
        type_ = self.type_

        props = self.props.to_dict()

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "type": type_,
                "props": props,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        from ..models.gallery_block_props_output import GalleryBlockPropsOutput

        d = dict(src_dict)
        type_ = cast(Literal["gallery"], d.pop("type"))
        if type_ != "gallery":
            raise ValueError(f"type must match const 'gallery', got '{type_}'")

        props = GalleryBlockPropsOutput.from_dict(d.pop("props"))

        gallery_block_output = cls(
            type_=type_,
            props=props,
        )

        return gallery_block_output
