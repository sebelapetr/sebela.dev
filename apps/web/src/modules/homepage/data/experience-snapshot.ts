import type { Technology, Topic } from "@sebela/api-client";

import { careerYears } from "../../_shared";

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

/**
 * The homepage's compact Experience block: the career's whole years (software development overall),
 * the summary sentence, and two columns — software engineering (the engineering focus topics and
 * the core technologies) and AI engineering (the AI engineering focus topics and technologies).
 * Secondary technologies stay on the experience page; a column without content is left out.
 */
export function toExperienceSnapshot(
  source: ExperienceSnapshotSource,
  today: Date,
): ExperienceSnapshot {
  const primary = source.technologies.filter((technology) => technology.tier === "primary");
  const stack = (group: Technology["group"]) =>
    primary.filter((technology) => technology.group === group).map((technology) => technology.name);
  const names = (topics: readonly Topic[]) => topics.map((topic) => topic.name);
  const columns: ExperienceColumn[] = [
    {
      key: "software",
      heading: "Software engineering",
      focus: names(source.engineeringFocus),
      stack: stack("core"),
    },
    {
      key: "ai",
      heading: "AI engineering",
      focus: names(source.aiEngineeringFocus),
      stack: stack("ai_engineering_focus"),
    },
  ];
  const summary = source.experienceSummary?.trim() ?? "";
  return {
    years: careerYears(source.careerStartedOn, today),
    summary: summary === "" ? null : summary,
    columns: columns.filter((column) => column.focus.length > 0 || column.stack.length > 0),
  };
}
