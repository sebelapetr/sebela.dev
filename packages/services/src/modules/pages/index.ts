// The content pages: small pages of site content addressed by slug. A page refers to nothing and
// nothing refers to it, so a create is refused only for a taken slug and an update or a delete only
// for a missing one.
import type { Page, PageCreate, PageList, PageUpdate } from "@sebela/contracts";
import type { PageFields, PagePersistence, PageRecord } from "@sebela/db";

import { DomainError } from "../../errors.js";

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

const missing = (slug: string) => new DomainError("not_found", `There is no page "${slug}".`);

function toPage(record: PageRecord): Page {
  return {
    id: record.id,
    slug: record.slug,
    title: record.title,
    body: record.body,
    inFooter: record.inFooter,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

/** Drops fields that are absent or `undefined`, so they stay unchanged. */
function definedChanges(changes: PageUpdate): Partial<PageFields> {
  return Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== undefined));
}

/**
 * The content pages over their persistence. The database decides slug uniqueness while it writes,
 * so a racing create is judged on the row that results.
 */
export function createPageService(persistence: PagePersistence): PageService {
  return {
    async listPages() {
      return (await persistence.listPages()).map(toPage);
    },
    async getPage(slug) {
      const record = await persistence.findPage(slug);
      if (!record) throw missing(slug);
      return toPage(record);
    },
    async createPage(input) {
      const result = await persistence.createPage({
        slug: input.slug,
        title: input.title,
        body: input.body,
        inFooter: input.inFooter,
      });
      if (!result.ok) {
        throw new DomainError("conflict", `A page with the slug "${input.slug}" already exists.`);
      }
      return toPage(result.page);
    },
    async updatePage(slug, changes) {
      const result = await persistence.updatePage(slug, definedChanges(changes));
      if (!result.ok) throw missing(slug);
      return toPage(result.page);
    },
    async deletePage(slug) {
      const result = await persistence.deletePage(slug);
      if (!result.ok) throw missing(slug);
    },
  };
}
