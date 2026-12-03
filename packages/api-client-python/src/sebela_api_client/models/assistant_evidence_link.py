from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar

from attrs import define as _attrs_define

T = TypeVar("T", bound="AssistantEvidenceLink")


@_attrs_define
class AssistantEvidenceLink:
    """Where the evidence is explained, a path within the site; external addresses are rejected.

    Attributes:
        label (str): The text of the link, for example `Read the case study`.
        href (str): A path within the site, for example `/roadmap` or `/contact?topic=automation`. It starts with a
            single `/`; schemes, hosts, whitespace and backslashes are rejected.
    """

    label: str
    href: str

    def to_dict(self) -> dict[str, Any]:
        label = self.label

        href = self.href

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "label": label,
                "href": href,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        label = d.pop("label")

        href = d.pop("href")

        assistant_evidence_link = cls(
            label=label,
            href=href,
        )

        return assistant_evidence_link
