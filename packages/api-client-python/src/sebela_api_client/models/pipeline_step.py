from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar

from attrs import define as _attrs_define

from ..types import UNSET, Unset

T = TypeVar("T", bound="PipelineStep")


@_attrs_define
class PipelineStep:
    """
    Attributes:
        id (str): The step's name within the pipeline, which scenarios refer to.
        label (str): The step's visible name.
        does (str): What the step does.
        output (str | Unset): What the step hands on.
    """

    id: str
    label: str
    does: str
    output: str | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        id = self.id

        label = self.label

        does = self.does

        output = self.output

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "id": id,
                "label": label,
                "does": does,
            }
        )
        if output is not UNSET:
            field_dict["output"] = output

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        id = d.pop("id")

        label = d.pop("label")

        does = d.pop("does")

        output = d.pop("output", UNSET)

        pipeline_step = cls(
            id=id,
            label=label,
            does=does,
            output=output,
        )

        return pipeline_step
