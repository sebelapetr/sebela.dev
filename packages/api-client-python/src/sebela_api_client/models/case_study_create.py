from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any, Self, TypeVar

from attrs import define as _attrs_define

if TYPE_CHECKING:
    from ..models.architecture_block import ArchitectureBlock
    from ..models.callout_block import CalloutBlock
    from ..models.chart_block import ChartBlock
    from ..models.code_block import CodeBlock
    from ..models.comparison_block import ComparisonBlock
    from ..models.diagram_block import DiagramBlock
    from ..models.figure_block import FigureBlock
    from ..models.gallery_block import GalleryBlock
    from ..models.markdown_block import MarkdownBlock
    from ..models.metrics_block import MetricsBlock
    from ..models.pipeline_block import PipelineBlock


T = TypeVar("T", bound="CaseStudyCreate")


@_attrs_define
class CaseStudyCreate:
    """
    Attributes:
        role (str): The person's own role in the project or exploration, as plain text, for example `Lead engineer`.
        blocks (list[ArchitectureBlock | CalloutBlock | ChartBlock | CodeBlock | ComparisonBlock | DiagramBlock |
            FigureBlock | GalleryBlock | MarkdownBlock | MetricsBlock | PipelineBlock]): The page's content: one to 100
            typed blocks in reading order. Each is `{ type, props }`; unknown types and props are refused. Together the
            blocks are at most 64000 characters long, counted as their JSON.
    """

    role: str
    blocks: list[
        ArchitectureBlock
        | CalloutBlock
        | ChartBlock
        | CodeBlock
        | ComparisonBlock
        | DiagramBlock
        | FigureBlock
        | GalleryBlock
        | MarkdownBlock
        | MetricsBlock
        | PipelineBlock
    ]

    def to_dict(self) -> dict[str, Any]:
        from ..models.architecture_block import ArchitectureBlock
        from ..models.callout_block import CalloutBlock
        from ..models.code_block import CodeBlock
        from ..models.comparison_block import ComparisonBlock
        from ..models.diagram_block import DiagramBlock
        from ..models.figure_block import FigureBlock
        from ..models.gallery_block import GalleryBlock
        from ..models.markdown_block import MarkdownBlock
        from ..models.metrics_block import MetricsBlock
        from ..models.pipeline_block import PipelineBlock

        role = self.role

        blocks = []
        for blocks_item_data in self.blocks:
            blocks_item: dict[str, Any]
            if (
                isinstance(blocks_item_data, MarkdownBlock)
                or isinstance(blocks_item_data, FigureBlock)
                or isinstance(blocks_item_data, GalleryBlock)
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

        field_dict: dict[str, Any] = {}

        field_dict.update(
            {
                "role": role,
                "blocks": blocks,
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
        from ..models.figure_block import FigureBlock
        from ..models.gallery_block import GalleryBlock
        from ..models.markdown_block import MarkdownBlock
        from ..models.metrics_block import MetricsBlock
        from ..models.pipeline_block import PipelineBlock

        d = dict(src_dict)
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
                | FigureBlock
                | GalleryBlock
                | MarkdownBlock
                | MetricsBlock
                | PipelineBlock
            ):
                try:
                    if not isinstance(data, dict):
                        raise TypeError()
                    componentsschemas_content_block_type_0 = MarkdownBlock.from_dict(
                        data
                    )

                    return componentsschemas_content_block_type_0
                except (TypeError, ValueError, AttributeError, KeyError):
                    pass
                try:
                    if not isinstance(data, dict):
                        raise TypeError()
                    componentsschemas_content_block_type_1 = FigureBlock.from_dict(data)

                    return componentsschemas_content_block_type_1
                except (TypeError, ValueError, AttributeError, KeyError):
                    pass
                try:
                    if not isinstance(data, dict):
                        raise TypeError()
                    componentsschemas_content_block_type_2 = GalleryBlock.from_dict(
                        data
                    )

                    return componentsschemas_content_block_type_2
                except (TypeError, ValueError, AttributeError, KeyError):
                    pass
                try:
                    if not isinstance(data, dict):
                        raise TypeError()
                    componentsschemas_content_block_type_3 = DiagramBlock.from_dict(
                        data
                    )

                    return componentsschemas_content_block_type_3
                except (TypeError, ValueError, AttributeError, KeyError):
                    pass
                try:
                    if not isinstance(data, dict):
                        raise TypeError()
                    componentsschemas_content_block_type_4 = CalloutBlock.from_dict(
                        data
                    )

                    return componentsschemas_content_block_type_4
                except (TypeError, ValueError, AttributeError, KeyError):
                    pass
                try:
                    if not isinstance(data, dict):
                        raise TypeError()
                    componentsschemas_content_block_type_5 = CodeBlock.from_dict(data)

                    return componentsschemas_content_block_type_5
                except (TypeError, ValueError, AttributeError, KeyError):
                    pass
                try:
                    if not isinstance(data, dict):
                        raise TypeError()
                    componentsschemas_content_block_type_6 = MetricsBlock.from_dict(
                        data
                    )

                    return componentsschemas_content_block_type_6
                except (TypeError, ValueError, AttributeError, KeyError):
                    pass
                try:
                    if not isinstance(data, dict):
                        raise TypeError()
                    componentsschemas_content_block_type_7 = ComparisonBlock.from_dict(
                        data
                    )

                    return componentsschemas_content_block_type_7
                except (TypeError, ValueError, AttributeError, KeyError):
                    pass
                try:
                    if not isinstance(data, dict):
                        raise TypeError()
                    componentsschemas_content_block_type_8 = PipelineBlock.from_dict(
                        data
                    )

                    return componentsschemas_content_block_type_8
                except (TypeError, ValueError, AttributeError, KeyError):
                    pass
                try:
                    if not isinstance(data, dict):
                        raise TypeError()
                    componentsschemas_content_block_type_9 = (
                        ArchitectureBlock.from_dict(data)
                    )

                    return componentsschemas_content_block_type_9
                except (TypeError, ValueError, AttributeError, KeyError):
                    pass
                if not isinstance(data, dict):
                    raise TypeError()
                componentsschemas_content_block_type_10 = ChartBlock.from_dict(data)

                return componentsschemas_content_block_type_10

            blocks_item = _parse_blocks_item(blocks_item_data)

            blocks.append(blocks_item)

        case_study_create = cls(
            role=role,
            blocks=blocks,
        )

        return case_study_create
