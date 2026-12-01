from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar, cast

from attrs import define as _attrs_define

T = TypeVar("T", bound="ArchitectureEdgeOutput")


@_attrs_define
class ArchitectureEdgeOutput:
    """
    Attributes:
        from_ (str): The `id` of the node the connection starts at.
        to (str): The `id` of the node the connection leads to.
        label (None | str): What flows along the connection, for example `HTTP`, or `null`.
    """

    from_: str
    to: str
    label: None | str

    def to_dict(self) -> dict[str, Any]:
        from_ = self.from_

        to = self.to

        label: None | str
        label = self.label

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "from": from_,
                "to": to,
                "label": label,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        from_ = d.pop("from")

        to = d.pop("to")

        def _parse_label(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        label = _parse_label(d.pop("label"))

        architecture_edge_output = cls(
            from_=from_,
            to=to,
            label=label,
        )

        return architecture_edge_output
