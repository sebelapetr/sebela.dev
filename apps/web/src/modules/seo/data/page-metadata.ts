// The metadata of the pages search engines may index: their titles, descriptions, canonical
// addresses on the configured origin, Open Graph basics with the page's own preview image and a
// large Twitter card, from the page's own API read. Nothing here states a fact the profile does
// not hold.
import type { Metadata } from "next";

import { plainText } from "../../_shared";
import { OPEN_GRAPH_IMAGE_SIZE, openGraphImageUrl } from "./open-graph-card";
import { homepageTitle, ownTitle, pageTitle } from "./page-title";
import { PAGES, type IndexedPage } from "./pages";

export type { IndexedPage } from "./pages";

/** What a page's metadata rests on, all of it from the page's own API read. */
export interface PageFacts {
  readonly name: string;
  readonly headline: string;
  /** Markdown that describes the page; its first paragraph becomes the description. */
  readonly summary?: string | null;
  /** The homepage's own title for search results; null or absent keeps `<name> · <headline>`. */
  readonly searchTitle?: string | null;
  /** The homepage's own description for search results; null or absent keeps the summary's. */
  readonly searchDescription?: string | null;
}

/** What the homepage's metadata and structured data rest on, from the homepage's read. */
export interface HomepageFacts {
  readonly name: string;
  readonly headline: string;
  /** Markdown. */
  readonly shortBio: string;
  readonly searchTitle: string | null;
  readonly searchDescription: string | null;
}

/** The homepage's page facts from its read: the short bio as the summary, with the search fields. */
export function homepageFacts(profile: HomepageFacts): PageFacts {
  return {
    name: profile.name,
    headline: profile.headline,
    summary: profile.shortBio,
    searchTitle: profile.searchTitle,
    searchDescription: profile.searchDescription,
  };
}

/** The longest description, so a search result shows it whole. */
const DESCRIPTION_MAX = 160;

/** The page's address on the origin, for example `https://example.test/cv`. */
export function pageUrl(origin: string, path: string): string {
  return `${origin}${path}`;
}

/** A page's title, description and canonical address, shared by its metadata and structured data. */
export interface PageText {
  readonly title: string;
  readonly description: string;
  readonly url: string;
}

/** A plain-text field on one line: whitespace collapsed to single spaces and trimmed. */
function oneLine(text: string | null | undefined): string {
  return (text ?? "").replace(/\s+/g, " ").trim();
}

/**
 * The page's title (the homepage's search title, or `<name> · <headline>`; `<Page> · <name>`
 * otherwise, within `TITLE_MAX` characters with the name never shortened), its description (the
 * homepage's search description, or the summary's first paragraph as plain text within
 * `DESCRIPTION_MAX`, or the headline) and its canonical address on `origin`. Only the homepage
 * reads the search fields, which are plain text, not Markdown: they keep every mark, have their
 * whitespace collapsed and a blank one counts as none. The contract bounds the description.
 */
export function pageText(origin: string, page: IndexedPage, facts: PageFacts): PageText {
  const { path, label } = PAGES[page];
  const home = label === null;
  const searchTitle = home ? oneLine(facts.searchTitle) : "";
  const title =
    searchTitle !== ""
      ? ownTitle(searchTitle)
      : home
        ? homepageTitle(facts.name, facts.headline)
        : pageTitle(facts.name, label);
  const searchDescription = home ? oneLine(facts.searchDescription) : "";
  const summary = facts.summary == null ? "" : plainText(facts.summary, DESCRIPTION_MAX);
  const description =
    searchDescription !== "" ? searchDescription : summary === "" ? facts.headline : summary;
  return { title, description, url: pageUrl(origin, path) };
}

/**
 * The page's metadata: its title, description and canonical address (`pageText`), the same as Open
 * Graph basics with the person as the site, the page's preview image on `origin` (its alt text is
 * the title) and a large Twitter card.
 */
export function pageMetadata(origin: string, page: IndexedPage, facts: PageFacts): Metadata {
  const { title, description, url } = pageText(origin, page, facts);
  const image = openGraphImageUrl(origin, page);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      url,
      title,
      description,
      siteName: facts.name,
      images: [{ url: image, ...OPEN_GRAPH_IMAGE_SIZE, type: "image/png", alt: title }],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
