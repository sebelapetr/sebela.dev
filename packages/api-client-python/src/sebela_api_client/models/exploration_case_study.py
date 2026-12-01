from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, Self, TypeVar
from uuid import UUID

from attrs import define as _attrs_define

if TYPE_CHECKING:
    from ..models.case_study_figure_output import CaseStudyFigureOutput


T = TypeVar("T", bound="ExplorationCaseStudy")


@_attrs_define
class ExplorationCaseStudy:
    """
    Attributes:
        id (UUID):
        exploration (str): The slug of the exploration the case study explains.
        role (str): The person's own role in the project or exploration, as plain text, for example `Lead engineer`.
        body (str): The long-form account of the project or exploration. Markdown, stored as written; never HTML.
        figures (list[CaseStudyFigureOutput]): The figures the body can show, in their intended order. A sent list
            replaces every stored figure; an omitted one keeps them. Every `figure:` reference in the body must name one of
            them; a figure the body does not name is kept but not shown.
        created_at (datetime.datetime):
        updated_at (datetime.datetime):
    """

    id: UUID
    exploration: str
    role: str
    body: str
    figures: list[CaseStudyFigureOutput]
    created_at: datetime.datetime
    updated_at: datetime.datetime

    def to_dict(self) -> dict[str, Any]:
        id = str(self.id)

        exploration = self.exploration

        role = self.role

        body = self.body

        figures = []
        for figures_item_data in self.figures:
            figures_item = figures_item_data.to_dict()
            figures.append(figures_item)

        created_at = self.created_at.isoformat()

        updated_at = self.updated_at.isoformat()

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "id": id,
                "exploration": exploration,
                "role": role,
                "body": body,
                "figures": figures,
                "createdAt": created_at,
                "updatedAt": updated_at,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        from ..models.case_study_figure_output import CaseStudyFigureOutput

        d = dict(src_dict)
        id = UUID(d.pop("id"))

        exploration = d.pop("exploration")

        role = d.pop("role")

        body = d.pop("body")

        figures = []
        _figures = d.pop("figures")
        for figures_item_data in _figures:
            figures_item = CaseStudyFigureOutput.from_dict(figures_item_data)

            figures.append(figures_item)

        created_at = datetime.datetime.fromisoformat(d.pop("createdAt"))

        updated_at = datetime.datetime.fromisoformat(d.pop("updatedAt"))

        exploration_case_study = cls(
            id=id,
            exploration=exploration,
            role=role,
            body=body,
            figures=figures,
            created_at=created_at,
            updated_at=updated_at,
        )

        return exploration_case_study
