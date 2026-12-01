from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Self, TypeVar

from attrs import define as _attrs_define

T = TypeVar("T", bound="PipelineExample")


@_attrs_define
class PipelineExample:
    """
    Attributes:
        label (str): The example's name, for example `Example`.
        input_ (str): A sample input.
    """

    label: str
    input_: str

    def to_dict(self) -> dict[str, Any]:
        label = self.label

        input_ = self.input_

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "label": label,
                "input": input_,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        d = dict(src_dict)
        label = d.pop("label")

        input_ = d.pop("input")

        pipeline_example = cls(
            label=label,
            input_=input_,
        )

        return pipeline_example
