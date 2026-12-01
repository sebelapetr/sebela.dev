from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, Self, TypeVar

from attrs import define as _attrs_define

from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.architecture_edge import ArchitectureEdge
    from ..models.architecture_node import ArchitectureNode
    from ..models.architecture_path import ArchitecturePath


T = TypeVar("T", bound="ArchitectureBlockProps")


@_attrs_define
class ArchitectureBlockProps:
    """
    Attributes:
        nodes (list[ArchitectureNode]): Two to thirty components, each with its own `id`.
        edges (list[ArchitectureEdge]): Up to sixty connections between two different nodes.
        eyebrow (str | Unset): A short label above the heading, for example `Step two`.
        heading (str | Unset): The block's heading.
        intro (str | Unset): A sentence or two under the heading.
        paths (list[ArchitecturePath] | Unset): One to eight paths a visitor can follow through the diagram.
    """

    nodes: list[ArchitectureNode]
    edges: list[ArchitectureEdge]
    eyebrow: str | Unset = UNSET
    heading: str | Unset = UNSET
    intro: str | Unset = UNSET
    paths: list[ArchitecturePath] | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        nodes = []
        for nodes_item_data in self.nodes:
            nodes_item = nodes_item_data.to_dict()
            nodes.append(nodes_item)

        edges = []
        for edges_item_data in self.edges:
            edges_item = edges_item_data.to_dict()
            edges.append(edges_item)

        eyebrow = self.eyebrow

        heading = self.heading

        intro = self.intro

        paths: list[dict[str, Any]] | Unset = UNSET
        if not isinstance(self.paths, Unset):
            paths = []
            for paths_item_data in self.paths:
                paths_item = paths_item_data.to_dict()
                paths.append(paths_item)

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "nodes": nodes,
                "edges": edges,
            }
        )
        if eyebrow is not UNSET:
            field_dict["eyebrow"] = eyebrow
        if heading is not UNSET:
            field_dict["heading"] = heading
        if intro is not UNSET:
            field_dict["intro"] = intro
        if paths is not UNSET:
            field_dict["paths"] = paths

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        from ..models.architecture_edge import ArchitectureEdge
        from ..models.architecture_node import ArchitectureNode
        from ..models.architecture_path import ArchitecturePath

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

        eyebrow = d.pop("eyebrow", UNSET)

        heading = d.pop("heading", UNSET)

        intro = d.pop("intro", UNSET)

        _paths = d.pop("paths", UNSET)
        paths: list[ArchitecturePath] | Unset = UNSET
        if _paths is not UNSET:
            paths = []
            for paths_item_data in _paths:
                paths_item = ArchitecturePath.from_dict(paths_item_data)

                paths.append(paths_item)

        architecture_block_props = cls(
            nodes=nodes,
            edges=edges,
            eyebrow=eyebrow,
            heading=heading,
            intro=intro,
            paths=paths,
        )

        return architecture_block_props
