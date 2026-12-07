import type { Metadata } from "next";

import type { PageListResult } from "../../profile";
import type { DiscoveryResult } from "./roadmap-discovery";

/** What a content page's metadata rests on. */
export interface ContentPageFacts {
  readonly slug: string;
  readonly title: string;
  /** Markdown. */
  readonly body: string;
}

/** The sitemap's discovery with the content pages' addresses, or why it cannot be listed. */
export type SitemapDiscovery =
  | (Extract<DiscoveryResult, { status: "ready" }> & { readonly pagePaths: readonly string[] })
  | { readonly status: "missing" }
  | { readonly status: "unavailable" };

export function contentPageMetadata(origin: string, page: ContentPageFacts): Metadata {
  throw new Error("not implemented", { cause: [origin, page] });
}

export function contentPagePaths(list: Extract<PageListResult, { status: "ready" }>): string[] {
  throw new Error("not implemented", { cause: list });
}

export function withContentPages(
  discovery: DiscoveryResult,
  list: PageListResult,
): SitemapDiscovery {
  throw new Error("not implemented", { cause: [discovery, list] });
}
