// The content pages: small pages of site content addressed by slug. A page refers to nothing and
// nothing refers to it, so a create is refused only for a taken slug and an update or a delete only
// for a missing one.
import type { Page, PageCreate, PageList, PageUpdate } from "@sebela/contracts";
import type { PagePersistence } from "@sebela/db";

/**
 * Every operation on content pages, as their contracts read them.
 *
 * - `listPages`: every page, by title ignoring case, then slug; `[]` when there is none.
 * - `getPage`, `updatePage`, `deletePage`: `not_found` for a missing slug.
 * - `createPage`: `conflict` for a taken slug.
 * - `updatePage`: changes only the given fields and moves `updatedAt`; the slug never changes.
 */
export interface PageService {
  listPages(): Promise<PageList>;
  getPage(slug: string): Promise<Page>;
  createPage(input: PageCreate): Promise<Page>;
  updatePage(slug: string, changes: PageUpdate): Promise<Page>;
  deletePage(slug: string): Promise<void>;
}

export function createPageService(persistence: PagePersistence): PageService {
  const notImplemented = () =>
    Promise.reject(new Error("Not implemented.", { cause: persistence }));
  return {
    listPages: notImplemented,
    getPage: notImplemented,
    createPage: notImplemented,
    updatePage: notImplemented,
    deletePage: notImplemented,
  };
}
