// Which disclosures a link to an item on the experience page must open. Pure, so the server builds
// the index once and the client resolves the address's hash against it.
import { anchorId } from "../../_shared";
import type { ExplorationRow } from "../data/explorations";
import type { TechnologyGroup } from "../data/technologies";
import type { TimelineEntry } from "../data/timeline";

/**
 * Every anchor on the page and the disclosures (by their anchors) that must be open for it to
 * show, outermost first: an experience opens itself, a project its experience, the secondary
 * technologies their own collapsed list; the independent R&D block, an exploration and the other
 * technology groups are always shown and open nothing. Case studies have their own pages
 * (`movedLinks`). A plain object, so it can pass from the server to the client.
 */
export type DeepLinkIndex = Readonly<Record<string, readonly string[]>>;

/** A hash that names an item on the page: the item's anchor and what to open to show it. */
export interface DeepLink {
  readonly anchor: string;
  readonly open: readonly string[];
}

/** Everything on the experience page a link can point at. */
export interface ExperiencePageItems {
  readonly timeline: readonly TimelineEntry[];
  readonly explorations: readonly ExplorationRow[];
  readonly technologies: readonly TechnologyGroup[];
}

export function deepLinkIndex({
  timeline,
  explorations,
  technologies,
}: ExperiencePageItems): DeepLinkIndex {
  const index: Record<string, readonly string[]> = {};
  for (const entry of timeline) {
    index[entry.anchor] = [entry.anchor];
    for (const project of entry.projects) {
      index[project.anchor] = [entry.anchor];
    }
  }
  if (explorations.length > 0) index[anchorId({ kind: "independent-rd" })] = [];
  for (const exploration of explorations) {
    index[exploration.anchor] = [];
  }
  for (const group of technologies) {
    index[group.anchor] = group.key === "secondary" ? [group.anchor] : [];
  }
  return index;
}

/**
 * The item a hash (`#project-…`, with or without `#`, percent-encoded or not) names, or null when
 * the page has no such item: an empty, malformed, unknown or removed anchor opens nothing.
 */
export function resolveDeepLink(hash: string, index: DeepLinkIndex): DeepLink | null {
  const anchor = anchorOf(hash);
  // Own keys only: a hash such as `#constructor` must not reach the object's prototype.
  if (anchor === null || !Object.hasOwn(index, anchor)) return null;
  const open = index[anchor];
  return open === undefined ? null : { anchor, open };
}

/** The anchor a hash names, decoded, or null for an empty or malformed hash. */
function anchorOf(hash: string): string | null {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  if (raw === "") return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

/** What made the page follow a link: its load (also after a page change) or a step within it. */
export type DeepLinkTrigger = "load" | "navigation";

/**
 * How the target comes into view: at once when the page loads with the link (a page change stays a
 * jump), smoothly when the visitor moves within the page, and at once again with reduced motion.
 */
export function deepLinkScrollBehavior(
  trigger: DeepLinkTrigger,
  reducedMotion: boolean,
): "instant" | "smooth" {
  return trigger === "navigation" && !reducedMotion ? "smooth" : "instant";
}

/**
 * The hash (`#…`) a link's address points to when it stays on the current document (same origin,
 * path and query), or null for another page, another address or a link without a hash.
 */
export function inPageHash(href: string, current: string): string | null {
  let target: URL;
  let page: URL;
  try {
    page = new URL(current);
    target = new URL(href, page);
  } catch {
    return null;
  }
  const samePage =
    target.origin === page.origin &&
    target.pathname === page.pathname &&
    target.search === page.search;
  return samePage && target.hash.length > 1 ? target.hash : null;
}

/**
 * The anchors case studies had on this page before they moved to their own pages
 * (`case-study-<project slug>`, `exploration-<slug>--case-study`), each with the page it moved to,
 * so an old shared link still reaches its case study. A plain object, so it can pass from the
 * server to the client.
 */
export type MovedLinks = Readonly<Record<string, string>>;

export function movedLinks({ timeline, explorations }: ExperiencePageItems): MovedLinks {
  const moved: Record<string, string> = {};
  for (const entry of timeline) {
    for (const project of entry.projects) {
      if (project.caseStudy === null) continue;
      moved[anchorId({ kind: "case-study", project: project.slug })] = project.caseStudy.href;
    }
  }
  for (const exploration of explorations) {
    if (exploration.caseStudy === null) continue;
    moved[anchorId({ kind: "exploration-case-study", exploration: exploration.slug })] =
      exploration.caseStudy.href;
  }
  return moved;
}

/**
 * The page a hash's case study moved to, or null when the hash names no moved case study (an
 * anchor still on the page among them). Decodes the hash as `resolveDeepLink` does.
 */
export function resolveMovedLink(hash: string, moved: MovedLinks): string | null {
  const anchor = anchorOf(hash);
  if (anchor === null || !Object.hasOwn(moved, anchor)) return null;
  return moved[anchor] ?? null;
}
