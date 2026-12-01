from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar, cast

from attrs import define as _attrs_define

from ..types import UNSET, Unset

T = TypeVar("T", bound="ArchitectureNode")


@_attrs_define
class ArchitectureNode:
    """
    Attributes:
        id (str): The node's name within the diagram, which edges refer to, for example `api`.
        label (str): The visible name of the component.
        layer (int): The tier the node is drawn in, 0 (the front, for example the client) to 5 (the back).
        description (None | str | Unset): What the component does, or `null`.
    """

    id: str
    label: str
    layer: int
    description: None | str | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        id = self.id

        label = self.label

        layer = self.layer

        description: None | str | Unset
        if isinstance(self.description, Unset):
            description = UNSET
        else:
            description = self.description

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "id": id,
                "label": label,
                "layer": layer,
            }
        )
        if description is not UNSET:
            field_dict["description"] = description

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        id = d.pop("id")

        label = d.pop("label")

        layer = d.pop("layer")

        def _parse_description(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        description = _parse_description(d.pop("description", UNSET))

        architecture_node = cls(
            id=id,
            label=label,
            layer=layer,
            description=description,
        )

        return architecture_node
