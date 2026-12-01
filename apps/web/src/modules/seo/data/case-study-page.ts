// The metadata, structured data and preview image of a case study's page.
import type { Metadata } from "next";

import type { OpenGraphCard } from "./open-graph-card";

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

export function caseStudyPageMetadata(_origin: string, _facts: CaseStudyPageFacts): Metadata {
  throw new Error("not implemented", { cause: [_origin, _facts] });
}

export function caseStudyStructuredData(_origin: string, _facts: CaseStudyPageFacts): object {
  throw new Error("not implemented", { cause: [_origin, _facts] });
}

export function caseStudyOpenGraphCard(
  _origin: string,
  _facts: CaseStudyPageFacts | null,
): OpenGraphCard {
  throw new Error("not implemented", { cause: [_origin, _facts] });
}
