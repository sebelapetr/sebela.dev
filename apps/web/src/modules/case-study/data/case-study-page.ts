// A case study's page as its template and its metadata show it: the work's name, period and (for
// an exploration) stored status, the person's role, the summary as the lead, the blocks it is
// composed of, the technologies, a project's outside links and the way back to the work's place
// on the experience page, and the work's cover.
import {
  anchorHref,
  caseStudyHref,
  explorationStatusText,
  formatPeriod,
  type ExplorationStatusText,
} from "../../_shared";
import type { CaseStudyBlock, CaseStudyContent, Cover } from "../../profile";

/** A case study's page as its template shows it. */
export interface CaseStudyPage {
  readonly kind: "project" | "exploration";
  /** The project's or exploration's name, the page's `h1`. */
  readonly name: string;
  /** For example `May 2nd, 2022 – present`. */
  readonly period: string;
  /** An exploration's stored status in words; null for a project. Never stronger than stored. */
  readonly status: ExplorationStatusText | null;
  /** Plain text: the person's own contribution. */
  readonly role: string;
  /** Markdown: the work's summary, shown as the lead. */
  readonly lead: string;
  /** The blocks the case study's account is composed of, in their order. */
  readonly blocks: readonly CaseStudyBlock[];
  readonly technologies: readonly { readonly slug: string; readonly name: string }[];
  /** A project's outside links with a web address; an exploration has none. */
  readonly links: readonly { readonly label: string; readonly url: string }[];
  /** The work's own place on the experience page. */
  readonly backHref: string;
  /** The work's cover, shown under the header; null without one. */
  readonly cover: Cover | null;
}

/** What the page's metadata rests on; the seo module's `CaseStudyPageFacts`. */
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

/** The page of a case study from its content; links that are not web addresses are left out. */
export function toCaseStudyPage(content: CaseStudyContent): CaseStudyPage {
  const { record, caseStudy } = content;
  return {
    kind: record.kind,
    name: record.name,
    period: formatPeriod(record.startedOn, record.endedOn),
    status: record.kind === "exploration" ? explorationStatusText(record.status) : null,
    role: caseStudy.role,
    lead: record.summary,
    blocks: caseStudy.blocks,
    technologies: record.technologies.map(({ slug, name }) => ({ slug, name })),
    links:
      record.kind === "project"
        ? record.links
            .filter((link) => isWebAddress(link.url))
            .map(({ label, url }) => ({ label, url }))
        : [],
    backHref: anchorHref({ kind: record.kind, slug: record.slug }),
    cover: content.cover,
  };
}

/** The facts the page's metadata, structured data and preview card rest on. */
export function caseStudyPageFacts(content: CaseStudyContent): CaseStudyPageFacts {
  const { record } = content;
  return {
    name: content.name,
    kind: record.kind,
    title: record.name,
    href: caseStudyHref({ kind: record.kind, slug: record.slug }),
    summary: record.summary,
  };
}

function isWebAddress(value: string): boolean {
  try {
    const { protocol } = new URL(value);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
}
