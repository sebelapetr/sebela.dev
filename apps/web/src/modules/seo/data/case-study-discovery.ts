// What the sitemap and llms.txt list of the case studies: every project and exploration the
// profile reads that has a case study, and the address of each one's own page.
import type { ExplorationStatus, Exploration, Project } from "@sebela/api-client";

/** A case study as the discovery lists it. */
export interface DiscoveredCaseStudy {
  readonly kind: "project" | "exploration";
  readonly slug: string;
  readonly name: string;
  /** Markdown: the work's summary. */
  readonly summary: string;
  /** An exploration's stored status; null for a project. */
  readonly status: ExplorationStatus | null;
}

/** The case studies of the profile's projects, then of its explorations, each in the API's order. */
export function discoveredCaseStudies(_profile: {
  readonly projects: readonly Project[];
  readonly explorations: readonly Exploration[];
}): DiscoveredCaseStudy[] {
  throw new Error("not implemented", { cause: _profile });
}

/** Each case study's own page, in the given order. */
export function caseStudyPaths(_caseStudies: readonly DiscoveredCaseStudy[]): string[] {
  throw new Error("not implemented", { cause: _caseStudies });
}
