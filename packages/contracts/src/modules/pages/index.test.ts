import { describe, expect, it } from "vitest";

import {
  PageCreateSchema,
  PageListSchema,
  PageSchema,
  PageUpdateSchema,
  pageBodyMaxLength,
  pageTitleMaxLength,
  reservedPageSlugs,
} from "./index.js";

/** A fictional content page with every writable field. */
const page = {
  slug: "colophon",
  title: "Colophon",
  body: "## Who processes your data\n\nThe fictional controller, reachable at hello@example.com.",
  inFooter: true,
};

const stored = {
  id: "8a7b6c5d-4e3f-4a1b-9c2d-1e0f9a8b7c6d",
  createdAt: "2026-01-01T10:00:00.000Z",
  updatedAt: "2026-01-02T10:00:00.000Z",
};

describe("PageSchema", () => {
  it("describes a page with every field", () => {
    const read = { ...stored, ...page };
    expect(PageSchema.parse(read)).toEqual(read);
    expect(PageListSchema.parse([read])).toEqual([read]);
  });
});

describe("PageCreateSchema", () => {
  it("accepts a page with every field", () => {
    expect(PageCreateSchema.parse(page)).toEqual(page);
  });

  it("leaves a page out of the footer unless asked", () => {
    const rest = { slug: page.slug, title: page.title, body: page.body };
    expect(PageCreateSchema.parse(rest)).toEqual({ ...rest, inFooter: false });
  });

  it.each([
    ["slug", "Privacy Policy"],
    ["slug", "privacy--policy"],
    ["slug", ""],
    ["title", "  "],
    ["title", "x".repeat(pageTitleMaxLength + 1)],
    ["body", ""],
    ["body", "x".repeat(pageBodyMaxLength + 1)],
    ["inFooter", "true"],
    ["inFooter", 1],
    ["inFooter", null],
  ])("refuses an invalid %s", (field, value) => {
    const result = PageCreateSchema.safeParse({ ...page, [field]: value });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual([field]);
  });

  it("accepts a title and a body at their bounds", () => {
    const longest = {
      ...page,
      title: "x".repeat(pageTitleMaxLength),
      body: "x".repeat(pageBodyMaxLength),
    };
    expect(PageCreateSchema.parse(longest)).toEqual(longest);
  });

  it.each(reservedPageSlugs.filter((slug) => !slug.startsWith("_")))(
    "refuses the reserved website segment %s as a field error on the slug",
    (slug) => {
      const result = PageCreateSchema.safeParse({ ...page, slug });
      expect(result.success).toBe(false);
      expect(result.error?.issues.map((issue) => issue.path)).toEqual([["slug"]]);
    },
  );

  it("reserves every top-level website segment in use or planned", () => {
    for (const segment of [
      "ai-roadmap",
      "ask",
      "case-studies",
      "cv",
      "privacy",
      "experience",
      "services",
      "health",
      "internal",
      "media",
      "og",
      "mcp",
      "api",
    ]) {
      expect(reservedPageSlugs).toContain(segment);
    }
  });

  it("refuses unknown fields", () => {
    expect(PageCreateSchema.safeParse({ ...page, position: 1 }).success).toBe(false);
  });
});

describe("PageUpdateSchema", () => {
  it("accepts any one field, the footer flag among them", () => {
    expect(PageUpdateSchema.parse({ inFooter: false })).toEqual({ inFooter: false });
    expect(PageUpdateSchema.parse({ title: "About this site" })).toEqual({
      title: "About this site",
    });
    expect(PageUpdateSchema.parse({ body: "Changed." })).toEqual({ body: "Changed." });
  });

  it("does not fill the footer flag when it is not sent", () => {
    expect(PageUpdateSchema.parse({ title: "Colophon" })).not.toHaveProperty("inFooter");
  });

  it("refuses an empty change, a slug change and a non-boolean footer flag", () => {
    expect(PageUpdateSchema.safeParse({}).success).toBe(false);
    expect(PageUpdateSchema.safeParse({ slug: "imprint" }).success).toBe(false);
    expect(PageUpdateSchema.safeParse({ inFooter: "false" }).error?.issues[0]?.path).toEqual([
      "inFooter",
    ]);
    expect(PageUpdateSchema.safeParse({ title: "" }).error?.issues[0]?.path).toEqual(["title"]);
  });
});
