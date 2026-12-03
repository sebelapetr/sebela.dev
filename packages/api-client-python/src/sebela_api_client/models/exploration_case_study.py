from __future__ import annotations

import datetime
from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, Self, TypeVar
from uuid import UUID

from attrs import define as _attrs_define

if TYPE_CHECKING:
    from ..models.architecture_block import ArchitectureBlock
    from ..models.callout_block import CalloutBlock
    from ..models.chart_block import ChartBlock
    from ..models.code_block import CodeBlock
    from ..models.comparison_block import ComparisonBlock
    from ..models.diagram_block import DiagramBlock
    from ..models.figure_block_output import FigureBlockOutput
    from ..models.gallery_block_output import GalleryBlockOutput
    from ..models.markdown_block import MarkdownBlock
    from ..models.metrics_block import MetricsBlock
    from ..models.pipeline_block import PipelineBlock


T = TypeVar("T", bound="ExplorationCaseStudy")


@_attrs_define
class ExplorationCaseStudy:
    """
    Attributes:
        id (UUID):
        exploration (str): The slug of the exploration the case study explains.
        role (str): The person's own role in the project or exploration, as plain text, for example `Lead engineer`.
        blocks (list[ArchitectureBlock | CalloutBlock | ChartBlock | CodeBlock | ComparisonBlock | DiagramBlock |
            FigureBlockOutput | GalleryBlockOutput | MarkdownBlock | MetricsBlock | PipelineBlock]): The page's content: up
            to 100 typed blocks in reading order, each `{ type, props }`. Empty only for a page migrated from a Markdown
            body without visible text.
        created_at (datetime.datetime):
        updated_at (datetime.datetime):
    """

    id: UUID
    exploration: str
    role: str
    blocks: list[
        ArchitectureBlock
        | CalloutBlock
        | ChartBlock
        | CodeBlock
        | ComparisonBlock
        | DiagramBlock
        | FigureBlockOutput
        | GalleryBlockOutput
        | MarkdownBlock
        | MetricsBlock
        | PipelineBlock
    ]
    created_at: datetime.datetime
    updated_at: datetime.datetime

    def to_dict(self) -> dict[str, Any]:
        from ..models.architecture_block import ArchitectureBlock
        from ..models.callout_block import CalloutBlock
        from ..models.code_block import CodeBlock
        from ..models.comparison_block import ComparisonBlock
        from ..models.diagram_block import DiagramBlock
        from ..models.figure_block_output import FigureBlockOutput
        from ..models.gallery_block_output import GalleryBlockOutput
        from ..models.markdown_block import MarkdownBlock
        from ..models.metrics_block import MetricsBlock
        from ..models.pipeline_block import PipelineBlock

        id = str(self.id)

        exploration = self.exploration

        role = self.role

        blocks = []
        for blocks_item_data in self.blocks:
            blocks_item: dict[str, Any]
            if (
                isinstance(blocks_item_data, MarkdownBlock)
                or isinstance(blocks_item_data, FigureBlockOutput)
                or isinstance(blocks_item_data, GalleryBlockOutput)
                or isinstance(blocks_item_data, DiagramBlock)
                or isinstance(blocks_item_data, CalloutBlock)
                or isinstance(blocks_item_data, CodeBlock)
                or isinstance(blocks_item_data, MetricsBlock)
                or isinstance(blocks_item_data, ComparisonBlock)
                or isinstance(blocks_item_data, PipelineBlock)
                or isinstance(blocks_item_data, ArchitectureBlock)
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
        from ..models.architecture_block import ArchitectureBlock
        from ..models.callout_block import CalloutBlock
        from ..models.chart_block import ChartBlock
        from ..models.code_block import CodeBlock
        from ..models.comparison_block import ComparisonBlock
        from ..models.diagram_block import DiagramBlock
        from ..models.figure_block_output import FigureBlockOutput
        from ..models.gallery_block_output import GalleryBlockOutput
        from ..models.markdown_block import MarkdownBlock
        from ..models.metrics_block import MetricsBlock
        from ..models.pipeline_block import PipelineBlock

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
                ArchitectureBlock
                | CalloutBlock
                | ChartBlock
                | CodeBlock
                | ComparisonBlock
                | DiagramBlock
                | FigureBlockOutput
                | GalleryBlockOutput
                | MarkdownBlock
                | MetricsBlock
                | PipelineBlock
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
                        GalleryBlockOutput.from_dict(data)
                    )

                    return componentsschemas_content_block_output_type_2
                except (TypeError, ValueError, AttributeError, KeyError):
                    pass
                try:
                    if not isinstance(data, dict):
                        raise TypeError()
                    componentsschemas_content_block_output_type_3 = (
                        DiagramBlock.from_dict(data)
                    )

                    return componentsschemas_content_block_output_type_3
                except (TypeError, ValueError, AttributeError, KeyError):
                    pass
                try:
                    if not isinstance(data, dict):
                        raise TypeError()
                    componentsschemas_content_block_output_type_4 = (
                        CalloutBlock.from_dict(data)
                    )

                    return componentsschemas_content_block_output_type_4
                except (TypeError, ValueError, AttributeError, KeyError):
                    pass
                try:
                    if not isinstance(data, dict):
                        raise TypeError()
                    componentsschemas_content_block_output_type_5 = CodeBlock.from_dict(
                        data
                    )

                    return componentsschemas_content_block_output_type_5
                except (TypeError, ValueError, AttributeError, KeyError):
                    pass
                try:
                    if not isinstance(data, dict):
                        raise TypeError()
                    componentsschemas_content_block_output_type_6 = (
                        MetricsBlock.from_dict(data)
                    )

                    return componentsschemas_content_block_output_type_6
                except (TypeError, ValueError, AttributeError, KeyError):
                    pass
                try:
                    if not isinstance(data, dict):
                        raise TypeError()
                    componentsschemas_content_block_output_type_7 = (
                        ComparisonBlock.from_dict(data)
                    )

                    return componentsschemas_content_block_output_type_7
                except (TypeError, ValueError, AttributeError, KeyError):
                    pass
                try:
                    if not isinstance(data, dict):
                        raise TypeError()
                    componentsschemas_content_block_output_type_8 = (
                        PipelineBlock.from_dict(data)
                    )

                    return componentsschemas_content_block_output_type_8
                except (TypeError, ValueError, AttributeError, KeyError):
                    pass
                try:
                    if not isinstance(data, dict):
                        raise TypeError()
                    componentsschemas_content_block_output_type_9 = (
                        ArchitectureBlock.from_dict(data)
                    )

                    return componentsschemas_content_block_output_type_9
                except (TypeError, ValueError, AttributeError, KeyError):
                    pass
                if not isinstance(data, dict):
                    raise TypeError()
                componentsschemas_content_block_output_type_10 = ChartBlock.from_dict(
                    data
                )

                return componentsschemas_content_block_output_type_10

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
