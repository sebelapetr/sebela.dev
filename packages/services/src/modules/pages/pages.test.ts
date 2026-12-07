import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { PageListSchema, PageSchema, type PageCreate } from "@sebela/contracts";
import { createPersistence, readDatabaseConfig, type Persistence } from "@sebela/db";
import { createTemporaryDatabase, type TemporaryDatabase } from "@sebela/db/testing";

import { createPageService, type PageService } from "./index.js";

/** A fictional privacy page, linked from the footer. */
const privacy: PageCreate = {
  slug: "privacy",
  title: "Privacy",
  body: "## Who processes your data\n\nThe fictional controller, reachable at hello@example.com.",
  inFooter: true,
};

describe("the content page service", () => {
  let database: TemporaryDatabase;
  let persistence: Persistence;
  let pages: PageService;

  beforeAll(async () => {
    database = await createTemporaryDatabase(readDatabaseConfig(process.env));
    persistence = createPersistence(database.config);
    pages = createPageService(persistence.pages);
  });

  afterAll(async () => {
    await persistence.close();
    await database.drop();
  });

  beforeEach(async () => {
    for (const { slug } of await pages.listPages()) await pages.deletePage(slug);
  });

  it("lists no pages as an empty list", async () => {
    await expect(pages.listPages()).resolves.toEqual([]);
  });

  it("creates a page as its contract reads it and lists it", async () => {
    const created = await pages.createPage(privacy);
    expect(PageSchema.parse(created)).toEqual(created);
    expect(created).toMatchObject(privacy);
    expect(created.updatedAt).toBe(created.createdAt);
    await expect(pages.getPage(privacy.slug)).resolves.toEqual(created);
    const listed = await pages.listPages();
    expect(PageListSchema.parse(listed)).toEqual([created]);
  });

  it("lists pages by title, then slug", async () => {
    await pages.createPage({ ...privacy, slug: "terms", title: "Terms" });
    await pages.createPage({ ...privacy, slug: "imprint-b", title: "Imprint" });
    await pages.createPage({ ...privacy, slug: "imprint-a", title: "imprint" });
    const listed = await pages.listPages();
    expect(listed.map(({ slug }) => slug)).toEqual(["imprint-a", "imprint-b", "terms"]);
  });

  it("refuses a missing page as not_found", async () => {
    await expect(pages.getPage("missing")).rejects.toMatchObject({ code: "not_found" });
    await expect(pages.updatePage("missing", { title: "Missing" })).rejects.toMatchObject({
      code: "not_found",
    });
    await expect(pages.deletePage("missing")).rejects.toMatchObject({ code: "not_found" });
  });

  it("refuses a taken slug as a conflict", async () => {
    await pages.createPage(privacy);
    await expect(pages.createPage({ ...privacy, title: "Another" })).rejects.toMatchObject({
      code: "conflict",
    });
  });

  it("changes only the given fields and moves updatedAt", async () => {
    const created = await pages.createPage(privacy);
    const updated = await pages.updatePage(privacy.slug, { inFooter: false });
    expect(updated).toEqual({ ...created, inFooter: false, updatedAt: updated.updatedAt });
    expect(Date.parse(updated.updatedAt)).toBeGreaterThan(Date.parse(created.updatedAt));
  });

  it("deletes a page", async () => {
    await pages.createPage(privacy);
    await pages.deletePage(privacy.slug);
    await expect(pages.getPage(privacy.slug)).rejects.toMatchObject({ code: "not_found" });
  });
});
