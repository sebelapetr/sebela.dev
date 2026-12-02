from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar

from attrs import define as _attrs_define

from ..types import UNSET, Unset

T = TypeVar("T", bound="DiagramBlockProps")


@_attrs_define
class DiagramBlockProps:
    """
    Attributes:
        mermaid (str): Mermaid source; the first line names the diagram type, for example `flowchart LR`. Allowed types:
            flowchart, graph, sequenceDiagram, classDiagram, stateDiagram, stateDiagram-v2, erDiagram, journey, gantt, pie,
            mindmap, timeline, quadrantChart, gitGraph. No directives, interactions, addresses, node metadata or HTML. The
            source is also offered to readers as the text alternative.
        eyebrow (str | Unset): A short label above the heading, for example `Step two`.
        heading (str | Unset): The block's heading.
        intro (str | Unset): A sentence or two under the heading.
        caption (str | Unset): A visible caption under the block.
    """

    mermaid: str
    eyebrow: str | Unset = UNSET
    heading: str | Unset = UNSET
    intro: str | Unset = UNSET
    caption: str | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        mermaid = self.mermaid

        eyebrow = self.eyebrow

        heading = self.heading

        intro = self.intro

        caption = self.caption

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "mermaid": mermaid,
            }
        )
        if eyebrow is not UNSET:
            field_dict["eyebrow"] = eyebrow
        if heading is not UNSET:
            field_dict["heading"] = heading
        if intro is not UNSET:
            field_dict["intro"] = intro
        if caption is not UNSET:
            field_dict["caption"] = caption

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        mermaid = d.pop("mermaid")

        eyebrow = d.pop("eyebrow", UNSET)

        heading = d.pop("heading", UNSET)

        intro = d.pop("intro", UNSET)

        caption = d.pop("caption", UNSET)

        diagram_block_props = cls(
            mermaid=mermaid,
            eyebrow=eyebrow,
            heading=heading,
            intro=intro,
            caption=caption,
        )

        return diagram_block_props
