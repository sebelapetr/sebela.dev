// What search engines read about content pages: each page's title, a plain-text description from
// the start of its body and its canonical address (no structured data, no preview image of its
// own), and every page's address for the sitemap after the site's own pages. llms.txt lists none.
import type { Metadata } from "next";

import { plainText, withoutImagesAndTags } from "../../_shared";
import type { PageListResult } from "../../profile";
import type { DatedPath } from "./indexing";
import { pageUrl } from "./page-metadata";
import type { DiscoveryResult } from "./roadmap-discovery";

/** What a content page's metadata rests on. */
export interface ContentPageFacts {
  readonly slug: string;
  readonly title: string;
  /** Markdown. */
  readonly body: string;
}

/** The sitemap's discovery with the content pages' dated addresses, or why it cannot be listed. */
export type SitemapDiscovery =
  | (Extract<DiscoveryResult, { status: "ready" }> & { readonly pageEntries: readonly DatedPath[] })
  | { readonly status: "missing" }
  | { readonly status: "unavailable" };

/** The longest description, so a search result shows it whole. */
const DESCRIPTION_MAX = 160;

/**
 * A Markdown block that holds no running text: an ATX heading, a rule, raw HTML, or a setext
 * heading (its last line only `=` or `-`).
 */
const NOT_PROSE = /^\s*(?:#{1,6}(?:\s|$)|(?:[-*_]\s*){3,}$|<)|\n\s*(?:=+|-+)\s*$/;

/** A character that makes a `<` before it the start of a tag. */
const TAG_START = /^[A-Za-z/!?]$/;

/**
 * The text with every run of `<` that ends before a tag-start character dropped whole. Taking out
 * tags and Markdown marks can bring a tag start together, so the description drops each that is
 * left. A `<` that stays is followed only by another `<` of its run or by a character that starts
 * no tag, so no tag start is left, and every character is read once.
 */
function withoutTagStarts(text: string): string {
  let kept = "";
  let at = 0;
  while (at < text.length) {
    if (text[at] !== "<") {
      kept += text.charAt(at);
      at += 1;
      continue;
    }
    let end = at;
    while (text[end] === "<") end += 1;
    if (!TAG_START.test(text.charAt(end))) kept += text.slice(at, end);
    at = end;
  }
  return kept;
}

/**
 * The body's first paragraph of running text as plain words, after any heading, rule or HTML, with
 * its images, their alt text and its inline HTML tags left out.
 */
function description(body: string): string {
  const first = body
    .trim()
    .split(/\n\s*\n/)
    .find((block) => block.trim() !== "" && !NOT_PROSE.test(block));
  if (first === undefined) return "";
  return withoutTagStarts(plainText(withoutImagesAndTags(first), DESCRIPTION_MAX));
}

/**
 * A content page's metadata: its title as the page's title, the body's first paragraph as plain
 * text within 160 characters (none without one) and its canonical address on `origin`.
 */
export function contentPageMetadata(origin: string, page: ContentPageFacts): Metadata {
  const text = description(page.body);
  return {
    title: page.title,
    ...(text === "" ? {} : { description: text }),
    alternates: { canonical: pageUrl(origin, `/${page.slug}`) },
  };
}

/**
 * Every content page's address with its last change, in the API's order, whether the footer links
 * to it or not. A content page is one record, so its `updatedAt` is when the page changed.
 */
export function contentPageEntries(
  list: Extract<PageListResult, { status: "ready" }>,
): DatedPath[] {
  return list.pages.map((page) => ({ path: `/${page.slug}`, lastModified: page.updatedAt }));
}

/**
 * The discovery with the content pages' dated addresses. A page list that cannot be read makes the whole
 * unavailable, so a crawler never keeps a sitemap with pages left out.
 */
export function withContentPages(
  discovery: DiscoveryResult,
  list: PageListResult,
): SitemapDiscovery {
  if (list.status === "unavailable") return { status: "unavailable" };
  if (discovery.status !== "ready") return discovery;
  return { ...discovery, pageEntries: contentPageEntries(list) };
}
