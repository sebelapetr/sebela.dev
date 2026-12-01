// The metadata, structured data and preview image of a case study's page
// (`/case-studies/projects/<slug>`, `/case-studies/explorations/<slug>`): its title, description,
// canonical address, Open Graph basics with a preview image at `/og<page path>`, its breadcrumbs
// from the experience page and the person's Article, from the page's own read.
import type { Metadata } from "next";

import { plainText, routes } from "../../_shared";
import { OPEN_GRAPH_IMAGE_SIZE, textCard, type OpenGraphCard } from "./open-graph-card";
import { pageUrl } from "./page-metadata";
import { pageTitle } from "./page-title";

/** What a case study page's metadata rests on, all of it from the page's own API read. */
export interface CaseStudyPageFacts {
  /** The person's name. */
  readonly name: string;
  readonly kind: "project" | "exploration";
  /** The project's or exploration's name. */
  readonly title: string;
  /** The page's site path. */
  readonly href: string;
  /** Markdown: the work's summary. */
  readonly summary: string;
}

/** The longest description, so a search result shows it whole. */
const DESCRIPTION_MAX = 160;

/** What every case study page is, in its title and on its preview card. */
const LABEL = "Case study";

/**
 * The page's metadata: its title (`<work> · Case study · <person>`, within the title's length with
 * the person's name never shortened), its description (the summary's first paragraph as plain
 * text, or what the page is), its canonical address on `origin`, the same as Open Graph basics of an
 * article with the person as the site, the page's preview image and a large Twitter card.
 */
export function caseStudyPageMetadata(origin: string, facts: CaseStudyPageFacts): Metadata {
  const { title, description, url } = describe(origin, facts);
  const image = `${origin}/og${facts.href}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      url,
      title,
      description,
      siteName: facts.name,
      images: [{ url: image, ...OPEN_GRAPH_IMAGE_SIZE, type: "image/png", alt: title }],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

/**
 * The page's schema.org JSON-LD: the page as part of the website, its breadcrumbs from the
 * experience page, and the case study as the person's Article.
 */
export function caseStudyStructuredData(origin: string, facts: CaseStudyPageFacts): object {
  const { title, description, url } = describe(origin, facts);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: title,
        description,
        inLanguage: "en",
        isPartOf: { "@id": `${origin}/#website` },
        breadcrumb: { "@id": `${url}#breadcrumb` },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Experience",
            item: pageUrl(origin, routes.experience),
          },
          { "@type": "ListItem", position: 2, name: facts.title, item: url },
        ],
      },
      {
        "@type": "Article",
        "@id": `${url}#article`,
        url,
        headline: facts.title,
        description,
        inLanguage: "en",
        author: { "@type": "Person", "@id": `${origin}/#person`, name: facts.name },
        mainEntityOfPage: { "@id": `${url}#webpage` },
      },
    ],
  };
}

/**
 * The page's preview card: that it is a case study, the work's name and whose it is, or the site's
 * own case-study card when the page cannot be read (`facts` is null).
 */
export function caseStudyOpenGraphCard(
  origin: string,
  facts: CaseStudyPageFacts | null,
): OpenGraphCard {
  if (facts === null) return textCard(origin, LABEL, new URL(origin).host, null);
  return textCard(origin, LABEL, facts.title, `By ${facts.name}`);
}

function describe(origin: string, facts: CaseStudyPageFacts) {
  const summary = plainText(facts.summary, DESCRIPTION_MAX);
  return {
    title: pageTitle(facts.name, facts.title, LABEL),
    description: summary === "" ? `${facts.title}, a case study by ${facts.name}.` : summary,
    url: pageUrl(origin, facts.href),
  };
}
