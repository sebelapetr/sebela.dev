import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { readDatabaseConfig } from "../../config.js";
import { openConnection, type Connection } from "../../connection.js";
import { createTemporaryDatabase, type TemporaryDatabase } from "../../testing.js";
import { createPagePersistence, type PagePersistence } from "./index.js";

/** A fictional content page, marked for the footer. */
const privacy = {
  slug: "privacy",
  title: "Privacy",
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
    expect(await pages.findPage("privacy")).toBeNull();
  });

  it("creates a page and reads it back with its timestamps", async () => {
    const created = await pages.createPage(privacy);
    expect(created).toMatchObject({ ok: true, page: privacy });
    if (!created.ok) throw new Error("The fixture page was refused.");
    expect(created.page.id).toEqual(expect.any(String));
    expect(created.page.createdAt).toBeInstanceOf(Date);
    expect(created.page.updatedAt).toEqual(created.page.createdAt);
    expect(await pages.findPage(privacy.slug)).toEqual(created.page);
  });

  it("lists every page by title, then slug, ignoring the title's case", async () => {
    await pages.createPage({ ...privacy, slug: "terms", title: "Terms", inFooter: false });
    await pages.createPage({ ...privacy, slug: "imprint-b", title: "imprint" });
    await pages.createPage({ ...privacy, slug: "imprint-a", title: "Imprint" });
    await pages.createPage(privacy);
    const listed = await pages.listPages();
    expect(listed.map((page) => page.slug)).toEqual(["imprint-a", "imprint-b", "privacy", "terms"]);
    expect(listed.find((page) => page.slug === "terms")).toMatchObject({ inFooter: false });
  });

  it("refuses a taken slug as a conflict and keeps the first page", async () => {
    await pages.createPage(privacy);
    await expect(pages.createPage({ ...privacy, title: "Another" })).resolves.toEqual({
      ok: false,
      reason: "conflict",
    });
    expect(await pages.findPage(privacy.slug)).toMatchObject({ title: "Privacy" });
  });

  it("changes only the given fields and moves updatedAt", async () => {
    const created = await pages.createPage(privacy);
    if (!created.ok) throw new Error("The fixture page was refused.");

    const updated = await pages.updatePage(privacy.slug, { inFooter: false });
    expect(updated).toMatchObject({
      ok: true,
      page: { ...privacy, inFooter: false, createdAt: created.page.createdAt },
    });
    if (!updated.ok) throw new Error("The update was refused.");
    expect(updated.page.updatedAt.getTime()).toBeGreaterThan(created.page.updatedAt.getTime());

    const retitled = await pages.updatePage(privacy.slug, { title: "Privacy notice" });
    expect(retitled).toMatchObject({
      ok: true,
      page: { title: "Privacy notice", body: privacy.body, inFooter: false },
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
    await pages.createPage(privacy);
    await expect(pages.deletePage(privacy.slug)).resolves.toEqual({ ok: true });
    expect(await pages.findPage(privacy.slug)).toBeNull();
    expect(await pages.listPages()).toEqual([]);
  });
});
