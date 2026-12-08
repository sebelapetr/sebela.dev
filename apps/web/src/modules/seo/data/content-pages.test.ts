import { describe, expect, it } from "vitest";

import type { HomepageProfile } from "../../profile";
import { contentPageMetadata, contentPagePaths, withContentPages } from "./content-pages";
import type { DiscoveryResult } from "./roadmap-discovery";

const ORIGIN = "https://site.example.test";

const COLOPHON = {
  slug: "colophon",
  title: "Colophon",
  body: "## How this site is made\n\nA fictional page about **how** this [site](/cv) is made.\n\nMore.",
};

describe("contentPageMetadata", () => {
  it("is the page's title, the body's first words as plain text and its canonical address", () => {
    expect(contentPageMetadata(ORIGIN, COLOPHON)).toEqual({
      title: "Colophon",
      description: "A fictional page about how this site is made.",
      alternates: { canonical: "https://site.example.test/colophon" },
    });
  });

  it("has no preview image and no Open Graph or Twitter card of its own", () => {
    const metadata = contentPageMetadata(ORIGIN, COLOPHON);

    expect(metadata).not.toHaveProperty("openGraph");
    expect(metadata).not.toHaveProperty("twitter");
  });

  it("skips headings, rules and HTML at the start of the body", () => {
    const metadata = contentPageMetadata(ORIGIN, {
      ...COLOPHON,
      body: "# Title\n\n---\n\n<div>raw</div>\n\n### Who\n\nThe first real paragraph.",
    });

    expect(metadata.description).toBe("The first real paragraph.");
  });

  it("skips a setext heading", () => {
    const metadata = contentPageMetadata(ORIGIN, {
      ...COLOPHON,
      body: "Title\n===\n\nSubtitle\n---\n\nThe first real paragraph.",
    });

    expect(metadata.description).toBe("The first real paragraph.");
  });

  it("is plain text without inline HTML, images or their alt text", () => {
    const metadata = contentPageMetadata(ORIGIN, {
      ...COLOPHON,
      body: 'Some <b>bold</b> words<br/> and ![A photo](https://img.example.test/a.png) <span class="x">more</span>.',
    });

    expect(metadata.description).toBe("Some bold words and more.");
  });

  it("keeps the description within 160 characters", () => {
    const metadata = contentPageMetadata(ORIGIN, {
      ...COLOPHON,
      body: Array.from({ length: 60 }, () => "word").join(" "),
    });

    expect(metadata.description?.length).toBeLessThanOrEqual(160);
    expect(metadata.description?.endsWith("…")).toBe(true);
  });

  it("has no description when the body has no paragraph", () => {
    const metadata = contentPageMetadata(ORIGIN, { ...COLOPHON, body: "## Only a heading" });

    expect(metadata).not.toHaveProperty("description");
  });
});

describe("contentPagePaths", () => {
  it("are every page's address in the API's order, footer or not", () => {
    expect(
      contentPagePaths({
        status: "ready",
        pages: [
          { slug: "colophon", title: "Colophon", inFooter: true },
          { slug: "imprint", title: "Imprint", inFooter: false },
        ],
      }),
    ).toEqual(["/colophon", "/imprint"]);
  });
});

describe("withContentPages", () => {
  const ready: DiscoveryResult = {
    status: "ready",
    profile: { name: "Robin Example" } as HomepageProfile,
    roadmap: { areas: [], diaryDates: [], books: [] },
  };
  const pages = {
    status: "ready",
    pages: [{ slug: "colophon", title: "Colophon", inFooter: true }],
  } as const;

  it("adds the content pages' addresses to a ready discovery", () => {
    expect(withContentPages(ready, pages)).toEqual({ ...ready, pagePaths: ["/colophon"] });
  });

  it("adds none when there are no pages", () => {
    expect(withContentPages(ready, { status: "ready", pages: [] })).toEqual({
      ...ready,
      pagePaths: [],
    });
  });

  it("is unavailable when the page list cannot be read, never a sitemap with pages left out", () => {
    expect(withContentPages(ready, { status: "unavailable" })).toEqual({ status: "unavailable" });
  });

  it("keeps a discovery that is missing or unavailable", () => {
    expect(withContentPages({ status: "missing" }, pages)).toEqual({ status: "missing" });
    expect(withContentPages({ status: "unavailable" }, pages)).toEqual({ status: "unavailable" });
    expect(withContentPages({ status: "missing" }, { status: "unavailable" })).toEqual({
      status: "unavailable",
    });
  });
});
