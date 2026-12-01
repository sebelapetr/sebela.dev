from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar, cast

from attrs import define as _attrs_define

from ..types import UNSET, Unset

T = TypeVar("T", bound="DiagramBlockProps")


@_attrs_define
class DiagramBlockProps:
    """
    Attributes:
        source (str): Mermaid source; the first line names the diagram type, for example `flowchart LR`. Allowed types:
            flowchart, graph, sequenceDiagram, classDiagram, stateDiagram, stateDiagram-v2, erDiagram, journey, gantt, pie,
            mindmap, timeline, quadrantChart, gitGraph. No directives, interactions, addresses, node metadata or HTML.
        description (str): The text alternative: what the diagram shows, for readers who cannot see it.
        caption (None | str | Unset): A visible caption under the block, or `null`.
    """

    source: str
    description: str
    caption: None | str | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        source = self.source

        description = self.description

        caption: None | str | Unset
        if isinstance(self.caption, Unset):
            caption = UNSET
        else:
            caption = self.caption

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "source": source,
                "description": description,
            }
        )
        if caption is not UNSET:
            field_dict["caption"] = caption

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        source = d.pop("source")

        description = d.pop("description")

        def _parse_caption(data: object) -> None | str | Unset:
            if data is None:
                return data
            if isinstance(data, Unset):
                return data
            return cast(None | str | Unset, data)

        caption = _parse_caption(d.pop("caption", UNSET))

        diagram_block_props = cls(
            source=source,
            description=description,
            caption=caption,
        )

        return diagram_block_props
