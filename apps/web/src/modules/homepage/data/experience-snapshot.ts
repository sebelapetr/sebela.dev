import type { Technology, Topic } from "@sebela/api-client";

/** One discipline of the Experience block: what it focuses on and the stack it works with. */
export interface ExperienceColumn {
  readonly key: "software" | "ai";
  /** `Software engineering` or `AI engineering`. */
  readonly heading: string;
  /** The focus topics' names, in the API's order; empty leaves the row out. */
  readonly focus: readonly string[];
  /** The primary technologies' names, in the API's order; empty leaves the row out. */
  readonly stack: readonly string[];
}

/** The homepage's compact Experience block. */
export interface ExperienceSnapshot {
  /** Whole years of professional software development; null when unknown or under one. */
  readonly years: number | null;
  /** The one-sentence summary under the years; null without one. */
  readonly summary: string | null;
  /** Software engineering, then AI engineering; a column without content is left out. */
  readonly columns: readonly ExperienceColumn[];
}

export interface ExperienceSnapshotSource {
  readonly careerStartedOn: string | null;
  readonly experienceSummary: string | null;
  /** The technologies in the API's order. */
  readonly technologies: readonly Technology[];
  /** The topics in the engineering focus, in the API's order. */
  readonly engineeringFocus: readonly Topic[];
  /** The topics in the AI engineering focus, in the API's order. */
  readonly aiEngineeringFocus: readonly Topic[];
}

export function toExperienceSnapshot(
  source: ExperienceSnapshotSource,
  today: Date,
): ExperienceSnapshot {
  throw new Error("not implemented", { cause: [source, today] });
}
