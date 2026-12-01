from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, Self, TypeVar

from attrs import define as _attrs_define

from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.pipeline_example import PipelineExample
    from ..models.pipeline_scenario import PipelineScenario
    from ..models.pipeline_step import PipelineStep


T = TypeVar("T", bound="PipelineBlockProps")


@_attrs_define
class PipelineBlockProps:
    """
    Attributes:
        steps (list[PipelineStep]): Two to twelve steps, in their order; each with its own `id`.
        eyebrow (str | Unset): A short label above the heading, for example `Step two`.
        heading (str | Unset): The block's heading.
        intro (str | Unset): A sentence or two under the heading.
        example (PipelineExample | Unset):
        scenarios (list[PipelineScenario] | Unset): One to eight scenarios a visitor can play step by step.
        note (str | Unset): A visible note, required with scenarios: say that they are illustrative, not a live trace.
    """

    steps: list[PipelineStep]
    eyebrow: str | Unset = UNSET
    heading: str | Unset = UNSET
    intro: str | Unset = UNSET
    example: PipelineExample | Unset = UNSET
    scenarios: list[PipelineScenario] | Unset = UNSET
    note: str | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        steps = []
        for steps_item_data in self.steps:
            steps_item = steps_item_data.to_dict()
            steps.append(steps_item)

        eyebrow = self.eyebrow

        heading = self.heading

        intro = self.intro

        example: dict[str, Any] | Unset = UNSET
        if not isinstance(self.example, Unset):
            example = self.example.to_dict()

        scenarios: list[dict[str, Any]] | Unset = UNSET
        if not isinstance(self.scenarios, Unset):
            scenarios = []
            for scenarios_item_data in self.scenarios:
                scenarios_item = scenarios_item_data.to_dict()
                scenarios.append(scenarios_item)

        note = self.note

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "steps": steps,
            }
        )
        if eyebrow is not UNSET:
            field_dict["eyebrow"] = eyebrow
        if heading is not UNSET:
            field_dict["heading"] = heading
        if intro is not UNSET:
            field_dict["intro"] = intro
        if example is not UNSET:
            field_dict["example"] = example
        if scenarios is not UNSET:
            field_dict["scenarios"] = scenarios
        if note is not UNSET:
            field_dict["note"] = note

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        from ..models.pipeline_example import PipelineExample
        from ..models.pipeline_scenario import PipelineScenario
        from ..models.pipeline_step import PipelineStep

        d = dict(src_dict)
        steps = []
        _steps = d.pop("steps")
        for steps_item_data in _steps:
            steps_item = PipelineStep.from_dict(steps_item_data)

            steps.append(steps_item)

        eyebrow = d.pop("eyebrow", UNSET)

        heading = d.pop("heading", UNSET)

        intro = d.pop("intro", UNSET)

        _example = d.pop("example", UNSET)
        example: PipelineExample | Unset
        if isinstance(_example, Unset):
            example = UNSET
        else:
            example = PipelineExample.from_dict(_example)

        _scenarios = d.pop("scenarios", UNSET)
        scenarios: list[PipelineScenario] | Unset = UNSET
        if _scenarios is not UNSET:
            scenarios = []
            for scenarios_item_data in _scenarios:
                scenarios_item = PipelineScenario.from_dict(scenarios_item_data)

                scenarios.append(scenarios_item)

        note = d.pop("note", UNSET)

        pipeline_block_props = cls(
            steps=steps,
            eyebrow=eyebrow,
            heading=heading,
            intro=intro,
            example=example,
            scenarios=scenarios,
            note=note,
        )

        return pipeline_block_props
