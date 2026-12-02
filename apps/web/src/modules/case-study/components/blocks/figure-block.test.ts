import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { CaseStudyFigureBlock } from "../../../profile";

import { FigureBlock } from "./figure-block";

const IMAGE = { url: "/media/a1.png", altText: "The media's own text", width: 1200, height: 800 };
const IMAGE_DARK = { url: "/media/b2.png", altText: "", width: 1200, height: 800 };

const PROPS: CaseStudyFigureBlock["props"] = {
  image: IMAGE,
  imageDark: null,
  alt: "Three fictional services in a row",
  caption: "The fictional architecture.",
};

function render(props: CaseStudyFigureBlock["props"]): string {
  return renderToStaticMarkup(createElement(FigureBlock, { props }));
}

describe("FigureBlock", () => {
  it("shows the image with the figure's own alt text and its caption", () => {
    const html = render(PROPS);

    expect(html).toMatch(/<figure[^>]*>/);
    expect(html).toContain('alt="Three fictional services in a row"');
    expect(html).not.toContain("The media&#x27;s own text");
    expect(html).toMatch(/<figcaption[^>]*>The fictional architecture\.<\/figcaption>/);
  });

  it("serves the image from the site's own media path", () => {
    expect(render(PROPS)).toMatch(
      /<img[^>]*src="[^"]*%2Fmedia%2Fa1\.png|<img[^>]*src="\/media\/a1\.png/,
    );
  });

  it("renders the dark variant beside the image, each shown in its own theme", () => {
    const html = render({ ...PROPS, imageDark: IMAGE_DARK });

    expect(html.match(/<img/g)).toHaveLength(2);
    expect(html).toMatch(/<img[^>]*class="[^"]*dark:hidden[^"]*print:block/);
    expect(html).toMatch(/<img[^>]*class="[^"]*hidden dark:block print:hidden/);
    expect(html.match(/alt="Three fictional services in a row"/g)).toHaveLength(2);
    expect(html.match(/<figcaption/g)).toHaveLength(1);
  });
});
