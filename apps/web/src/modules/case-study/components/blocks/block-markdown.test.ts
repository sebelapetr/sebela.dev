import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { BlockMarkdown } from "./block-markdown";

function render(markdown: string): string {
  return renderToStaticMarkup(createElement(BlockMarkdown, { children: markdown }));
}

describe("BlockMarkdown", () => {
  it("renders the block's sections as h2 and h3 below the page's h1", () => {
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

  it.each([
    ["an outside image", "![A picture](https://images.example.test/a.png)"],
    ["a protocol-relative image", "![A picture](//images.example.test/a.png)"],
    ["a site path image", "![A picture](/media/a1.png)"],
    ["a data image", "![A picture](data:image/png;base64,iVBORw0KGgo=)"],
    ["a former figure reference", "![A picture](figure:architecture)"],
  ])("never renders %s", (_label, markdown) => {
    const html = render(markdown);

    expect(html).not.toMatch(/<img|<figure/);
  });
});
