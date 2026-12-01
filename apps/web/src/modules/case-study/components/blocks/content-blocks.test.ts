import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { CaseStudyBlock } from "../../../profile";

import { ContentBlocks } from "./content-blocks";

const IMAGE = { url: "/media/a1.png", altText: "", width: 1200, height: 800 };
const OPENING = { eyebrow: "Background", heading: "Where it started", intro: "A short opening." };

const FIGURE: CaseStudyBlock = {
  type: "figure",
  props: { image: IMAGE, imageDark: null, alt: "A fictional map", caption: "The map." },
};
const MARKDOWN: CaseStudyBlock = { type: "markdown", props: { text: "A **fictional** team." } };

function render(blocks: readonly CaseStudyBlock[]): string {
  return renderToStaticMarkup(createElement(ContentBlocks, { blocks }));
}

describe("ContentBlocks", () => {
  it.each([
    ["markdown", { ...MARKDOWN, props: { ...MARKDOWN.props, ...OPENING } }],
    ["figure", { ...FIGURE, props: { ...FIGURE.props, ...OPENING } }],
  ] as const)("opens a %s block with its eyebrow, heading and intro", (_type, block) => {
    const html = render([block]);

    expect(html).toMatch(/<section[^>]*aria-labelledby="[^"]+"/);
    expect(html).toMatch(/<p class="type-label">Background<\/p>/);
    expect(html).toMatch(/<h2[^>]*>Where it started<\/h2>/);
    expect(html).toContain("A short opening.");
  });

  it("leaves a markdown block or figure without an opening in the flow of the prose", () => {
    const html = render([MARKDOWN, FIGURE]);

    expect(html).not.toContain("<section");
    expect(html).not.toMatch(/data-slot="case-study-(markdown|figure-block)"/);
    // Markdown's paragraphs and the figure sit directly in the body, 16 px apart like any prose.
    expect(html).toMatch(/^<p[^>]*>.*fictional.*<\/p><figure/s);
  });
});
