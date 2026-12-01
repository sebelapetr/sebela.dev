from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, Self, TypeVar
from uuid import UUID

from attrs import define as _attrs_define

if TYPE_CHECKING:
    from ..models.architecture_block_output import ArchitectureBlockOutput
    from ..models.callout_block_output import CalloutBlockOutput
    from ..models.chart_block_output import ChartBlockOutput
    from ..models.code_block_output import CodeBlockOutput
    from ..models.comparison_block_output import ComparisonBlockOutput
    from ..models.diagram_block_output import DiagramBlockOutput
    from ..models.figure_block_output import FigureBlockOutput
    from ..models.markdown_block import MarkdownBlock
    from ..models.metrics_block_output import MetricsBlockOutput
    from ..models.pipeline_block_output import PipelineBlockOutput


T = TypeVar("T", bound="ExplorationCaseStudy")


@_attrs_define
class ExplorationCaseStudy:
    """
    Attributes:
        id (UUID):
        exploration (str): The slug of the exploration the case study explains.
        role (str): The person's own role in the project or exploration, as plain text, for example `Lead engineer`.
        blocks (list[ArchitectureBlockOutput | CalloutBlockOutput | ChartBlockOutput | CodeBlockOutput |
            ComparisonBlockOutput | DiagramBlockOutput | FigureBlockOutput | MarkdownBlock | MetricsBlockOutput |
            PipelineBlockOutput]): The page's content: up to 100 typed blocks in reading order, each `{ type, props }`.
            Empty only for a page migrated from a Markdown body without visible text.
        created_at (datetime.datetime):
        updated_at (datetime.datetime):
    """

    id: UUID
    exploration: str
    role: str
    blocks: list[
        ArchitectureBlockOutput
        | CalloutBlockOutput
        | ChartBlockOutput
        | CodeBlockOutput
        | ComparisonBlockOutput
        | DiagramBlockOutput
        | FigureBlockOutput
        | MarkdownBlock
        | MetricsBlockOutput
        | PipelineBlockOutput
    ]
    created_at: datetime.datetime
    updated_at: datetime.datetime

    def to_dict(self) -> dict[str, Any]:
        from ..models.architecture_block_output import ArchitectureBlockOutput
        from ..models.callout_block_output import CalloutBlockOutput
        from ..models.chart_block_output import ChartBlockOutput
        from ..models.comparison_block_output import ComparisonBlockOutput
        from ..models.diagram_block_output import DiagramBlockOutput
        from ..models.figure_block_output import FigureBlockOutput
        from ..models.markdown_block import MarkdownBlock
        from ..models.metrics_block_output import MetricsBlockOutput
        from ..models.pipeline_block_output import PipelineBlockOutput

        id = str(self.id)

        exploration = self.exploration

        role = self.role

        blocks = []
        for blocks_item_data in self.blocks:
            blocks_item: dict[str, Any]
            if (
                isinstance(blocks_item_data, MarkdownBlock)
                or isinstance(blocks_item_data, FigureBlockOutput)
                or isinstance(blocks_item_data, DiagramBlockOutput)
                or isinstance(blocks_item_data, MetricsBlockOutput)
                or isinstance(blocks_item_data, PipelineBlockOutput)
                or isinstance(blocks_item_data, ArchitectureBlockOutput)
                or isinstance(blocks_item_data, ChartBlockOutput)
                or isinstance(blocks_item_data, ComparisonBlockOutput)
                or isinstance(blocks_item_data, CalloutBlockOutput)
            ):
                blocks_item = blocks_item_data.to_dict()
            else:
                blocks_item = blocks_item_data.to_dict()

            blocks.append(blocks_item)

        created_at = self.created_at.isoformat()

        updated_at = self.updated_at.isoformat()

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "id": id,
                "exploration": exploration,
                "role": role,
                "blocks": blocks,
                "createdAt": created_at,
                "updatedAt": updated_at,
            }
        )

        return field_dict

    @classmethod
    def from_dict(cls, src_dict: Mapping[str, Any]) -> Self:
        from ..models.architecture_block_output import ArchitectureBlockOutput
        from ..models.callout_block_output import CalloutBlockOutput
        from ..models.chart_block_output import ChartBlockOutput
        from ..models.code_block_output import CodeBlockOutput
        from ..models.comparison_block_output import ComparisonBlockOutput
        from ..models.diagram_block_output import DiagramBlockOutput
        from ..models.figure_block_output import FigureBlockOutput
        from ..models.markdown_block import MarkdownBlock
        from ..models.metrics_block_output import MetricsBlockOutput
        from ..models.pipeline_block_output import PipelineBlockOutput

        d = dict(src_dict)
        id = UUID(d.pop("id"))

        exploration = d.pop("exploration")

        role = d.pop("role")

        blocks = []
        _blocks = d.pop("blocks")
        for blocks_item_data in _blocks:

            def _parse_blocks_item(
                data: object,
            ) -> (
                ArchitectureBlockOutput
                | CalloutBlockOutput
                | ChartBlockOutput
                | CodeBlockOutput
                | ComparisonBlockOutput
                | DiagramBlockOutput
                | FigureBlockOutput
                | MarkdownBlock
                | MetricsBlockOutput
                | PipelineBlockOutput
            ):
                try:
                    if not isinstance(data, dict):
                        raise TypeError()
                    componentsschemas_content_block_output_type_0 = (
                        MarkdownBlock.from_dict(data)
                    )

                    return componentsschemas_content_block_output_type_0
                except (TypeError, ValueError, AttributeError, KeyError):
                    pass
                try:
                    if not isinstance(data, dict):
                        raise TypeError()
                    componentsschemas_content_block_output_type_1 = (
                        FigureBlockOutput.from_dict(data)
                    )

                    return componentsschemas_content_block_output_type_1
                except (TypeError, ValueError, AttributeError, KeyError):
                    pass
                try:
                    if not isinstance(data, dict):
                        raise TypeError()
                    componentsschemas_content_block_output_type_2 = (
                        DiagramBlockOutput.from_dict(data)
                    )

                    return componentsschemas_content_block_output_type_2
                except (TypeError, ValueError, AttributeError, KeyError):
                    pass
                try:
                    if not isinstance(data, dict):
                        raise TypeError()
                    componentsschemas_content_block_output_type_3 = (
                        MetricsBlockOutput.from_dict(data)
                    )

                    return componentsschemas_content_block_output_type_3
                except (TypeError, ValueError, AttributeError, KeyError):
                    pass
                try:
                    if not isinstance(data, dict):
                        raise TypeError()
                    componentsschemas_content_block_output_type_4 = (
                        PipelineBlockOutput.from_dict(data)
                    )

                    return componentsschemas_content_block_output_type_4
                except (TypeError, ValueError, AttributeError, KeyError):
                    pass
                try:
                    if not isinstance(data, dict):
                        raise TypeError()
                    componentsschemas_content_block_output_type_5 = (
                        ArchitectureBlockOutput.from_dict(data)
                    )

                    return componentsschemas_content_block_output_type_5
                except (TypeError, ValueError, AttributeError, KeyError):
                    pass
                try:
                    if not isinstance(data, dict):
                        raise TypeError()
                    componentsschemas_content_block_output_type_6 = (
                        ChartBlockOutput.from_dict(data)
                    )

                    return componentsschemas_content_block_output_type_6
                except (TypeError, ValueError, AttributeError, KeyError):
                    pass
                try:
                    if not isinstance(data, dict):
                        raise TypeError()
                    componentsschemas_content_block_output_type_7 = (
                        ComparisonBlockOutput.from_dict(data)
                    )

                    return componentsschemas_content_block_output_type_7
                except (TypeError, ValueError, AttributeError, KeyError):
                    pass
                try:
                    if not isinstance(data, dict):
                        raise TypeError()
                    componentsschemas_content_block_output_type_8 = (
                        CalloutBlockOutput.from_dict(data)
                    )

                    return componentsschemas_content_block_output_type_8
                except (TypeError, ValueError, AttributeError, KeyError):
                    pass
                if not isinstance(data, dict):
                    raise TypeError()
                componentsschemas_content_block_output_type_9 = (
                    CodeBlockOutput.from_dict(data)
                )

                return componentsschemas_content_block_output_type_9

            blocks_item = _parse_blocks_item(blocks_item_data)

            blocks.append(blocks_item)

        created_at = datetime.datetime.fromisoformat(d.pop("createdAt"))

        updated_at = datetime.datetime.fromisoformat(d.pop("updatedAt"))

        exploration_case_study = cls(
            id=id,
            exploration=exploration,
            role=role,
            blocks=blocks,
            created_at=created_at,
            updated_at=updated_at,
        )

        return exploration_case_study
