import type { Exploration, Project } from "@sebela/api-client";

import type { Cover, HomepageCovers } from "../../profile";

/** One card of the homepage's Selected work, a project's or an exploration's alike. */
export interface SelectedWorkItem {
  readonly kind: "project" | "exploration";
  readonly slug: string;
  readonly name: string;
  /** The card's short category above the name; null without a homepage card. */
  readonly category: string | null;
  /** `active` while the record is ongoing (no `endedOn`), else `archived`. */
  readonly activity: "active" | "archived";
  /**
   * The line under the name: an exploration's stored status and its period by months
   * (`Built · Feb – May 2026`), a project's card badge before its period, or the period alone.
   */
  readonly statusLine: string;
  /** Plain text: one or two sentences. */
  readonly teaser: string;
  /** Plain labels shown as chips. */
  readonly tags: readonly string[];
  readonly facts: readonly { readonly label: string; readonly value: string }[];
  /** The case study's own page when there is one, else the record's place on the experience page. */
  readonly href: string;
  /** What `href` leads to, for example `Explore case study`. */
  readonly linkLabel: string;
  /** The card's external `https` link, shown beside `href`; null without one. */
  readonly externalLink: { readonly label: string; readonly url: string } | null;
  /** The external link's host, shown in the cover's browser frame; null draws no frame. */
  readonly frameAddress: string | null;
  readonly cover: Cover | null;
}

/**
 * The projects and explorations selected for the homepage as cards, ordered by their shared
 * homepage position, lowest first; the ones without a position follow, projects before
 * explorations, each kind in the API's order (ties keep that order too). A designed exploration is
 * never shown, even when it reads as selected. A record's homepage card supplies its words; without
 * one, the teaser is the first sentence of an exploration's summary or a project's problem, the
 * tags are an exploration's topics, and there is no category, fact or external link. `covers` are
 * the covers read for the selected records, by kind and slug. Without any selection, the list is
 * empty.
 */
export function toSelectedWork(
  projects: readonly Project[],
  explorations: readonly Exploration[],
  covers: HomepageCovers,
): SelectedWorkItem[] {
  throw new Error("not implemented", { cause: [projects, explorations, covers] });
}
