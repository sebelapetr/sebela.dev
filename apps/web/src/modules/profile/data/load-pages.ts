import type { ApiClient } from "@sebela/api-client";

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
}

/** Every content page in the API's order (title, then slug), or a list that cannot be read now. */
export type PageListResult =
  | { readonly status: "ready"; readonly pages: readonly PageListEntry[] }
  | { readonly status: "unavailable" };

/** A footer row: the page's title linking to its address. */
export interface FooterPage {
  readonly title: string;
  readonly href: string;
}

export interface LoadPagesOptions {
  /** How long the request may take; 5 seconds by default. */
  readonly timeoutMs?: number;
}

export function loadContentPage(
  client: ApiClient,
  slug: string,
  options: LoadPagesOptions = {},
): Promise<ContentPageResult> {
  throw new Error("not implemented", { cause: [client, slug, options] });
}

export function loadPageList(
  client: ApiClient,
  options: LoadPagesOptions = {},
): Promise<PageListResult> {
  throw new Error("not implemented", { cause: [client, options] });
}

export function footerPages(list: PageListResult): readonly FooterPage[] {
  throw new Error("not implemented", { cause: list });
}
