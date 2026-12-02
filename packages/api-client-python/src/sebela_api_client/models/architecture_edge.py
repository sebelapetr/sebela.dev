from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar

from attrs import define as _attrs_define

from ..types import UNSET, Unset

T = TypeVar("T", bound="ArchitectureEdge")


@_attrs_define
class ArchitectureEdge:
    """
    Attributes:
        from_ (str): The `id` of the node the connection starts at.
        to (str): The `id` of the node the connection leads to.
        label (str | Unset): What flows along the connection, for example `HTTP`.
        planned (bool | Unset): `true` for a planned connection; drawn dashed.
        both (bool | Unset): `true` when it flows both ways.
    """

    from_: str
    to: str
    label: str | Unset = UNSET
    planned: bool | Unset = UNSET
    both: bool | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        from_ = self.from_

        to = self.to

        label = self.label

        planned = self.planned

        both = self.both

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "from": from_,
                "to": to,
            }
        )
        if label is not UNSET:
            field_dict["label"] = label
        if planned is not UNSET:
            field_dict["planned"] = planned
        if both is not UNSET:
            field_dict["both"] = both

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        from_ = d.pop("from")

        to = d.pop("to")

        label = d.pop("label", UNSET)

        planned = d.pop("planned", UNSET)

        both = d.pop("both", UNSET)

        architecture_edge = cls(
            from_=from_,
            to=to,
            label=label,
            planned=planned,
            both=both,
        )

        return architecture_edge
