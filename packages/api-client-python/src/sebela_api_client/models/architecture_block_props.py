from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, Self, TypeVar, cast

from attrs import define as _attrs_define

from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.architecture_edge import ArchitectureEdge
    from ..models.architecture_node import ArchitectureNode


T = TypeVar("T", bound="ArchitectureBlockProps")


@_attrs_define
class ArchitectureBlockProps:
    """
    Attributes:
        nodes (list[ArchitectureNode]): Two to thirty components, each with its own `id`.
        edges (list[ArchitectureEdge]): Up to sixty connections between two different nodes.
        title (None | str | Unset): A short heading shown above the block, or `null`.
    """

    nodes: list[ArchitectureNode]
    edges: list[ArchitectureEdge]
    title: None | str | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        nodes = []
        for nodes_item_data in self.nodes:
            nodes_item = nodes_item_data.to_dict()
            nodes.append(nodes_item)

        edges = []
        for edges_item_data in self.edges:
            edges_item = edges_item_data.to_dict()
            edges.append(edges_item)

        title: None | str | Unset
        if isinstance(self.title, Unset):
            title = UNSET
        else:
            title = self.title

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "nodes": nodes,
                "edges": edges,
            }
        )
        if title is not UNSET:
            field_dict["title"] = title

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        from ..models.architecture_edge import ArchitectureEdge
        from ..models.architecture_node import ArchitectureNode

        d = dict(src_dict)
        nodes = []
        _nodes = d.pop("nodes")
        for nodes_item_data in _nodes:
            nodes_item = ArchitectureNode.from_dict(nodes_item_data)

            nodes.append(nodes_item)

        edges = []
        _edges = d.pop("edges")
        for edges_item_data in _edges:
            edges_item = ArchitectureEdge.from_dict(edges_item_data)

            edges.append(edges_item)

        def _parse_title(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        title = _parse_title(d.pop("title", UNSET))

        architecture_block_props = cls(
            nodes=nodes,
            edges=edges,
            title=title,
        )

        return architecture_block_props
