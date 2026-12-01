import type { Exploration, ExplorationStatus, Project } from "@sebela/api-client";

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
 * The projects selected for the homepage, in the API's order (by experience, then position), as
 * numbered teasers. Projects that are not selected are left out; without any, the list is empty.
 */
export function toSelectedWork(
  projects: readonly Project[],
  explorations: readonly Exploration[],
): SelectedWorkItem[] {
  throw new Error("not implemented", { cause: [projects, explorations] });
}
