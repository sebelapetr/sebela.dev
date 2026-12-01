from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, Self, TypeVar, cast

from attrs import define as _attrs_define

if TYPE_CHECKING:
    from ..models.architecture_edge_output import ArchitectureEdgeOutput
    from ..models.architecture_node_output import ArchitectureNodeOutput


T = TypeVar("T", bound="ArchitectureBlockPropsOutput")


@_attrs_define
class ArchitectureBlockPropsOutput:
    """
    Attributes:
        title (None | str): A short heading shown above the block, or `null`.
        nodes (list[ArchitectureNodeOutput]): Two to thirty components, each with its own `id`.
        edges (list[ArchitectureEdgeOutput]): Up to sixty connections between two different nodes.
    """

    title: None | str
    nodes: list[ArchitectureNodeOutput]
    edges: list[ArchitectureEdgeOutput]

    def to_dict(self) -> dict[str, Any]:
        title: None | str
        title = self.title

        nodes = []
        for nodes_item_data in self.nodes:
            nodes_item = nodes_item_data.to_dict()
            nodes.append(nodes_item)

        edges = []
        for edges_item_data in self.edges:
            edges_item = edges_item_data.to_dict()
            edges.append(edges_item)

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "title": title,
                "nodes": nodes,
                "edges": edges,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        from ..models.architecture_edge_output import ArchitectureEdgeOutput
        from ..models.architecture_node_output import ArchitectureNodeOutput

        d = dict(src_dict)

        def _parse_title(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        title = _parse_title(d.pop("title"))

        nodes = []
        _nodes = d.pop("nodes")
        for nodes_item_data in _nodes:
            nodes_item = ArchitectureNodeOutput.from_dict(nodes_item_data)

            nodes.append(nodes_item)

        edges = []
        _edges = d.pop("edges")
        for edges_item_data in _edges:
            edges_item = ArchitectureEdgeOutput.from_dict(edges_item_data)

            edges.append(edges_item)

        architecture_block_props_output = cls(
            title=title,
            nodes=nodes,
            edges=edges,
        )

        return architecture_block_props_output
