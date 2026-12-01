from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar

from attrs import define as _attrs_define

from ..models.pipeline_verdict import PipelineVerdict

T = TypeVar("T", bound="PipelineOutcome")


@_attrs_define
class PipelineOutcome:
    """
    Attributes:
        verdict (PipelineVerdict): `pass`, `block` (stops the scenario), `warn` or `info`; shown with an icon and a
            label.
        text (str): How the scenario ends.
    """

    verdict: PipelineVerdict
    text: str

    def to_dict(self) -> dict[str, Any]:
        verdict = self.verdict.value

        text = self.text

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "verdict": verdict,
                "text": text,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        verdict = PipelineVerdict(d.pop("verdict"))

        text = d.pop("text")

        pipeline_outcome = cls(
            verdict=verdict,
            text=text,
        )

        return pipeline_outcome
