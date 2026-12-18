import type { ApiClient } from "@sebela/api-client";
import { SlugParamsSchema } from "@sebela/contracts";

import type { FooterPageLink } from "../../_shared";

/** What a content page's address shows: its slug, title, Markdown body and last change. */
export interface ContentPage {
  readonly slug: string;
  readonly title: string;
  /** Markdown. */
  readonly body: string;
  /** When the page last changed, an instant. */
  readonly updatedAt: string;
}

/** A content page, no page at that address, or a page that cannot be read now. */
export type ContentPageResult =
  | { readonly status: "ready"; readonly page: ContentPage }
  | { readonly status: "missing" }
  | { readonly status: "unavailable" };

/** A content page as the footer and the sitemap list it. */
export interface PageListEntry {
  readonly slug: string;
  readonly title: string;
  readonly inFooter: boolean;
  /** When the page last changed in any field, an instant; the sitemap's `lastmod`. */
  readonly updatedAt: string;
}

/** Every content page in the API's order (title, then slug), or a list that cannot be read now. */
export type PageListResult =
  | { readonly status: "ready"; readonly pages: readonly PageListEntry[] }
  | { readonly status: "unavailable" };

export interface LoadPagesOptions {
  /** How long the request may take; 5 seconds by default. */
  readonly timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 5_000;

function requestInit(options: LoadPagesOptions) {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  return { cache: "no-store" as const, signal: AbortSignal.timeout(timeoutMs) };
}

/**
 * Reads the content page at `/<slug>` from the API's public route, uncached and limited in time.
 * It does not depend on a published profile. A page that does not exist, or an address that is not
 * a slug (never asked for), is missing; any other failed read makes it unavailable.
 */
export async function loadContentPage(
  client: ApiClient,
  slug: string,
  options: LoadPagesOptions = {},
): Promise<ContentPageResult> {
  if (!SlugParamsSchema.shape.slug.safeParse(slug).success) return { status: "missing" };
  try {
    const read = await client.GET("/v1/pages/{slug}", {
      params: { path: { slug } },
      ...requestInit(options),
    });
    if (read.data === undefined) {
      const { status } = read.response;
      return status === 404 || status === 400 ? { status: "missing" } : { status: "unavailable" };
    }
    const { title, body, updatedAt } = read.data;
    return { status: "ready", page: { slug: read.data.slug, title, body, updatedAt } };
  } catch {
    return { status: "unavailable" };
  }
}

/**
 * Reads every content page's slug, title, footer flag and last change from the API's public route, in the API's
 * order (title, then slug), uncached and limited in time. Any failed read makes it unavailable.
 */
export async function loadPageList(
  client: ApiClient,
  options: LoadPagesOptions = {},
): Promise<PageListResult> {
  try {
    const read = await client.GET("/v1/pages", requestInit(options));
    if (read.data === undefined) return { status: "unavailable" };
    return {
      status: "ready",
      pages: read.data.map(({ slug, title, inFooter, updatedAt }) => ({
        slug,
        title,
        inFooter,
        updatedAt,
      })),
    };
  } catch {
    return { status: "unavailable" };
  }
}

/**
 * The footer's rows: each page marked for the footer, labelled with its title, in the list's order.
 * A list that cannot be read gives none, so the footer keeps its other links.
 */
export function footerPages(list: PageListResult): readonly FooterPageLink[] {
  if (list.status !== "ready") return [];
  return list.pages
    .filter((page) => page.inFooter)
    .map((page) => ({ title: page.title, href: `/${page.slug}` }));
}
