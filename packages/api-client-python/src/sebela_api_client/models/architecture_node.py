from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar

from attrs import define as _attrs_define

from ..models.architecture_node_kind import ArchitectureNodeKind
from ..types import UNSET, Unset

T = TypeVar("T", bound="ArchitectureNode")


@_attrs_define
class ArchitectureNode:
    """
    Attributes:
        id (str): The node's name within the diagram, which edges and paths refer to, e.g. `api`.
        label (str): The visible name of the component.
        x (float): The left edge on a 1000-px-wide canvas, 0 to 1000.
        y (float): The top edge, 0 to 1000.
        sub (str | Unset): A short line under the name, for example the technology.
        eyebrow (str | Unset): A short label above the name.
        kind (ArchitectureNodeKind | Unset): What the component is; sets its style.
        w (float | Unset): The width, 40 to 1000 px.
        planned (bool | Unset): `true` for a component that is planned, not built; drawn dashed.
        details (str | Unset): What the component does; shown when the node is selected.
    """

    id: str
    label: str
    x: float
    y: float
    sub: str | Unset = UNSET
    eyebrow: str | Unset = UNSET
    kind: ArchitectureNodeKind | Unset = UNSET
    w: float | Unset = UNSET
    planned: bool | Unset = UNSET
    details: str | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        id = self.id

        label = self.label

        x = self.x

        y = self.y

        sub = self.sub

        eyebrow = self.eyebrow

        kind: str | Unset = UNSET
        if not isinstance(self.kind, Unset):
            kind = self.kind.value

        w = self.w

        planned = self.planned

        details = self.details

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "id": id,
                "label": label,
                "x": x,
                "y": y,
            }
        )
        if sub is not UNSET:
            field_dict["sub"] = sub
        if eyebrow is not UNSET:
            field_dict["eyebrow"] = eyebrow
        if kind is not UNSET:
            field_dict["kind"] = kind
        if w is not UNSET:
            field_dict["w"] = w
        if planned is not UNSET:
            field_dict["planned"] = planned
        if details is not UNSET:
            field_dict["details"] = details

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        id = d.pop("id")

        label = d.pop("label")

        x = d.pop("x")

        y = d.pop("y")

        sub = d.pop("sub", UNSET)

        eyebrow = d.pop("eyebrow", UNSET)

        _kind = d.pop("kind", UNSET)
        kind: ArchitectureNodeKind | Unset
        if isinstance(_kind, Unset):
            kind = UNSET
        else:
            kind = ArchitectureNodeKind(_kind)

        w = d.pop("w", UNSET)

        planned = d.pop("planned", UNSET)

        details = d.pop("details", UNSET)

        architecture_node = cls(
            id=id,
            label=label,
            x=x,
            y=y,
            sub=sub,
            eyebrow=eyebrow,
            kind=kind,
            w=w,
            planned=planned,
            details=details,
        )

        return architecture_node
