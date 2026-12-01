from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar

from attrs import define as _attrs_define

from ..models.pipeline_verdict import PipelineVerdict

T = TypeVar("T", bound="PipelineScenarioStep")


@_attrs_define
class PipelineScenarioStep:
    """
    Attributes:
        stage (str): The `id` of the step this is.
        verdict (PipelineVerdict): `pass`, `block` (stops the scenario), `warn` or `info`; shown with an icon and a
            label.
        text (str): What happened at the step.
    """

    stage: str
    verdict: PipelineVerdict
    text: str

    def to_dict(self) -> dict[str, Any]:
        stage = self.stage

        verdict = self.verdict.value

        text = self.text

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "stage": stage,
                "verdict": verdict,
                "text": text,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        stage = d.pop("stage")

        verdict = PipelineVerdict(d.pop("verdict"))

        text = d.pop("text")

        pipeline_scenario_step = cls(
            stage=stage,
            verdict=verdict,
            text=text,
        )

        return pipeline_scenario_step
