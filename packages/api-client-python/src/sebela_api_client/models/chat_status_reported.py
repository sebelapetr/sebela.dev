from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar

from attrs import define as _attrs_define

T = TypeVar("T", bound="ChatStatusReported")


@_attrs_define
class ChatStatusReported:
    """
    Attributes:
        recorded (bool):
    """

    recorded: bool

    def to_dict(self) -> dict[str, Any]:
        recorded = self.recorded

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "recorded": recorded,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        recorded = d.pop("recorded")

        chat_status_reported = cls(
            recorded=recorded,
        )

        return chat_status_reported
