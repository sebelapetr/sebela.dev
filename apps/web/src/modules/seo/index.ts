// The seo module: what search engines and language models read about the profile — each indexed
// page's metadata (titles within 60 characters) and Open Graph preview image, the structured data
// of the homepage, the experience page, the services page and the CV, the llms.txt link in every
// page's head, every AI Roadmap
// page's metadata, breadcrumbs, structured data and preview image, every case study page's
// metadata, breadcrumbs, structured data and preview image, every content page's metadata, the
// sitemap (with the content pages last), robots.txt, security.txt, the ARD manifest (built by the
// ard module) and llms.txt with the roadmap's
// and the case studies' pages, and the site icon with the web app manifest — on the
// canonical origin `WEB_SITE_ORIGIN`, from the public profile the API supplies. A profile that is
// not published answers 404 and one that cannot be read answers 503, never an empty document.
// The homepage's title and description are the profile's own search title and description when it
// has them, and its Person lists the other spellings of the name. Server-only.
import "server-only";

import type { Metadata } from "next";

import { readPublicMcpUrl } from "../../config";
import { ARD_MEDIA_TYPE, ardDocument } from "../ard";
import { NOT_STORED, PUBLIC_CACHE_CONTROL } from "./data/cache-control";
import {
  getHomepage,
  getPageList,
  getRoadmap,
  getRoadmapBookshelf,
  getRoadmapDiary,
} from "../profile";
import {
  contentPageMetadata as buildContentPageMetadata,
  withContentPages,
  type ContentPageFacts,
} from "./data/content-pages";
import { robotsTxt, sitemapXml } from "./data/indexing";
import { openGraphImage } from "./components/open-graph-image";
import { llmsTxt } from "./data/llms-txt";
import { openGraphCard } from "./data/open-graph-card";
import {
  homepageFacts,
  pageMetadata as buildPageMetadata,
  type HomepageFacts,
  type IndexedPage,
  type PageFacts,
} from "./data/page-metadata";
import { notFoundResponse, profileTextResponse, textResponse } from "./data/responses";
import {
  roadmapOpenGraphCard,
  roadmapPageMetadata as buildRoadmapPageMetadata,
  type RoadmapPageFacts,
} from "./data/roadmap-page";
import { caseStudyPaths, discoveredCaseStudies } from "./data/case-study-discovery";
import { discoveryResult, roadmapPaths, type DiscoveryResult } from "./data/roadmap-discovery";
import { securityTxt } from "./data/security-txt";
import { siteOrigin } from "./data/site-origin";
import { webManifest } from "./data/site-icon";
import {
  caseStudyOpenGraphCard,
  caseStudyPageMetadata as buildCaseStudyPageMetadata,
  type CaseStudyPageFacts,
} from "./data/case-study-page";

export { LlmsTxtLink } from "./components/llms-txt-link";

export {
  CvStructuredData,
  ExperienceStructuredData,
  ServicesStructuredData,
} from "./components/page-structured-data";

export { ProfileStructuredData } from "./components/profile-structured-data";

export { RoadmapStructuredData } from "./components/roadmap-structured-data";
export { CaseStudyStructuredData } from "./components/case-study-structured-data";
export type { CaseStudyPageFacts } from "./data/case-study-page";

export type { RoadmapPageCrumb, RoadmapPageFacts } from "./data/roadmap-page";

export type { HomepageFacts, IndexedPage, PageFacts } from "./data/page-metadata";

export type { ContentPageFacts } from "./data/content-pages";

export { isPreviewPage } from "./data/open-graph-card";

/**
 * The site icon: /favicon.ico (16, 32 and 48 px), an SVG that follows the browser's colour scheme,
 * the 180 px Apple touch icon and the manifest's 192 and 512 px icons, each under the public cache
 * rule; `siteIconLinks` are the matching links of every page's head.
 */
export { siteIconLinks, siteIconResponse, type SiteIconFile } from "./data/site-icon";

/** The answer for a preview image or document that does not exist: 404, kept out of search. */
export { notFoundResponse };

/**
 * An indexed page's metadata on the canonical origin: title, description, canonical address and
 * Open Graph basics with the page's preview image, from the facts the page read.
 */
export function pageMetadata(page: IndexedPage, facts: PageFacts): Metadata {
  return buildPageMetadata(siteOrigin(), page, facts);
}

/**
 * The homepage's metadata on the canonical origin: the profile's own search title and description
 * when it has them, otherwise the name, headline and short bio, as `pageMetadata("home", …)`.
 */
export function homepageMetadata(profile: HomepageFacts): Metadata {
  return buildPageMetadata(siteOrigin(), "home", homepageFacts(profile));
}

/**
 * An AI Roadmap page's metadata on the canonical origin: title from its breadcrumbs, description,
 * canonical address, Open Graph basics with the page's own preview image and a large Twitter card.
 */
export function roadmapPageMetadata(facts: RoadmapPageFacts): Metadata {
  return buildRoadmapPageMetadata(siteOrigin(), facts);
}

/**
 * A case study page's metadata on the canonical origin: title, description, canonical address,
 * Open Graph basics of an article with the page's own preview image and a large Twitter card.
 */
export function caseStudyPageMetadata(facts: CaseStudyPageFacts): Metadata {
  return buildCaseStudyPageMetadata(siteOrigin(), facts);
}

