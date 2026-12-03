from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar

from attrs import define as _attrs_define

T = TypeVar("T", bound="AssistantEvidenceItem")


@_attrs_define
class AssistantEvidenceItem:
    """One number of the assistant evidence.

    Attributes:
        value (str): The number as shown, at most eight characters, for example `42/42` or `1.2 s`.
        label (str): What the number measures, for example `test cases passed`.
    """

    value: str
    label: str

    def to_dict(self) -> dict[str, Any]:
        value = self.value

        label = self.label

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "value": value,
                "label": label,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        value = d.pop("value")

        label = d.pop("label")

        assistant_evidence_item = cls(
            value=value,
            label=label,
        )

        return assistant_evidence_item
