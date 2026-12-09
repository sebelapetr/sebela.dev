import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { readDatabaseConfig } from "../../config.js";
import { openConnection, type Connection } from "../../connection.js";
import { createTemporaryDatabase, type TemporaryDatabase } from "../../testing.js";
import { createPagePersistence, type PagePersistence } from "./index.js";

/** A fictional content page, marked for the footer. */
const colophon = {
  slug: "colophon",
  title: "Colophon",
  body: "The fictional controller processes server logs.",
  inFooter: true,
};

describe("content page persistence", () => {
  let database: TemporaryDatabase;
  let connection: Connection;
  let pages: PagePersistence;

  beforeAll(async () => {
    database = await createTemporaryDatabase(readDatabaseConfig(process.env));
    connection = openConnection(database.config);
    pages = createPagePersistence(connection.db);
  });

  afterAll(async () => {
    await connection.close();
    await database.drop();
  });

  beforeEach(async () => {
    await connection.db.execute(sql`truncate table site.pages`);
  });

  it("lists no pages as an empty list and finds no missing page", async () => {
    expect(await pages.listPages()).toEqual([]);
    expect(await pages.findPage("colophon")).toBeNull();
  });

  it("creates a page and reads it back with its timestamps", async () => {
    const created = await pages.createPage(colophon);
    expect(created).toMatchObject({ ok: true, page: colophon });
    if (!created.ok) throw new Error("The fixture page was refused.");
    expect(created.page.id).toEqual(expect.any(String));
    expect(created.page.createdAt).toBeInstanceOf(Date);
    expect(created.page.updatedAt).toEqual(created.page.createdAt);
    expect(await pages.findPage(colophon.slug)).toEqual(created.page);
  });

  it("lists every page by title, then slug, ignoring the title's case", async () => {
    await pages.createPage({ ...colophon, slug: "terms", title: "Terms", inFooter: false });
    await pages.createPage({ ...colophon, slug: "imprint-b", title: "imprint" });
    await pages.createPage({ ...colophon, slug: "imprint-a", title: "Imprint" });
    await pages.createPage(colophon);
    const listed = await pages.listPages();
    expect(listed.map((page) => page.slug)).toEqual([
      "colophon",
      "imprint-a",
      "imprint-b",
      "terms",
    ]);
    expect(listed.find((page) => page.slug === "terms")).toMatchObject({ inFooter: false });
  });

  it("refuses a taken slug as a conflict and keeps the first page", async () => {
    await pages.createPage(colophon);
    await expect(pages.createPage({ ...colophon, title: "Another" })).resolves.toEqual({
      ok: false,
      reason: "conflict",
    });
    expect(await pages.findPage(colophon.slug)).toMatchObject({ title: "Colophon" });
  });

  it("changes only the given fields and moves updatedAt", async () => {
    const created = await pages.createPage(colophon);
    if (!created.ok) throw new Error("The fixture page was refused.");

    const updated = await pages.updatePage(colophon.slug, { inFooter: false });
    expect(updated).toMatchObject({
      ok: true,
      page: { ...colophon, inFooter: false, createdAt: created.page.createdAt },
    });
    if (!updated.ok) throw new Error("The update was refused.");
    expect(updated.page.updatedAt.getTime()).toBeGreaterThan(created.page.updatedAt.getTime());

    const retitled = await pages.updatePage(colophon.slug, { title: "About this site" });
    expect(retitled).toMatchObject({
      ok: true,
      page: { title: "About this site", body: colophon.body, inFooter: false },
    });
  });

  it("refuses to update or delete a missing page", async () => {
    await expect(pages.updatePage("missing", { title: "Missing" })).resolves.toEqual({
      ok: false,
      reason: "not_found",
    });
    await expect(pages.deletePage("missing")).resolves.toEqual({ ok: false, reason: "not_found" });
  });

  it("deletes a page", async () => {
    await pages.createPage(colophon);
    await expect(pages.deletePage(colophon.slug)).resolves.toEqual({ ok: true });
    expect(await pages.findPage(colophon.slug)).toBeNull();
    expect(await pages.listPages()).toEqual([]);
  });
});
