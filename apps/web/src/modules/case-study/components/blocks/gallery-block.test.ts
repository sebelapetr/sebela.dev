import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { CaseStudyGalleryBlock } from "../../../profile";

import { GalleryBlock } from "./gallery-block";

const IMAGE = { url: "/media/a1.png", altText: "The media's own text", width: 1600, height: 1000 };
const IMAGE_DARK = { url: "/media/b2.png", altText: "", width: 1600, height: 1000 };
const OTHER = { url: "/media/c3.png", altText: "", width: 1600, height: 1000 };

const BOOKING = {
  image: IMAGE,
  imageDark: IMAGE_DARK,
  alt: "The fictional booking form",
  caption: "Booking.",
};
const CALENDAR = { image: OTHER, imageDark: null, alt: "The fictional calendar" };

const PROPS: CaseStudyGalleryBlock["props"] = {
  heading: "Screens",
  layout: "grid",
  items: [BOOKING, CALENDAR],
};

function render(props: CaseStudyGalleryBlock["props"]): string {
  return renderToStaticMarkup(createElement(GalleryBlock, { props }));
}

describe("GalleryBlock", () => {
  it("lists every thumbnail with its item's alt text and caption", () => {
    const html = render(PROPS);

    expect(html.match(/<li/g)).toHaveLength(2);
    expect(html).toContain('alt="The fictional booking form"');
    expect(html).toContain('alt="The fictional calendar"');
    expect(html).not.toContain("The media&#x27;s own text");
    expect(html.match(/<figcaption[^>]*>Booking\.<\/figcaption>/g)).toHaveLength(1);
  });

  it("draws no buttons, no dialog and no large image before the page is interactive", () => {
    const html = render(PROPS);

    expect(html).not.toContain("<button");
    expect(html).not.toContain("<dialog");
    expect(html).not.toContain("case-study-gallery-large");
  });

  it("shows each thumbnail's dark variant only in the dark theme", () => {
    const html = render(PROPS);

    expect(html).toMatch(/<img[^>]*class="[^"]*dark:hidden[^"]*print:block/);
    expect(html).toMatch(/<img[^>]*class="[^"]*\bhidden\b[^"]*dark:block print:hidden/);
    expect(html.match(/<img/g)).toHaveLength(3);
  });

  it("lays three thumbnails out in three columns from md and four in two", () => {
    const three = render({ ...PROPS, items: [BOOKING, CALENDAR, CALENDAR] });
    expect(three).toContain("md:grid-cols-3");
    const four = render({ ...PROPS, items: [BOOKING, CALENDAR, BOOKING, CALENDAR] });
    expect(four).toContain("md:grid-cols-2");
  });

  it("scrolls a row sideways on a phone, reachable by keyboard without JavaScript", () => {
    const html = render({ ...PROPS, layout: "row" });

    expect(html).toMatch(/<ul[^>]*data-layout="row"[^>]*class="[^"]*snap-x[^"]*"[^>]*tabindex="0"/);
  });
});
