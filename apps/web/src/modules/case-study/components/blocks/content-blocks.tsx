import type { CaseStudyBlock } from "../../../profile";

import { ArchitectureBlock } from "./architecture-block";
import { BlockFrame } from "./block-frame";
import { BlockMarkdown } from "./block-markdown";
import { CalloutBlock } from "./callout-block";
import { ChartBlock } from "./chart-block";
import { CodeBlock } from "./code-block";
import { ComparisonBlock } from "./comparison-block";
import { DiagramBlock } from "./diagram-block";
import { FigureBlock } from "./figure-block";
import { GalleryBlock } from "./gallery-block";
import { MetricsBlock } from "./metrics-block";
import { PipelineBlock } from "./pipeline-block";

/**
 * The blocks a case study is composed of, in their order, each drawn by its type's component.
 * Blocks render on the server, readable without JavaScript and without motion; only a block's
 * interactive parts run in the browser.
 */
export function ContentBlocks({ blocks }: { readonly blocks: readonly CaseStudyBlock[] }) {
  return blocks.map((block, index) => (
    // Blocks have no identity of their own and never move, so their place is their key.
    <ContentBlock key={index} block={block} />
  ));
}

function ContentBlock({ block }: { readonly block: CaseStudyBlock }) {
  switch (block.type) {
    case "markdown":
      return (
        <BlockFrame common={block.props} flow slot="case-study-markdown">
          <BlockMarkdown>{block.props.text}</BlockMarkdown>
        </BlockFrame>
      );
    case "figure":
      return <FigureBlock props={block.props} />;
    case "gallery":
      return <GalleryBlock props={block.props} />;
    case "diagram":
      return <DiagramBlock props={block.props} />;
    case "callout":
      return <CalloutBlock props={block.props} />;
    case "code":
      return <CodeBlock props={block.props} />;
    case "metrics":
      return <MetricsBlock props={block.props} />;
    case "comparison":
      return <ComparisonBlock props={block.props} />;
    case "pipeline":
      return <PipelineBlock props={block.props} />;
    case "architecture":
      return <ArchitectureBlock props={block.props} />;
    case "chart":
      return <ChartBlock props={block.props} />;
  }
}
