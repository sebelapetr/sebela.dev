from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar, cast

from attrs import define as _attrs_define

T = TypeVar("T", bound="ArchitecturePath")


@_attrs_define
class ArchitecturePath:
    """
    Attributes:
        id (str): The path's name within the diagram.
        label (str): The chip's text after `Follow:`, for example `A page view`.
        nodes (list[str]):
        edges (list[list[str]]): The connections it follows as `[from, to]`, either direction.
        caption (str): What the path shows; shown while it is selected.
    """

    id: str
    label: str
    nodes: list[str]
    edges: list[list[str]]
    caption: str

    def to_dict(self) -> dict[str, Any]:
        id = self.id

        label = self.label

        nodes = self.nodes

        edges = []
        for edges_item_data in self.edges:
            edges_item = edges_item_data

            edges.append(edges_item)

        caption = self.caption

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "id": id,
                "label": label,
                "nodes": nodes,
                "edges": edges,
                "caption": caption,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        id = d.pop("id")

        label = d.pop("label")

        nodes = cast(list[str], d.pop("nodes"))

        edges = []
        _edges = d.pop("edges")
        for edges_item_data in _edges:
            edges_item = cast(list[str], edges_item_data)

            edges.append(edges_item)

        caption = d.pop("caption")

        architecture_path = cls(
            id=id,
            label=label,
            nodes=nodes,
            edges=edges,
            caption=caption,
        )

        return architecture_path
