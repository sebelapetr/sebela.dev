from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, Self, TypeVar

from attrs import define as _attrs_define

if TYPE_CHECKING:
    from ..models.assistant_evidence_item import AssistantEvidenceItem
    from ..models.assistant_evidence_link import AssistantEvidenceLink


T = TypeVar("T", bound="AssistantEvidence")


@_attrs_define
class AssistantEvidence:
    """Evaluation evidence of the website's assistant, shown under the hero chat. The numbers match the latest accepted
    evaluation run described in the site's case study.

        Attributes:
            label (str): Plain text: what the evidence is about.
            status (str): Plain text: the word of the status tag, for example `Passing`.
            items (list[AssistantEvidenceItem]): Two or three numbers, in their intended order.
            link (AssistantEvidenceLink): Where the evidence is explained, a path within the site; external addresses are
                rejected.
    """

    label: str
    status: str
    items: list[AssistantEvidenceItem]
    link: AssistantEvidenceLink

    def to_dict(self) -> dict[str, Any]:
        label = self.label

        status = self.status

        items = []
        for items_item_data in self.items:
            items_item = items_item_data.to_dict()
            items.append(items_item)

        link = self.link.to_dict()

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "label": label,
                "status": status,
                "items": items,
                "link": link,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        from ..models.assistant_evidence_item import AssistantEvidenceItem
        from ..models.assistant_evidence_link import AssistantEvidenceLink

        d = dict(src_dict)
        label = d.pop("label")

        status = d.pop("status")

        items = []
        _items = d.pop("items")
        for items_item_data in _items:
            items_item = AssistantEvidenceItem.from_dict(items_item_data)

            items.append(items_item)

        link = AssistantEvidenceLink.from_dict(d.pop("link"))

        assistant_evidence = cls(
            label=label,
            status=status,
            items=items,
            link=link,
        )

        return assistant_evidence
