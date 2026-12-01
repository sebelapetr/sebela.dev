import type { Exploration, ExplorationStatus, Project } from "@sebela/api-client";

import { anchorHref, caseStudyHref, explorationStatusText, formatPeriod } from "../../_shared";

/** What every row of the homepage's Selected work has, a project's or an exploration's. */
interface SelectedWorkRow {
  readonly slug: string;
  /** The row's number, two digits: `01`, `02`, … */
  readonly number: string;
  readonly name: string;
  /** For example `May 2nd, 2022 – present`. */
  readonly period: string;
  /** The case study's own page when there is one, else the record's place on the experience page. */
  readonly href: string;
  /** What the link leads to, for example `Read the case study`. */
  readonly linkLabel: string;
}

/** A selected project: a teaser of its problem, the person's role and its result. */
export interface SelectedProjectItem extends SelectedWorkRow {
  readonly kind: "project";
  readonly technologies: readonly { readonly slug: string; readonly name: string }[];
  /** Markdown. */
  readonly problem: string;
  /** The person's own role from the case study; null without a case study, never invented. */
  readonly role: string | null;
  /** Markdown: the project's outcome. */
  readonly result: string;
}

/** A selected exploration: independent R&D with its stored status, never shown as delivered work. */
export interface SelectedExplorationItem extends SelectedWorkRow {
  readonly kind: "exploration";
  /** The stored status: only `built` or `tested` reach the homepage. */
  readonly status: ExplorationStatus;
  /** The status as visible text, for example `Built`. */
  readonly statusLabel: string;
  /** What the status means, shown beside it. */
  readonly statusMeaning: string;
  /** Markdown: one sentence. */
  readonly summary: string;
  readonly topics: readonly { readonly slug: string; readonly name: string }[];
}

/** One row of the homepage's Selected work. */
export type SelectedWorkItem = SelectedProjectItem | SelectedExplorationItem;

/**
 * The projects and explorations selected for the homepage as numbered rows, ordered by their shared
 * homepage position, lowest first; the ones without a position follow, projects before
 * explorations, each kind in the API's order (ties keep that order too). A designed exploration is
 * never shown, even when it reads as selected, so nothing designed ever reads as delivered. Each row
 * links to its case study's page when it has one, else to its place on the experience page. Without
 * any selection, the list is empty.
 */
export function toSelectedWork(
  projects: readonly Project[],
  explorations: readonly Exploration[],
): SelectedWorkItem[] {
  const candidates = [
    ...projects
      .filter((project) => project.selectedForHomepage)
      .map((project) => ({ position: project.homepagePosition, row: projectRow(project) })),
    ...explorations
      .filter((exploration) => exploration.selectedForHomepage && exploration.status !== "designed")
      .map((exploration) => ({
        position: exploration.homepagePosition,
        row: explorationRow(exploration),
      })),
  ];
  // A stable sort: equal positions, and the ones without, keep projects first in the API's order.
  return candidates
    .toSorted((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity))
    .map(({ row }, index) => ({ ...row, number: String(index + 1).padStart(2, "0") }));
}

function projectRow(project: Project): SelectedProjectItem {
  return {
    kind: "project",
    slug: project.slug,
    number: "",
    name: project.name,
    period: formatPeriod(project.startedOn, project.endedOn),
    technologies: project.technologies.map(({ slug, name }) => ({ slug, name })),
    problem: project.problem,
    role: project.caseStudy?.role ?? null,
    result: project.result,
    href:
      project.caseStudy === null
        ? anchorHref({ kind: "project", slug: project.slug })
        : caseStudyHref({ kind: "project", slug: project.slug }),
    linkLabel: project.caseStudy === null ? "View the project" : "Read the case study",
  };
}

function explorationRow(exploration: Exploration): SelectedExplorationItem {
  const status = explorationStatusText(exploration.status);
  return {
    kind: "exploration",
    slug: exploration.slug,
    number: "",
    name: exploration.name,
    period: formatPeriod(exploration.startedOn, exploration.endedOn),
    status: exploration.status,
    statusLabel: status.label,
    statusMeaning: status.meaning,
    summary: exploration.summary,
    topics: exploration.topics.map(({ slug, name }) => ({ slug, name })),
    href:
      exploration.caseStudy === null
        ? anchorHref({ kind: "exploration", slug: exploration.slug })
        : caseStudyHref({ kind: "exploration", slug: exploration.slug }),
    linkLabel: exploration.caseStudy === null ? "View the exploration" : "Read the case study",
  };
}