/**
 * A content page's metadata on the canonical origin: its title, a plain-text description from the
 * start of its body and its canonical address; no structured data and no preview image of its own.
 */
export function contentPageMetadata(page: ContentPageFacts): Metadata {
  return buildContentPageMetadata(siteOrigin(), page);
}

/**
 * The profile and the AI Roadmap's pages, read in parallel (each read once per request and served
 * from the content cache, so an edit refreshes both documents).
 */
async function readDiscovery(): Promise<DiscoveryResult> {
  const [homepage, roadmap, diary, bookshelf] = await Promise.all([
    getHomepage(),
    getRoadmap(),
    getRoadmapDiary(),
    getRoadmapBookshelf(),
  ]);
  return discoveryResult({ homepage, roadmap, diary, bookshelf });
}

/**
 * The sitemap of the indexed pages, every case study's page, every AI Roadmap page and then every
 * content page, dated by its last change; 404 or 503 while the profile or the roadmap is missing or unreadable, and 503 while
 * the content pages cannot be listed, never a sitemap with pages left out.
 */
export async function sitemapResponse(): Promise<Response> {
  const [discovery, pages] = await Promise.all([readDiscovery(), getPageList()]);
  const result = withContentPages(discovery, pages);
  const origin = siteOrigin();
  return profileTextResponse(
    result,
    "application/xml; charset=utf-8",
    ({ profile, roadmap, pageEntries }) =>
      sitemapXml(origin, [
        ...caseStudyPaths(discoveredCaseStudies(profile)),
        ...roadmapPaths(roadmap),
        ...pageEntries,
      ]),
  );
}

/** The web app manifest on the canonical origin; it reads no content, so it never fails. */
export function webManifestResponse(): Response {
  return textResponse(
    `${JSON.stringify(webManifest(siteOrigin()), null, 2)}\n`,
    "application/manifest+json",
  );
}

/** robots.txt; it reads no content, so it is served while the API is down. */
export function robotsResponse(): Response {
  return textResponse(robotsTxt(siteOrigin()), "text/plain; charset=utf-8");
}

/**
 * security.txt (RFC 9116) on the canonical origin: the private vulnerability report and the
 * security policy, valid for a while from now. It reads nothing from the API, so it always answers.
 */
export function securityTxtResponse(): Response {
  return textResponse(securityTxt(siteOrigin(), new Date()), "text/plain; charset=utf-8");
}

/**
 * The Agentic Resource Discovery manifest (the ard module) on the canonical origin, for both
 * /.well-known/ard.json and /.well-known/ai-catalog.json, with the public MCP server's entry while
 * `WEB_PUBLIC_MCP_URL` is set (read per request; an invalid value throws, naming the variable). It
 * reads nothing from the API, so it always answers, with the same document on both addresses.
 */
export function ardResponse(): Response {
  return textResponse(ardDocument(siteOrigin(), readPublicMcpUrl(process.env)), ARD_MEDIA_TYPE);
}

/**
 * llms.txt from the profile and the AI Roadmap; 404 or 503 while either is missing or unreadable.
 */
export async function llmsTxtResponse(): Promise<Response> {
  const result = await readDiscovery();
  const origin = siteOrigin();
  return profileTextResponse(result, "text/plain; charset=utf-8", ({ profile, roadmap }) =>
    llmsTxt(origin, profile, roadmap),
  );
}

/**
 * An indexed page's Open Graph preview image, a 1200 × 630 PNG: the person's name and headline
 * from the profile, or the site's own card while the profile is missing or cannot be read, so a
 * shared link always has a preview. The profile's card follows the public cache rule, so the CDN
 * keeps it as briefly as the pages; the fallback is never stored.
 */
export async function openGraphImageResponse(page: IndexedPage): Promise<Response> {
  const result = await getHomepage();
  const facts = result.status === "ready" ? result.profile : null;
  const card = openGraphCard(siteOrigin(), page, facts);
  return openGraphImage(card, facts === null ? NOT_STORED : PUBLIC_CACHE_CONTROL);
}

/**
 * An AI Roadmap page's Open Graph preview image, a 1200 × 630
 * PNG: the page's kind and name and whose roadmap it is on, or the site's own roadmap card while the
 * page cannot be read (`facts` is null), so a shared link always has a preview. The page's card
 * follows the public cache rule; the fallback is never stored. A page that does not exist has no
 * image: its route answers 404 itself.
 */
export function roadmapOpenGraphImageResponse(facts: RoadmapPageFacts | null): Response {
  const card = roadmapOpenGraphCard(siteOrigin(), facts);
  return openGraphImage(card, facts === null ? NOT_STORED : PUBLIC_CACHE_CONTROL);
}

/**
 * A case study page's Open Graph preview image, a 1200 × 630 PNG: "Case study", the work's name
 * and whose it is, or the site's own case-study card while the page cannot be read (`facts` is
 * null), so a shared link always has a preview. The page's card follows the public cache rule; the
 * fallback is never stored. A case study that does not exist has no image: its route answers 404.
 */
export function caseStudyOpenGraphImageResponse(facts: CaseStudyPageFacts | null): Response {
  const card = caseStudyOpenGraphCard(siteOrigin(), facts);
  return openGraphImage(card, facts === null ? NOT_STORED : PUBLIC_CACHE_CONTROL);
}
