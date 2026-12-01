from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar, cast

from attrs import define as _attrs_define

T = TypeVar("T", bound="PipelineStepOutput")


@_attrs_define
class PipelineStepOutput:
    """
    Attributes:
        label (str): The step's name.
        description (None | str): What happens in the step, or `null`.
    """

    label: str
    description: None | str

    def to_dict(self) -> dict[str, Any]:
        label = self.label

        description: None | str
        description = self.description

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "label": label,
                "description": description,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        label = d.pop("label")

        def _parse_description(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        description = _parse_description(d.pop("description"))

        pipeline_step_output = cls(
            label=label,
            description=description,
        )

        return pipeline_step_output
