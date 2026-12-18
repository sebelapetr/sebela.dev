// Whether search engines may index the site, from `WEB_INDEXING`, and how a page and a response say
// so. Off unless it is switched on: an unusable value keeps the site out of search engines too.
import type { Metadata } from "next";

import { readIndexingConfig } from "../../../config";

/**
 * Reads `WEB_INDEXING` so that it can never stop a page: an unusable value turns indexing off, and
 * each distinct problem is logged once per process, naming the variable and never its value (the
 * error of `readIndexingConfig` carries none).
 */
export function createIndexingSettings(
  log: (line: string) => void,
): (env: Readonly<Record<string, string | undefined>>) => boolean {
  const reported = new Set<string>();
  return (env) => {
    try {
      return readIndexingConfig(env);
    } catch (error) {
      const message = error instanceof Error ? error.message : "unreadable settings";
      if (!reported.has(message)) {
        reported.add(message);
        log(`indexing is off: ${message}`);
      }
      return false;
    }
  };
}

const CLOSED_HEADERS: Readonly<Record<string, string>> = { "X-Robots-Tag": "noindex, nofollow" };
const NOT_FOR_SEARCH_HEADERS: Readonly<Record<string, string>> = { "X-Robots-Tag": "noindex" };

/**
 * The addresses that are never for search while the site is indexed, each with its descendants:
 * the chat and its conversations and the CV PDF's failure page (their pages' robots meta says
 * `noindex` too), the chat relay's JSON, the health check and the closed internal routes.
 */
const NOT_FOR_SEARCH: readonly string[] = [
  "/ask",
  "/cv/pdf/unavailable",
  "/api",
  "/health",
  "/internal",
];

function notForSearch(pathname: string): boolean {
  return NOT_FOR_SEARCH.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

/**
 * The response headers for the indexing decision at `pathname`: `X-Robots-Tag: noindex, nofollow`
 * on everything while indexing is off; while it is on, `noindex` on the addresses that are not for
 * search and nothing elsewhere, so a header never contradicts a page's robots meta tag.
 */
export function indexingHeaders(
  allowed: boolean,
  pathname: string,
): Readonly<Record<string, string>> {
  if (!allowed) return CLOSED_HEADERS;
  return notForSearch(pathname) ? NOT_FOR_SEARCH_HEADERS : {};
}

/** The root layout's metadata for the indexing decision: a robots meta tag while it is off. */
export function indexingMetadata(allowed: boolean): Metadata {
  return allowed ? {} : { robots: { index: false, follow: false } };
}
