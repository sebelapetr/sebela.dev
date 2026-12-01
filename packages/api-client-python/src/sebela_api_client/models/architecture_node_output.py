from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar, cast

from attrs import define as _attrs_define

T = TypeVar("T", bound="ArchitectureNodeOutput")


@_attrs_define
class ArchitectureNodeOutput:
    """
    Attributes:
        id (str): The node's name within the diagram, which edges refer to, for example `api`.
        label (str): The visible name of the component.
        layer (int): The tier the node is drawn in, 0 (the front, for example the client) to 5 (the back).
        description (None | str): What the component does, or `null`.
    """

    id: str
    label: str
    layer: int
    description: None | str

    def to_dict(self) -> dict[str, Any]:
        id = self.id

        label = self.label

        layer = self.layer

        description: None | str
        description = self.description

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "id": id,
                "label": label,
                "layer": layer,
                "description": description,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        id = d.pop("id")

        label = d.pop("label")

        layer = d.pop("layer")

        def _parse_description(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        description = _parse_description(d.pop("description"))

        architecture_node_output = cls(
            id=id,
            label=label,
            layer=layer,
            description=description,
        )

        return architecture_node_output
