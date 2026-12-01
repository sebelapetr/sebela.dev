import type { Exploration, ExplorationStatus } from "@sebela/api-client";

import { anchorId, caseStudyHref, explorationStatusText } from "../../_shared";

/** An exploration's case study, which has its own page. */
export interface ExplorationCaseStudyRow {
  /** The case study's own page, `/case-studies/explorations/<slug>`. */
  readonly href: string;
}

/** One exploration as the independent R&D block shows it. */
export interface ExplorationRow {
  readonly slug: string;
  /** The stable anchor of the exploration on the page, `exploration-<slug>`. */
  readonly anchor: string;
  readonly name: string;
  /** The stored status; a page never shows one stronger than this. */
  readonly status: ExplorationStatus;
  /** The status as visible text, for example `Designed`. */
  readonly statusLabel: string;
  /** What the status means, shown beside it, for example `Tried hands-on`. */
  readonly statusMeaning: string;
  /** Markdown: one sentence. */
  readonly summary: string;
  /** The concepts involved, in their stored order. */
  readonly concepts: readonly string[];
  /** Null when the exploration has none: nothing is shown in its place. */
  readonly caseStudy: ExplorationCaseStudyRow | null;
}

/**
 * The explorations as the independent R&D block shows them, in the API's order (by position, then
 * slug), each with its stored status as visible text and its case study or null. A case study
 * never changes the status shown. Kept apart from the career timeline.
 */
export function toExplorationRows(explorations: readonly Exploration[]): ExplorationRow[] {
  return explorations.map((exploration) => {
    const status = explorationStatusText(exploration.status);
    return {
      slug: exploration.slug,
      anchor: anchorId({ kind: "exploration", slug: exploration.slug }),
      name: exploration.name,
      status: exploration.status,
      statusLabel: status.label,
      statusMeaning: status.meaning,
      summary: exploration.summary,
      concepts: exploration.concepts,
      caseStudy:
        exploration.caseStudy === null
          ? null
          : { href: caseStudyHref({ kind: "exploration", slug: exploration.slug }) },
    };
  });
}
