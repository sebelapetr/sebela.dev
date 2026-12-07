// Content page persistence: the `site.pages` table behind a small interface. A page refers to
// nothing and nothing refers to it, so only a taken slug refuses a create and only a missing slug
// refuses an update or a delete.
import type { Database } from "../../database.js";

/** The writable fields of a content page. */
export interface PageFields {
  title: string;
  body: string;
  inFooter: boolean;
}

/** A stored content page. */
export interface PageRecord extends PageFields {
  id: string;
  slug: string;
  createdAt: Date;
  updatedAt: Date;
}

export type CreatePageResult = { ok: true; page: PageRecord } | { ok: false; reason: "conflict" };
export type UpdatePageResult = { ok: true; page: PageRecord } | { ok: false; reason: "not_found" };
export type DeletePageResult = { ok: true } | { ok: false; reason: "not_found" };

/** Every operation on content pages. */
export interface PagePersistence {
  /** Every page, ordered by title ignoring case, then slug; `[]` when there is none. */
  listPages(): Promise<PageRecord[]>;
  /** The page with this slug, or `null`. */
  findPage(slug: string): Promise<PageRecord | null>;
  /** Stores a new page; refuses a slug another page has. */
  createPage(fields: PageFields & { slug: string }): Promise<CreatePageResult>;
  /** Changes only the given fields and moves `updatedAt`; the slug never changes. */
  updatePage(slug: string, changes: Partial<PageFields>): Promise<UpdatePageResult>;
  /** Removes the page. */
  deletePage(slug: string): Promise<DeletePageResult>;
}

export function createPagePersistence(db: Database): PagePersistence {
  const notImplemented = () => Promise.reject(new Error("Not implemented.", { cause: db }));
  return {
    listPages: notImplemented,
    findPage: notImplemented,
    createPage: notImplemented,
    updatePage: notImplemented,
    deletePage: notImplemented,
  };
}
