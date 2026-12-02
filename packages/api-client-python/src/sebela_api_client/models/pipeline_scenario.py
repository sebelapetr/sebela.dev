from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, Self, TypeVar

from attrs import define as _attrs_define

if TYPE_CHECKING:
    from ..models.pipeline_outcome import PipelineOutcome
    from ..models.pipeline_scenario_step import PipelineScenarioStep


T = TypeVar("T", bound="PipelineScenario")


@_attrs_define
class PipelineScenario:
    """
    Attributes:
        id (str): The scenario's name within the pipeline.
        label (str): The scenario's visible name, for example `An injection attempt`.
        input_ (str): What enters the pipeline.
        steps (list[PipelineScenarioStep]): The steps the scenario reaches, in pipeline order. It may stop early; steps
            it does not reach are shown as not reached.
        outcome (PipelineOutcome):
    """

    id: str
    label: str
    input_: str
    steps: list[PipelineScenarioStep]
    outcome: PipelineOutcome

    def to_dict(self) -> dict[str, Any]:
        id = self.id

        label = self.label

        input_ = self.input_

        steps = []
        for steps_item_data in self.steps:
            steps_item = steps_item_data.to_dict()
            steps.append(steps_item)

        outcome = self.outcome.to_dict()

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "id": id,
                "label": label,
                "input": input_,
                "steps": steps,
                "outcome": outcome,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        from ..models.pipeline_outcome import PipelineOutcome
        from ..models.pipeline_scenario_step import PipelineScenarioStep

        d = dict(src_dict)
        id = d.pop("id")

        label = d.pop("label")

        input_ = d.pop("input")

        steps = []
        _steps = d.pop("steps")
        for steps_item_data in _steps:
            steps_item = PipelineScenarioStep.from_dict(steps_item_data)

            steps.append(steps_item)

        outcome = PipelineOutcome.from_dict(d.pop("outcome"))

        pipeline_scenario = cls(
            id=id,
            label=label,
            input_=input_,
            steps=steps,
            outcome=outcome,
        )

        return pipeline_scenario
