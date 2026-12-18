import { describe, expect, it } from "vitest";

import type { HomepageProfile } from "../../profile";
import { contentPageEntries, contentPageMetadata, withContentPages } from "./content-pages";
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

  it("never leaves a tag start that removing a tag or an image would form", () => {
    for (const body of [
      "Before <scr<script>ipt>alert(1)</script> after.",
      "Before <<script>script>alert(1) after.",
      "Before <scr![x](y)ipt and <![x]script and <*script* and <[script](z) after.",
      "Before <script without an end.",
      "Before <<script after.",
      "Before <<!-- x",
      "Before <<<a after.",
      "Before <*<a after.",
      "Before W (<_<a\n/_(s",
    ]) {
      const metadata = contentPageMetadata(ORIGIN, { ...COLOPHON, body });

      expect(metadata.description).toMatch(/^Before /);
      expect(metadata.description).not.toMatch(/<[a-z/!?]/i);
    }
  });

  it("never leaves a tag start in any short body of markup characters", () => {
    const characters = "<>![]()as/?*_ \n";
    let seed = 321;
    const random = () => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return seed / 2_147_483_648;
    };
    for (let round = 0; round < 20_000; round += 1) {
      const length = 1 + Math.floor(random() * 12);
      let body = "W ";
      for (let at = 0; at < length; at += 1) {
        body += characters.charAt(Math.floor(random() * characters.length));
      }
      const { description = "" } = contentPageMetadata(ORIGIN, { ...COLOPHON, body });

      expect(description, JSON.stringify(body)).not.toMatch(/<[a-z/!?]/i);
    }
  });

  it("keeps a lone angle bracket that starts no tag", () => {
    const metadata = contentPageMetadata(ORIGIN, { ...COLOPHON, body: "When a < b and c > d." });

    expect(metadata.description).toBe("When a < b and c > d.");
  });

  it("drops an image with a reference and keeps the words around it", () => {
    const metadata = contentPageMetadata(ORIGIN, {
      ...COLOPHON,
      body: "A ![logo][ref] and ![bare] picture.",
    });

    expect(metadata.description).toBe("A and picture.");
  });

  it("takes linear time on a body built to make a pattern backtrack", () => {
    for (const unit of ["![", "[", "[a](", "![a](", "<", "<a", "](", "- ", "\n=", "a\n"]) {
      const started = performance.now();
      contentPageMetadata(ORIGIN, { ...COLOPHON, body: unit.repeat(50_000 / unit.length) });

      expect(performance.now() - started, unit).toBeLessThan(500);
    }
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

describe("contentPageEntries", () => {
  it("are every page's address with its last change, in the API's order, footer or not", () => {
    expect(
      contentPageEntries({
        status: "ready",
        pages: [
          {
            slug: "colophon",
            title: "Colophon",
            inFooter: true,
            updatedAt: "2026-11-02T09:30:00.000Z",
          },
          {
            slug: "imprint",
            title: "Imprint",
            inFooter: false,
            updatedAt: "2026-10-01T08:00:00.000Z",
          },
        ],
      }),
    ).toEqual([
      { path: "/colophon", lastModified: "2026-11-02T09:30:00.000Z" },
      { path: "/imprint", lastModified: "2026-10-01T08:00:00.000Z" },
    ]);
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
    pages: [
      {
        slug: "colophon",
        title: "Colophon",
        inFooter: true,
        updatedAt: "2026-11-02T09:30:00.000Z",
      },
    ],
  } as const;

  it("adds the content pages' addresses and last changes to a ready discovery", () => {
    expect(withContentPages(ready, pages)).toEqual({
      ...ready,
      pageEntries: [{ path: "/colophon", lastModified: "2026-11-02T09:30:00.000Z" }],
    });
  });

  it("adds none when there are no pages", () => {
    expect(withContentPages(ready, { status: "ready", pages: [] })).toEqual({
      ...ready,
      pageEntries: [],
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
