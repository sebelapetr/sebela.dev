import type { Exploration, Project } from "@sebela/api-client";

import {
  anchorHref,
  caseStudyHref,
  explorationStatusText,
  formatMonthPeriod,
  plainText,
} from "../../_shared";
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
  /** The external link's host, shown in the cover's browser bar; null leaves the bar without one. */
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
  const candidates = [
    ...projects
      .filter((project) => project.selectedForHomepage)
      .map((project) => ({
        position: project.homepagePosition,
        item: projectItem(project, covers.projects.get(project.slug) ?? null),
      })),
    ...explorations
      .filter((exploration) => exploration.selectedForHomepage && exploration.status !== "designed")
      .map((exploration) => ({
        position: exploration.homepagePosition,
        item: explorationItem(exploration, covers.explorations.get(exploration.slug) ?? null),
      })),
  ];
  // A stable sort: equal positions, and the ones without, keep projects first in the API's order.
  return candidates
    .toSorted((a, b) => (a.position ?? Infinity) - (b.position ?? Infinity))
    .map(({ item }) => item);
}

type Card = NonNullable<Project["homepageCard"]> | NonNullable<Exploration["homepageCard"]>;

/** What both kinds share: the card's words, the activity, the links and the cover. */
function common(
  kind: SelectedWorkItem["kind"],
  record: Project | Exploration,
  card: Card | null,
  fallback: { readonly teaser: string; readonly tags: readonly string[] },
  cover: Cover | null,
) {
  const external = card === null ? null : externalLinkOf(card.link ?? null);
  const hasCaseStudy = record.caseStudy !== null;
  return {
    kind,
    slug: record.slug,
    name: record.name,
    category: card?.category ?? null,
    activity: record.endedOn === null ? ("active" as const) : ("archived" as const),
    teaser: card?.teaser ?? firstSentence(fallback.teaser),
    tags: card?.tags ?? fallback.tags,
    facts: card?.facts ?? [],
    href: hasCaseStudy
      ? caseStudyHref({ kind, slug: record.slug })
      : anchorHref({ kind, slug: record.slug }),
    linkLabel: hasCaseStudy
      ? "Explore case study"
      : kind === "project"
        ? "View the project"
        : "View the exploration",
    externalLink: external?.link ?? null,
    frameAddress: external?.host ?? null,
    cover,
  };
}

function projectItem(project: Project, cover: Cover | null): SelectedWorkItem {
  const card = project.homepageCard;
  const period = formatMonthPeriod(project.startedOn, project.endedOn);
  const badge = card?.badge ?? null;
  return {
    ...common("project", project, card, { teaser: project.problem, tags: [] }, cover),
    statusLine: badge === null ? period : `${badge} · ${period}`,
  };
}

function explorationItem(exploration: Exploration, cover: Cover | null): SelectedWorkItem {
  const fallback = {
    teaser: exploration.summary,
    tags: exploration.topics.map((topic) => topic.name),
  };
  const period = formatMonthPeriod(exploration.startedOn, exploration.endedOn);
  return {
    ...common("exploration", exploration, exploration.homepageCard, fallback, cover),
    statusLine: `${explorationStatusText(exploration.status).label} · ${period}`,
  };
}

/** The first sentence of a Markdown text as plain text; the whole text when it has no sentence end. */
function firstSentence(markdown: string): string {
  const text = plainText(markdown, Number.MAX_SAFE_INTEGER);
  return text.split(/(?<=[.!?])\s/, 1)[0] ?? text;
}

/** The card's link and its host, only for an `https` address; anything else is never shown. */
function externalLinkOf(link: { readonly label: string; readonly url: string } | null): {
  readonly link: { readonly label: string; readonly url: string };
  readonly host: string;
} | null {
  if (link === null) return null;
  try {
    const url = new URL(link.url);
    return url.protocol === "https:"
      ? { link: { label: link.label, url: link.url }, host: url.host }
      : null;
  } catch {
    return null;
  }
}
