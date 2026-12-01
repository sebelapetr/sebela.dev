import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { CaseStudyFigure } from "../../profile";

import { CaseStudyMarkdown } from "./case-study-markdown";

const IMAGE = { url: "/media/a1.png", altText: "The media's own text", width: 1200, height: 800 };
const IMAGE_DARK = { url: "/media/b2.png", altText: "", width: 1200, height: 800 };

const FIGURE: CaseStudyFigure = {
  key: "architecture",
  image: IMAGE,
  imageDark: null,
  alt: "Three fictional services in a row",
  caption: "The fictional architecture.",
};

function render(markdown: string, figures: readonly CaseStudyFigure[] = []): string {
  return renderToStaticMarkup(createElement(CaseStudyMarkdown, { figures, children: markdown }));
}

describe("CaseStudyMarkdown", () => {
  it("renders the body's sections as h2 and h3 below the page's h1", () => {
    const html = render(
      "# Top\n\n## Context\n\nA **fictional** account.\n\n### Detail\n\n#### Deeper\n\nMore.",
    );

    expect(html).not.toMatch(/<h[14-6]/);
    expect(html.match(/<h2/g)).toHaveLength(2);
    expect(html.match(/<h3/g)).toHaveLength(2);
    expect(html).toContain("Context");
    expect(html).toContain("<strong");
  });

  it("renders lists, code and web links", () => {
    const html = render("- one\n\n`code` [Notes](https://notes.example.test/)");

    expect(html).toContain("<li>one</li>");
    expect(html).toContain("<code");
    expect(html).toContain('href="https://notes.example.test/"');
  });

  it.each([
    ["a script tag", "<script>alert(1)</script>"],
    ["an inline event handler", '<img src="x" onerror="alert(1)">'],
    ["raw HTML", '<div onclick="alert(1)">Hi</div>'],
    ["an iframe", '<iframe src="https://evil.example.test/"></iframe>'],
  ])("never renders %s as HTML", (_label, markdown) => {
    const html = render(markdown);

    expect(html).not.toMatch(/<(script|img|div|iframe)/i);
    expect(html).not.toMatch(/onerror|onclick/i);
  });

  it.each([
    ["javascript:", "[Click](javascript:alert(1))"],
    ["a mixed-case javascript:", "[Click](JaVaScRiPt:alert(1))"],
    ["data:", "[Click](data:text/html;base64,PHNjcmlwdD4=)"],
    ["vbscript:", "[Click](vbscript:msgbox(1))"],
  ])("drops a %s link target", (_label, markdown) => {
    const html = render(markdown);

    expect(html).not.toMatch(/javascript:|data:|vbscript:/i);
    expect(html).toContain("Click");
  });

  it("renders a GFM table with its header and cells", () => {
    const html = render("| Metric | Before | After |\n|---|---|---|\n| Time | 2 h | 5 min |");

    expect(html).toContain("<table");
    expect(html).toMatch(/<th[^>]*>Metric<\/th>/);
    expect(html).toMatch(/<td[^>]*>5 min<\/td>/);
  });

  it("puts a table in a focusable, labelled region that scrolls on narrow screens", () => {
    const html = render("| a | b |\n|---|---|\n| 1 | 2 |");

    expect(html).toMatch(/<div[^>]*role="region"[^>]*tabindex="0"/);
    expect(html).toMatch(/aria-label="[^"]+"/);
  });

  it("renders a figure line as a figure with its own alt text and caption, outside a paragraph", () => {
    const html = render("Before.\n\n![ignored](figure:architecture)\n\nAfter.", [FIGURE]);

    expect(html).toMatch(/<figure[^>]*>/);
    expect(html).toContain('alt="Three fictional services in a row"');
    expect(html).not.toContain("The media&#x27;s own text");
    expect(html).toMatch(/<figcaption[^>]*>The fictional architecture\.<\/figcaption>/);
    expect(html).not.toMatch(/<p[^>]*>\s*<figure/);
    expect(html).toContain("Before.");
    expect(html).toContain("After.");
  });

  it("serves the figure from the site's own media path", () => {
    const html = render("![](figure:architecture)", [FIGURE]);

    expect(html).toMatch(/<img[^>]*src="[^"]*%2Fmedia%2Fa1\.png|<img[^>]*src="\/media\/a1\.png/);
  });

  it("renders the dark variant beside the figure, each shown in its own theme", () => {
    const html = render("![](figure:architecture)", [{ ...FIGURE, imageDark: IMAGE_DARK }]);

    expect(html.match(/<img/g)).toHaveLength(2);
    expect(html).toMatch(/<img[^>]*class="[^"]*dark:hidden[^"]*print:block/);
    expect(html).toMatch(/<img[^>]*class="[^"]*hidden dark:block print:hidden/);
    expect(html.match(/alt="Three fictional services in a row"/g)).toHaveLength(2);
    expect(html.match(/<figcaption/g)).toHaveLength(1);
  });

  it("skips a figure whose key the case study does not have, keeping the rest", () => {
    const html = render("Before.\n\n![Lost](figure:unknown)\n\nAfter.", [FIGURE]);

    expect(html).not.toMatch(/<figure|<img/);
    expect(html).not.toContain("Lost");
    expect(html).toContain("Before.");
    expect(html).toContain("After.");
  });

  it.each([
    ["an outside image", "![A picture](https://images.example.test/a.png)"],
    ["a protocol-relative image", "![A picture](//images.example.test/a.png)"],
    ["a site path image", "![A picture](/media/a1.png)"],
    ["a data image", "![A picture](data:image/png;base64,iVBORw0KGgo=)"],
    ["a figure inside a sentence", "See ![A picture](figure:architecture) here."],
  ])("never renders %s", (_label, markdown) => {
    const html = render(markdown, [FIGURE]);

    expect(html).not.toMatch(/<img|<figure/);
  });
});
