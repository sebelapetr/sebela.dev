import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PageMarkdown } from "./page-markdown";

function render(markdown: string): string {
  return renderToStaticMarkup(createElement(PageMarkdown, { children: markdown }));
}

/** The heading levels of the rendered HTML, in order. */
function headingLevels(html: string): number[] {
  return [...html.matchAll(/<h([1-6])/g)].map((match) => Number(match[1]));
}

describe("PageMarkdown", () => {
  it("renders paragraphs, emphasis, lists, inline code, blockquotes and rules", () => {
    const html = render(
      [
        "A **strong** and *emphasised* word with `code`.",
        "- first\n- second",
        "1. one\n2. two",
        "> A quoted line.",
        "---",
        "After the rule.",
      ].join("\n\n"),
    );

    expect(html).toContain("<strong");
    expect(html).toContain("<em>emphasised</em>");
    expect(html).toContain("<code");
    expect(html).toMatch(/<ul[^>]*>\s*<li>first<\/li>/);
    expect(html).toMatch(/<ol[^>]*>\s*<li>one<\/li>/);
    expect(html).toMatch(/<blockquote[^>]*>[\s\S]*A quoted line\.[\s\S]*<\/blockquote>/);
    expect(html).toMatch(/<hr[^>]*\/?>/);
    expect(html).toContain("After the rule.");
  });

  it("renders the shallowest heading as h2 below the page's h1, keeping the levels' steps", () => {
    expect(headingLevels(render("# Top\n\n## Section\n\n### Detail\n\nText."))).toEqual([2, 3, 4]);
    expect(headingLevels(render("## Section\n\n### Detail\n\nText."))).toEqual([2, 3]);
    expect(headingLevels(render("### Only\n\n#### Below\n\nText."))).toEqual([2, 3]);
  });

  it("never renders an h1 and never skips a level on the way down", () => {
    const html = render("# One\n\n## Two\n\n###### Six\n\nText.");

    expect(headingLevels(html)).toEqual([2, 3, 4]);
    expect(headingLevels(render("# Top\n\n### Detail\n\n## Back\n\n#### Deep"))).toEqual([
      2, 3, 3, 4,
    ]);
  });

  it("never goes deeper than h6", () => {
    const html = render("# 1\n\n## 2\n\n### 3\n\n#### 4\n\n##### 5\n\n###### 6");

    expect(headingLevels(html)).toEqual([2, 3, 4, 5, 6, 6]);
  });

  it.each([
    ["a web link", "[Notes](https://notes.example.test/a)", "https://notes.example.test/a"],
    ["a plain web link", "[Notes](http://notes.example.test/)", "http://notes.example.test/"],
    ["an email link", "[Write](mailto:robin@example.test)", "mailto:robin@example.test"],
    ["a link on the site", "[CV](/cv)", "/cv"],
    ["a link to a part of the site", "[Areas](/ai-roadmap#areas)", "/ai-roadmap#areas"],
  ])("keeps %s", (_label, markdown, href) => {
    expect(render(markdown)).toContain(`href="${href}"`);
  });

  it.each([
    ["javascript:", "[Click](javascript:alert(1))"],
    ["a mixed-case javascript:", "[Click](JaVaScRiPt:alert(1))"],
    ["data:", "[Click](data:text/html;base64,PHNjcmlwdD4=)"],
    ["vbscript:", "[Click](vbscript:msgbox(1))"],
    ["another protocol", "[Click](irc://chat.example.test/room)"],
    ["a protocol-relative address", "[Click](//evil.example.test/)"],
    ["a backslash address", "[Click](/\\evil.example.test/)"],
    ["a relative path", "[Click](notes/page)"],
  ])("renders a %s link as its text, not a link", (_label, markdown) => {
    const html = render(markdown);

    expect(html).not.toContain("<a");
    expect(html).not.toMatch(/javascript:|data:|vbscript:|irc:|evil/i);
    expect(html).toContain("Click");
  });

  it.each([
    ["a script tag", "<script>alert(1)</script>"],
    ["an inline event handler", 'Text <img src="x" onerror="alert(1)"> here.'],
    ["a block of raw HTML", '<div onclick="alert(1)">Hi</div>'],
    ["an iframe", '<iframe src="https://evil.example.test/"></iframe>'],
    ["an embed", '<embed src="https://evil.example.test/a.swf">'],
    ["a style", "<style>body { display: none }</style>"],
  ])("never renders %s as HTML", (_label, markdown) => {
    const html = render(markdown);

    expect(html).not.toMatch(/<(script|img|div|iframe|embed|style)/i);
    expect(html).not.toMatch(/onerror|onclick/i);
  });

  it("keeps the words between inline HTML tags as text", () => {
    const html = render("Some <b>bold</b> words.");

    expect(html).not.toContain("<b>");
    expect(html).toContain("bold");
    expect(html).toContain("words.");
  });

  it.each([
    ["a block element", "<div>block text</div>", "block text"],
    ["a paragraph element", "Before.\n\n<p>para text</p>\n\nAfter.", "para text"],
    ["nested block elements", "<section>\n<h1>Inner title</h1>\n</section>", "Inner title"],
  ])("keeps the text of %s and drops its tags", (_label, markdown, text) => {
    const html = render(markdown);

    expect(html).toContain(text);
    expect(html).not.toMatch(/<(div|section|h1)/i);
    expect(html).not.toContain("&lt;");
  });

  it("drops a script's or a style's content and an HTML comment entirely", () => {
    const html = render(
      "<script>alert(1)</script>\n\n<style>body { display: none }</style>\n\n<!-- hidden -->\n\nShown.",
    );

    expect(html).not.toMatch(/alert|display|hidden/);
    expect(html).toContain("Shown.");
  });

  it("never shows an image, by Markdown or reference", () => {
    const html = render(
      "Before ![A photo](https://img.example.test/a.png) after.\n\n![ref][x]\n\n[x]: https://img.example.test/b.png",
    );

    expect(html).not.toMatch(/<img|img\.example\.test/);
    expect(html).toContain("Before");
  });
});
