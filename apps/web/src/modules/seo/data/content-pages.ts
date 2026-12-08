// What search engines read about content pages: each page's title, a plain-text description from
// the start of its body and its canonical address (no structured data, no preview image of its
// own), and every page's address for the sitemap after the site's own pages. llms.txt lists none.
import type { Metadata } from "next";

import { plainText } from "../../_shared";
import type { PageListResult } from "../../profile";
import { pageUrl } from "./page-metadata";
import type { DiscoveryResult } from "./roadmap-discovery";

/** What a content page's metadata rests on. */
export interface ContentPageFacts {
  readonly slug: string;
  readonly title: string;
  /** Markdown. */
  readonly body: string;
}

/** The sitemap's discovery with the content pages' addresses, or why it cannot be listed. */
export type SitemapDiscovery =
  | (Extract<DiscoveryResult, { status: "ready" }> & { readonly pagePaths: readonly string[] })
  | { readonly status: "missing" }
  | { readonly status: "unavailable" };

/** The longest description, so a search result shows it whole. */
const DESCRIPTION_MAX = 160;

/**
 * A Markdown block that holds no running text: an ATX heading, a rule, raw HTML, or a setext
 * heading (its last line only `=` or `-`).
 */
const NOT_PROSE = /^\s*(?:#{1,6}(?:\s|$)|(?:[-*_]\s*){3,}$|<)|\n\s*(?:=+|-+)\s*$/;

/** Images (with their alt text) and inline HTML tags, which a plain-text description leaves out. */
const NOT_TEXT = /!\[[^\]]*\]\([^)]*\)|!\[[^\]]*\](?:\[[^\]]*\])?|<[^>]*>/g;

/** The body's first paragraph of running text as plain words, after any heading, rule or HTML. */
function description(body: string): string {
  const first = body
    .trim()
    .split(/\n\s*\n/)
    .find((block) => block.trim() !== "" && !NOT_PROSE.test(block));
  return first === undefined ? "" : plainText(first.replace(NOT_TEXT, ""), DESCRIPTION_MAX);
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

/** Every content page's address in the API's order, whether the footer links to it or not. */
export function contentPagePaths(list: Extract<PageListResult, { status: "ready" }>): string[] {
  return list.pages.map((page) => `/${page.slug}`);
}

/**
 * The discovery with the content pages' addresses. A page list that cannot be read makes the whole
 * unavailable, so a crawler never keeps a sitemap with pages left out.
 */
export function withContentPages(
  discovery: DiscoveryResult,
  list: PageListResult,
): SitemapDiscovery {
  if (list.status === "unavailable") return { status: "unavailable" };
  if (discovery.status !== "ready") return discovery;
  return { ...discovery, pagePaths: contentPagePaths(list) };
}
