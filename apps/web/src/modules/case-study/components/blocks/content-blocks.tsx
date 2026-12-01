import type { CaseStudyBlock } from "../../../profile";

import { BlockMarkdown } from "./block-markdown";
import { FigureBlock } from "./figure-block";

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
      return <BlockMarkdown>{block.props.text}</BlockMarkdown>;
    case "figure":
      return <FigureBlock props={block.props} />;
    default:
      return null;
  }
}
