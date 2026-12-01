// What the sitemap and llms.txt list of the case studies: every project and exploration the
// profile reads that has a case study, and the address of each one's own page.
import type { Exploration, ExplorationStatus, Project } from "@sebela/api-client";

import { caseStudyHref } from "../../_shared";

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
export function discoveredCaseStudies(profile: {
  readonly projects: readonly Project[];
  readonly explorations: readonly Exploration[];
}): DiscoveredCaseStudy[] {
  return [
    ...profile.projects
      .filter((project) => project.caseStudy !== null)
      .map(({ slug, name, summary }) => ({
        kind: "project" as const,
        slug,
        name,
        summary,
        status: null,
      })),
    ...profile.explorations
      .filter((exploration) => exploration.caseStudy !== null)
      .map(({ slug, name, summary, status }) => ({
        kind: "exploration" as const,
        slug,
        name,
        summary,
        status,
      })),
  ];
}

/** Each case study's own page, in the given order. */
export function caseStudyPaths(caseStudies: readonly DiscoveredCaseStudy[]): string[] {
  return caseStudies.map(({ kind, slug }) => caseStudyHref({ kind, slug }));
}
