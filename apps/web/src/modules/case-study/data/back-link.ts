import { routes, selectedWorkAnchor } from "../../_shared";

/** Where a case study's back link leads and what it says. */
export interface BackLink {
  /** The visible name of the page the link returns to, such as "Selected work". */
  name: string;
  /** The full accessible phrase, such as "Back to selected work". */
  phrase: string;
  /** The link's target when it cannot go back in history. */
  href: string;
  /** How far to go back in history (negative), or null to follow `href`. */
  historyDelta: number | null;
}

/** What the browser knows about how the visitor reached the case study. */
export interface BackLinkSituation {
  /** The case study's current URL. */
  currentUrl: string;
  /** The work's place on the experience page, such as "/experience#project-x". */
  workHref: string;
  /** Earlier history entries, nearest first, or null where the browser cannot list them. */
  earlierUrls: readonly (string | null)[] | null;
  /** The URL the document was loaded with, or null when unknown. */
  documentUrl: string | null;
  /** The document's referrer, or "" when none. */
  referrer: string;
}

interface Origin {
  name: string;
  href: (workHref: string) => string;
}

const EXPERIENCE: Origin = { name: "Experience", href: (workHref) => workHref };

/** The pages a case study is opened from, by exact pathname. */
const ORIGINS: Readonly<Record<string, Origin>> = {
  [routes.home]: { name: "Selected work", href: () => selectedWorkAnchor.href },
  [routes.experience]: EXPERIENCE,
  [routes.services]: { name: "Services", href: () => routes.services },
};

function toLink(origin: Origin, workHref: string, historyDelta: number | null): BackLink {
  return {
    name: origin.name,
    phrase: `Back to ${origin.name.toLowerCase()}`,
    href: origin.href(workHref),
    historyDelta,
  };
}

function parse(url: string | null): URL | null {
  if (!url) return null;
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

function sameSite(url: URL | null, current: URL): url is URL {
  return url?.origin === current.origin;
}

function samePage(url: URL | null, current: URL): boolean {
  return sameSite(url, current) && url.pathname === current.pathname;
}

/** The known origin a same-site URL names, or null. */
function originOf(url: URL | null, current: URL): Origin | null {
  return sameSite(url, current) ? (ORIGINS[url.pathname] ?? null) : null;
}

/** The server-rendered link: the work's place on the experience page. */
export function fallbackBackLink(workHref: string): BackLink {
  return toLink(EXPERIENCE, workHref, null);
}

/**
 * Decides where the back link leads. The nearest earlier history entry on another page wins:
 * a known origin is returned to through history, anything else falls back. Without such an
 * entry, a same-site referrer of the document loaded as this page names the origin, as a link.
 */
export function resolveBackLink(situation: BackLinkSituation): BackLink {
  const { workHref } = situation;
  const current = parse(situation.currentUrl);
  if (!current) return fallbackBackLink(workHref);

  if (situation.earlierUrls) {
    for (const [index, entry] of situation.earlierUrls.entries()) {
      const url = parse(entry);
      if (samePage(url, current)) continue;
      const origin = originOf(url, current);
      return origin ? toLink(origin, workHref, -(index + 1)) : fallbackBackLink(workHref);
    }
  }

  if (samePage(parse(situation.documentUrl), current)) {
    const origin = originOf(parse(situation.referrer), current);
    if (origin) return toLink(origin, workHref, null);
  }
  return fallbackBackLink(workHref);
}
