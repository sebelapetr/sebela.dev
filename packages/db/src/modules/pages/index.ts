// Content page persistence: the `site.pages` table behind a small interface. A page refers to
// nothing and nothing refers to it, so only a taken slug refuses a create and only a missing slug
// refuses an update or a delete.
import { asc, eq, sql } from "drizzle-orm";

import type { Database } from "../../database.js";
import { pages } from "./schema.js";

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

/** `clock_timestamp()`, not `now()`: it advances also within one transaction. */
const now = sql`clock_timestamp()`;

const columns = {
  id: pages.id,
  slug: pages.slug,
  title: pages.title,
  body: pages.body,
  inFooter: pages.inFooter,
  createdAt: pages.createdAt,
  updatedAt: pages.updatedAt,
};

export function createPagePersistence(db: Database): PagePersistence {
  return {
    listPages() {
      return db
        .select(columns)
        .from(pages)
        .orderBy(asc(sql`lower(${pages.title})`), asc(pages.slug));
    },
    async findPage(slug) {
      const [row] = await db.select(columns).from(pages).where(eq(pages.slug, slug));
      return row ?? null;
    },
    async createPage(fields) {
      const [row] = await db
        .insert(pages)
        .values(fields)
        .onConflictDoNothing({ target: pages.slug })
        .returning(columns);
      return row ? { ok: true, page: row } : { ok: false, reason: "conflict" };
    },
    async updatePage(slug, changes) {
      const [row] = await db
        .update(pages)
        .set({ ...changes, updatedAt: now })
        .where(eq(pages.slug, slug))
        .returning(columns);
      return row ? { ok: true, page: row } : { ok: false, reason: "not_found" };
    },
    async deletePage(slug) {
      const [row] = await db.delete(pages).where(eq(pages.slug, slug)).returning({ id: pages.id });
      return row ? { ok: true } : { ok: false, reason: "not_found" };
    },
  };
}
