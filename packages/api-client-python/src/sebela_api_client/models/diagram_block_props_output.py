from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar, cast

from attrs import define as _attrs_define

T = TypeVar("T", bound="DiagramBlockPropsOutput")


@_attrs_define
class DiagramBlockPropsOutput:
    """
    Attributes:
        source (str): Mermaid source; the first line names the diagram type, for example `flowchart LR`. Allowed types:
            flowchart, graph, sequenceDiagram, classDiagram, stateDiagram, stateDiagram-v2, erDiagram, journey, gantt, pie,
            mindmap, timeline, quadrantChart, gitGraph. No directives, interactions, addresses, node metadata or HTML.
        description (str): The text alternative: what the diagram shows, for readers who cannot see it.
        caption (None | str): A visible caption under the block, or `null`.
    """

    source: str
    description: str
    caption: None | str

    def to_dict(self) -> dict[str, Any]:
        source = self.source

        description = self.description

        caption: None | str
        caption = self.caption

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "source": source,
                "description": description,
                "caption": caption,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        source = d.pop("source")

        description = d.pop("description")

        def _parse_caption(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        caption = _parse_caption(d.pop("caption"))

        diagram_block_props_output = cls(
            source=source,
            description=description,
            caption=caption,
        )

        return diagram_block_props_output
