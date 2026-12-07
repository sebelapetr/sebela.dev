import { readdirSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { PageCreateSchema, reservedPageSlugs } from "@sebela/contracts";

/**
 * The website's top-level route segments: the folders of `src/app` that become an address. Route
 * groups `(name)`, private folders `_name`, parallel routes `@name` and dynamic segments `[name]`
 * do not name a fixed address.
 */
const segments = readdirSync(new URL("app", import.meta.url), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .filter((name) => !/^[(_@[]/.test(name));

/** Reserved slugs that name no folder yet: a planned segment and the framework's own. */
const planned = ["mcp", "_next"];

describe("the slugs a content page may not take", () => {
  it("refuses every top-level route segment of the website as a page's slug", () => {
    for (const segment of segments) {
      expect(PageCreateSchema.shape.slug.safeParse(segment).success, segment).toBe(false);
    }
  });

  it("lists every top-level route segment a slug could name, and only planned others", () => {
    const sluglike = segments.filter((segment) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(segment));
    expect(sluglike.length).toBeGreaterThan(0);
    expect([...reservedPageSlugs].sort()).toEqual([...sluglike, ...planned].sort());
  });
});
