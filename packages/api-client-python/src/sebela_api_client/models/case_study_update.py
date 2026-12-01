from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, Self, TypeVar

from attrs import define as _attrs_define

from ..types import UNSET, Unset

if TYPE_CHECKING:
    from ..models.case_study_figure import CaseStudyFigure


T = TypeVar("T", bound="CaseStudyUpdate")


@_attrs_define
class CaseStudyUpdate:
    """
    Attributes:
        role (str | Unset): The person's own role in the project or exploration, as plain text, for example `Lead
            engineer`.
        body (str | Unset): The long-form account of the project or exploration. Markdown, stored as written; never
            HTML.
        figures (list[CaseStudyFigure] | Unset): The figures the body can show, in their intended order. A sent list
            replaces every stored figure; an omitted one keeps them. Every `figure:` reference in the body must name one of
            them; a figure the body does not name is kept but not shown.
    """

    role: str | Unset = UNSET
    body: str | Unset = UNSET
    figures: list[CaseStudyFigure] | Unset = UNSET

    def to_dict(self) -> dict[str, Any]:
        role = self.role

        body = self.body

        figures: list[dict[str, Any]] | Unset = UNSET
        if not isinstance(self.figures, Unset):
            figures = []
            for figures_item_data in self.figures:
                figures_item = figures_item_data.to_dict()
                figures.append(figures_item)

        field_dict: dict[str, Any] = {}

        field_dict.update({})
        if role is not UNSET:
            field_dict["role"] = role
        if body is not UNSET:
            field_dict["body"] = body
        if figures is not UNSET:
            field_dict["figures"] = figures

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        from ..models.case_study_figure import CaseStudyFigure

        d = dict(src_dict)
        role = d.pop("role", UNSET)

        body = d.pop("body", UNSET)

        _figures = d.pop("figures", UNSET)
        figures: list[CaseStudyFigure] | Unset = UNSET
        if _figures is not UNSET:
            figures = []
            for figures_item_data in _figures:
                figures_item = CaseStudyFigure.from_dict(figures_item_data)

                figures.append(figures_item)

        case_study_update = cls(
            role=role,
            body=body,
            figures=figures,
        )

        return case_study_update
