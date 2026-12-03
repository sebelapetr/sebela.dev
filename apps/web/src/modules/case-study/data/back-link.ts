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

export function fallbackBackLink(workHref: string): BackLink {
  throw new Error("not implemented", { cause: workHref });
}

export function resolveBackLink(situation: BackLinkSituation): BackLink {
  throw new Error("not implemented", { cause: situation });
}
