from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, Self, TypeVar, cast

from attrs import define as _attrs_define

if TYPE_CHECKING:
    from ..models.pipeline_step_output import PipelineStepOutput


T = TypeVar("T", bound="PipelineBlockPropsOutput")


@_attrs_define
class PipelineBlockPropsOutput:
    """
    Attributes:
        title (None | str): A short heading shown above the block, or `null`.
        steps (list[PipelineStepOutput]): Two to twelve steps, in their order.
    """

    title: None | str
    steps: list[PipelineStepOutput]

    def to_dict(self) -> dict[str, Any]:
        title: None | str
        title = self.title

        steps = []
        for steps_item_data in self.steps:
            steps_item = steps_item_data.to_dict()
            steps.append(steps_item)

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "title": title,
                "steps": steps,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        from ..models.pipeline_step_output import PipelineStepOutput

        d = dict(src_dict)

        def _parse_title(data: object) -> None | str:
            if data is None:
                return data
            return cast(None | str, data)

        title = _parse_title(d.pop("title"))

        steps = []
        _steps = d.pop("steps")
        for steps_item_data in _steps:
            steps_item = PipelineStepOutput.from_dict(steps_item_data)

            steps.append(steps_item)

        pipeline_block_props_output = cls(
            title=title,
            steps=steps,
        )

        return pipeline_block_props_output
