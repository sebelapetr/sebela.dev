import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  PageListSchema,
  PageSchema,
  pageBodyMaxLength,
  pageTitleMaxLength,
  reservedPageSlugs,
} from "@sebela/contracts";

import {
  bearer,
  connection,
  json,
  openTestBackend,
  testConfig,
  type TestBackend,
} from "./test-support.js";

const PAGES = "/v1/pages";

/**
 * The documented request-body limit (`.env.example`), so the longest allowed body is proven to fit
 * what a deployment accepts; the shared test limit is smaller.
 */
const documented = parseEnv(
  readFileSync(new URL("../../../.env.example", import.meta.url), "utf8"),
);
const config = testConfig({ bodyLimitBytes: Number(documented["API_BODY_LIMIT_BYTES"]) });

/** A fictional colophon page with every field. */
const colophon = {
  slug: "colophon",
  title: "Colophon",
  body: "## Who processes your data\n\nThe fictional controller, reachable at hello@example.com.",
  inFooter: true,
};

interface FieldError {
  path: string;
  message: string;
}

describe("the content pages API", () => {
  let backend: TestBackend;
  let auth: Record<string, string>;

  beforeAll(async () => {
    backend = await openTestBackend();
    auth = bearer((await backend.services.apiKeys.createKey("page routes")).key);
  });

  afterAll(async () => {
    await backend.close();
  });

  beforeEach(async () => {
    const { pages } = backend.services;
    for (const { slug } of await pages.listPages()) await pages.deletePage(slug);
  });

  const request = (path: string, method = "GET", init: RequestInit = {}) =>
    backend.api({ config }).app.request(path, { method, ...init }, connection());
  const post = (body: object, headers = auth) => request(PAGES, "POST", json(body, headers));
  const patch = (slug: string, body: object, headers = auth) =>
    request(`${PAGES}/${slug}`, "PATCH", json(body, headers));
  const remove = (slug: string, headers = auth) =>
    request(`${PAGES}/${slug}`, "DELETE", { headers });
  const read = async (path: string): Promise<unknown> => {
    const response = await request(path);
    expect(response.status, path).toBe(200);
    return response.json();
  };
  const expectRefusal = async (response: Response, status: number, code: string, path?: string) => {
    expect(response.status).toBe(status);
    const { error } = (await response.json()) as {
      error: { code: string; fields?: FieldError[] };
    };
    expect(error.code).toBe(code);
    // A malformed slug may break more than one rule; every error names the field.
    if (path !== undefined) {
      expect(new Set(error.fields?.map((field) => field.path))).toEqual(new Set([path]));
    }
  };

  it("reads no pages as an empty list and a missing page as not found", async () => {
    expect(await read(PAGES)).toEqual([]);
    await expectRefusal(await request(`${PAGES}/no-such-page`), 404, "not_found");
  });

  it("creates a page and reads it publicly, every page by title, then slug", async () => {
    const created = await post(colophon);
    expect(created.status).toBe(201);
    expect(created.headers.get("location")).toBe(`${PAGES}/${colophon.slug}`);
    const body = PageSchema.parse(await created.json());
    expect(body).toMatchObject(colophon);
    expect(body.updatedAt).toBe(body.createdAt);
    await post({ slug: "imprint-b", title: "imprint", body: "Fictional." });
    await post({ slug: "imprint-a", title: "Imprint", body: "Fictional." });
    await post({ slug: "about", title: "Zebra", body: "Fictional." });

    const listed = PageListSchema.parse(await read(PAGES));
    expect(listed.map((page) => page.slug)).toEqual([
      "colophon",
      "imprint-a",
      "imprint-b",
      "about",
    ]);
    expect(listed[0]).toEqual(body);
    expect(PageSchema.parse(await read(`${PAGES}/${colophon.slug}`))).toEqual(body);
  });

  it("takes no filter, paging or sorting parameters on the list", async () => {
    await post(colophon);
    await post({ slug: "terms", title: "Terms", body: "Fictional.", inFooter: false });
    const all = await read(PAGES);
    expect(await read(`${PAGES}?inFooter=true&limit=1&sort=-title`)).toEqual(all);
  });

  it("leaves a page out of the footer unless asked and refuses a non-boolean flag", async () => {
    const created = await post({ slug: "colophon", title: "Colophon", body: "Fictional." });
    expect(created.status).toBe(201);
    expect(PageSchema.parse(await created.json()).inFooter).toBe(false);
    for (const inFooter of ["true", 1, null]) {
      await expectRefusal(
        await post({ ...colophon, inFooter }),
        400,
        "validation_failed",
        "inFooter",
      );
      await expectRefusal(
        await patch("colophon", { inFooter }),
        400,
        "validation_failed",
        "inFooter",
      );
    }
  });

  it("refuses a taken slug as a conflict and keeps the first page", async () => {
    await post(colophon);
    await expectRefusal(await post({ ...colophon, title: "Another" }), 409, "conflict");
    expect(await read(`${PAGES}/${colophon.slug}`)).toMatchObject({ title: colophon.title });
  });

  it("refuses every reserved website segment as a field error on the slug", async () => {
    for (const slug of reservedPageSlugs) {
      await expectRefusal(await post({ ...colophon, slug }), 400, "validation_failed", "slug");
    }
    expect(await read(PAGES)).toEqual([]);
  });

  it("refuses the website's own privacy route with a clear error on the slug", async () => {
    const response = await post({ ...colophon, slug: "privacy" });
    expect(response.status).toBe(400);
    const { error } = (await response.json()) as { error: { fields?: FieldError[] } };
    expect(error.fields).toEqual([
      { path: "slug", message: "This slug is reserved for a website route." },
    ]);
  });

  it("refuses malformed slugs, bounds on title and body, and unknown fields", async () => {
    for (const [field, value] of [
      ["slug", "Privacy Policy"],
      ["slug", "privacy--policy"],
      ["slug", ""],
      ["title", " "],
      ["title", "x".repeat(pageTitleMaxLength + 1)],
      ["body", ""],
      ["body", "x".repeat(pageBodyMaxLength + 1)],
    ] as const) {
      await expectRefusal(
        await post({ ...colophon, [field]: value }),
        400,
        "validation_failed",
        field,
      );
    }
    await expectRefusal(await post({ ...colophon, position: 1 }), 400, "validation_failed");
    const longest = {
      ...colophon,
      title: "x".repeat(pageTitleMaxLength),
      body: "x".repeat(pageBodyMaxLength),
    };
    expect((await post(longest)).status).toBe(201);
    await expectRefusal(await request(`${PAGES}/Not%20A%20Slug`), 400, "validation_failed");
  });

  it("changes only the sent fields, moves updatedAt and never the slug", async () => {
    const created = PageSchema.parse(await (await post(colophon)).json());

    const response = await patch(colophon.slug, { inFooter: false });
    expect(response.status).toBe(200);
    const updated = PageSchema.parse(await response.json());
    expect(updated).toMatchObject({
      ...colophon,
      inFooter: false,
      id: created.id,
      createdAt: created.createdAt,
    });
    expect(Date.parse(updated.updatedAt)).toBeGreaterThan(Date.parse(created.updatedAt));

    const retitled = PageSchema.parse(
      await (await patch(colophon.slug, { title: "About this site" })).json(),
    );
    expect(retitled).toMatchObject({
      title: "About this site",
      body: colophon.body,
      inFooter: false,
    });
    expect(Date.parse(retitled.updatedAt)).toBeGreaterThan(Date.parse(updated.updatedAt));

    await expectRefusal(await patch(colophon.slug, { slug: "renamed" }), 400, "validation_failed");
    await expectRefusal(await patch(colophon.slug, {}), 400, "validation_failed");
    await expectRefusal(
      await patch(colophon.slug, { title: "" }),
      400,
      "validation_failed",
      "title",
    );
    await expectRefusal(await request(`${PAGES}/renamed`), 404, "not_found");
    expect(await read(`${PAGES}/${colophon.slug}`)).toEqual(retitled);
  });

  it("deletes a page and refuses to change or delete a missing one", async () => {
    await post(colophon);
    expect((await remove(colophon.slug)).status).toBe(204);
    await expectRefusal(await request(`${PAGES}/${colophon.slug}`), 404, "not_found");
    await expectRefusal(await patch("missing", { title: "Missing" }), 404, "not_found");
    await expectRefusal(await remove("missing"), 404, "not_found");
  });

  it("refuses every write without a valid API key and changes nothing", async () => {
    const wrong = bearer("not-a-key");
    expect((await post(colophon, {})).status).toBe(401);
    expect((await post(colophon, wrong)).status).toBe(401);
    expect(await read(PAGES)).toEqual([]);

    expect((await post(colophon)).status).toBe(201);
    for (const headers of [{}, wrong]) {
      expect((await patch(colophon.slug, { title: "Changed" }, headers)).status).toBe(401);
      expect((await remove(colophon.slug, headers)).status).toBe(401);
    }
    expect(await read(`${PAGES}/${colophon.slug}`)).toMatchObject(colophon);
  });
});
