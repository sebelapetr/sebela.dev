import { describe, expect, it } from "vitest";

import {
  ExperienceCreateSchema,
  OrganizationCreateSchema,
  OrganizationListSchema,
  OrganizationParamsSchema,
  OrganizationSchema,
  OrganizationUpdateSchema,
} from "./index.js";

const stored = {
  id: "0b8f5c2e-1d4a-4f6b-9c3e-2a7d8e9f0a1b",
  createdAt: "2026-01-01T10:00:00.000Z",
  updatedAt: "2026-01-02T10:00:00.000Z",
};

const northwind = {
  slug: "northwind",
  name: "Northwind Example",
  website: "https://northwind.example.com/",
  description: "A **fictional** logistics company.",
};

describe("OrganizationCreateSchema", () => {
  it("accepts an organization with a website and a description", () => {
    expect(OrganizationCreateSchema.parse(northwind)).toEqual({
      ...northwind,
      logoId: null,
      logoDarkId: null,
    });
  });

  it("fills an unset website and description with null", () => {
    expect(OrganizationCreateSchema.parse({ slug: "acme", name: "Acme" })).toEqual({
      slug: "acme",
      name: "Acme",
      website: null,
      description: null,
      logoId: null,
      logoDarkId: null,
    });
  });

  it("refuses a slug shaped like an identifier, so a slug never shadows another record", () => {
    for (const slug of [stored.id, "00000000-0000-4000-8000-000000000000"]) {
      const result = OrganizationCreateSchema.safeParse({ ...northwind, slug });
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.path).toEqual(["slug"]);
    }
  });

  it("accepts a logo by media identifier", () => {
    expect(OrganizationCreateSchema.parse({ ...northwind, logoId: stored.id })).toEqual({
      ...northwind,
      logoId: stored.id,
      logoDarkId: null,
    });
  });

  it("accepts a dark-theme logo variant by media identifier beside the logo", () => {
    const dark = "4c1d7e2a-9b3f-4a6e-8d2c-5f0e1a2b3c4d";
    expect(
      OrganizationCreateSchema.parse({ ...northwind, logoId: stored.id, logoDarkId: dark }),
    ).toEqual({ ...northwind, logoId: stored.id, logoDarkId: dark });
  });

  it("trims the name and the description", () => {
    expect(
      OrganizationCreateSchema.parse({ ...northwind, name: "  Northwind ", description: " x " }),
    ).toMatchObject({ name: "Northwind", description: "x" });
  });

  it.each([
    ["a missing slug", { name: "Acme" }],
    ["an invalid slug", { ...northwind, slug: "North Wind" }],
    ["a missing name", { slug: "acme" }],
    ["an empty name", { ...northwind, name: "   " }],
    ["a name that is too long", { ...northwind, name: "x".repeat(201) }],
    ["a description that is too long", { ...northwind, description: "x".repeat(5001) }],
    ["an empty description", { ...northwind, description: " " }],
    ["a website that is not a URL", { ...northwind, website: "northwind" }],
    ["a website that is not http(s)", { ...northwind, website: "ftp://northwind.example.com" }],
    ["a website with a script scheme", { ...northwind, website: "javascript:alert(1)" }],
    ["a website without a domain host", { ...northwind, website: "https://northwind/" }],
    [
      "a website that is too long",
      { ...northwind, website: `https://northwind.example.com/${"x".repeat(2048)}` },
    ],
    ["a logo file name in place of the media identifier", { ...northwind, logoId: "logo.png" }],
    ["an embedded logo", { ...northwind, logo: "northwind.png" }],
    [
      "a dark logo file name in place of the media identifier",
      { ...northwind, logoDarkId: "x.png" },
    ],
    ["an unexpected field", { ...northwind, position: 1 }],
  ])("rejects %s", (_, input) => {
    expect(OrganizationCreateSchema.safeParse(input).success).toBe(false);
  });

  it("names the offending field", () => {
    const result = OrganizationCreateSchema.safeParse({ ...northwind, website: "northwind" });
    expect(result.error?.issues.map((issue) => issue.path)).toEqual([["website"]]);
  });
});

describe("OrganizationUpdateSchema", () => {
  it("accepts a partial change without filling other fields", () => {
    expect(OrganizationUpdateSchema.parse({ name: "Northwind" })).toEqual({ name: "Northwind" });
  });

  it("accepts clearing the website, the description and both logo variants", () => {
    expect(
      OrganizationUpdateSchema.parse({
        website: null,
        description: null,
        logoId: null,
        logoDarkId: null,
      }),
    ).toEqual({
      website: null,
      description: null,
      logoId: null,
      logoDarkId: null,
    });
  });

  it("accepts setting only the dark-theme logo variant", () => {
    expect(OrganizationUpdateSchema.parse({ logoDarkId: stored.id })).toEqual({
      logoDarkId: stored.id,
    });
  });

  it.each([
    ["an empty change", {}],
    ["a change of the slug", { slug: "renamed" }],
    ["clearing the name", { name: null }],
    ["an invalid website", { website: "mailto:office@northwind.example.com" }],
    ["a logo file name", { logoId: "northwind.png" }],
    ["a dark logo file name", { logoDarkId: "northwind-dark.png" }],
    ["an embedded logo", { logo: "northwind.png" }],
  ])("rejects %s", (_, input) => {
    expect(OrganizationUpdateSchema.safeParse(input).success).toBe(false);
  });
});

describe("OrganizationSchema and OrganizationListSchema", () => {
  it("describe stored organizations with identifiers and timestamps", () => {
    const organization = { ...stored, ...northwind, logoId: null, logoDarkId: stored.id };
    expect(OrganizationSchema.parse(organization)).toEqual(organization);
    expect(OrganizationListSchema.parse([organization])).toEqual([organization]);
    expect(OrganizationListSchema.parse([])).toEqual([]);
  });

  it("require the dark-theme logo variant, null when there is none", () => {
    const withoutDark = { ...stored, ...northwind, logoId: null };
    expect(OrganizationSchema.safeParse(withoutDark).success).toBe(false);
  });
});

describe("OrganizationParamsSchema", () => {
  it("addresses an organization by its slug or by its identifier in either case", () => {
    for (const slug of ["northwind", stored.id, stored.id.toUpperCase()]) {
      expect(OrganizationParamsSchema.parse({ slug })).toEqual({ slug });
    }
  });

  it("refuses a value that is neither a slug nor an identifier", () => {
    for (const slug of ["Not A Slug", "north.wind", "UPPER", ""]) {
      expect(OrganizationParamsSchema.safeParse({ slug }).success).toBe(false);
    }
  });
});

describe("an experience's organization", () => {
  const experience = {
    slug: "northwind-lead",
    title: "Lead Engineer",
    kind: "main_job",
    startedOn: "2021-03-01",
    summary: "Led a fictional platform.",
    inCv: true,
  };

  it("names the organization by its slug or by its identifier in either case", () => {
    for (const organization of ["northwind", stored.id, stored.id.toUpperCase()]) {
      expect(ExperienceCreateSchema.parse({ ...experience, organization })).toMatchObject({
        organization,
      });
    }
  });
});
