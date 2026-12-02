import { describe, expect, it } from "vitest";

import {
  ExplorationCreateSchema,
  ExplorationSchema,
  ExplorationUpdateSchema,
  ProjectCreateSchema,
  ProjectSchema,
  ProjectUpdateSchema,
} from "./index.js";

const card = {
  category: "Applied AI · Open Source",
  teaser: "A fictional planner that routes delivery vans in minutes.",
  tags: ["Routing", "MCP", "Hybrid Search"],
  facts: [
    { label: "Framework", value: "LangGraph" },
    { label: "Markets", value: "CZ / SK" },
  ],
  link: { label: "Visit example.com", url: "https://example.com/routing" },
};

const project = {
  slug: "routing-engine",
  experience: "northwind-lead",
  name: "Routing engine",
  summary: "A fictional route planner.",
  problem: "Routes were planned by hand.",
  workDone: "Built the planner.",
  result: "Routes take minutes.",
  startedOn: "2022-01-01",
  position: 0,
};

const exploration = {
  slug: "agent-lab",
  name: "Agent lab",
  summary: "A fictional playground for agents.",
  status: "built",
  startedOn: "2025-02-01",
  position: 0,
};

const stored = {
  id: "3c9e1f7a-5b2d-4e8a-9f1c-7d6b5a4e3c2b",
  createdAt: "2026-01-01T10:00:00.000Z",
  updatedAt: "2026-01-02T10:00:00.000Z",
  technologies: [],
  caseStudy: null,
};

const coverId = "0b8f5c2e-1d4a-4f6b-9c3e-2a7d8e9f0a1b";
const coverDarkId = "1c9a6d3f-2e5b-4a7c-8d4f-3b8e9f0a1b2c";

/** The paths of the issues a parse reports, each joined with dots. */
function refusedPaths(result: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) {
  expect(result.success).toBe(false);
  return (result.error?.issues ?? []).map(({ path }) => path.map(String).join("."));
}

describe("the homepage card of a project", () => {
  it("is null when it is omitted", () => {
    expect(ProjectCreateSchema.parse(project)).toMatchObject({ homepageCard: null });
  });

  it("accepts a card with every field, including a badge", () => {
    const withBadge = { ...card, badge: "In production" };
    expect(ProjectCreateSchema.parse({ ...project, homepageCard: withBadge })).toMatchObject({
      homepageCard: withBadge,
    });
  });

  it("fills unset facts, badge and link of a card", () => {
    const minimal = { category: "Software", teaser: "Short.", tags: ["Routing"] };
    expect(ProjectCreateSchema.parse({ ...project, homepageCard: minimal })).toMatchObject({
      homepageCard: { ...minimal, facts: [], badge: null, link: null },
    });
  });

  it("replaces and clears the card on an update", () => {
    expect(ProjectUpdateSchema.parse({ homepageCard: card })).toEqual({
      homepageCard: { ...card, badge: null },
    });
    expect(ProjectUpdateSchema.parse({ homepageCard: null })).toEqual({ homepageCard: null });
  });

  it("trims the texts of a card", () => {
    const padded = {
      category: "  Software  ",
      teaser: " Short. ",
      tags: [" Routing "],
      facts: [{ label: " Live since ", value: " 2024 " }],
      badge: " In production ",
      link: { label: " Visit ", url: "https://example.com" },
    };
    expect(ProjectUpdateSchema.parse({ homepageCard: padded })).toEqual({
      homepageCard: {
        category: "Software",
        teaser: "Short.",
        tags: ["Routing"],
        facts: [{ label: "Live since", value: "2024" }],
        badge: "In production",
        link: { label: "Visit", url: "https://example.com" },
      },
    });
  });

  it("is part of a stored project", () => {
    const read = {
      ...stored,
      ...project,
      endedOn: null,
      links: [],
      selectedForHomepage: true,
      homepagePosition: null,
      coverId,
      coverDarkId,
      homepageCard: { ...card, badge: "In production" },
    };
    expect(ProjectSchema.parse(read)).toEqual(read);
  });

  it.each([
    ["a category over 60 characters", { category: "x".repeat(61) }, "homepageCard.category"],
    ["an empty category", { category: " " }, "homepageCard.category"],
    ["a teaser over 240 characters", { teaser: "x".repeat(241) }, "homepageCard.teaser"],
    ["no tags", { tags: [] }, "homepageCard.tags"],
    ["six tags", { tags: ["a", "b", "c", "d", "e", "f"] }, "homepageCard.tags"],
    ["a tag over 30 characters", { tags: ["x".repeat(31)] }, "homepageCard.tags.0"],
    [
      "four facts",
      { facts: [1, 2, 3, 4].map((n) => ({ label: `L${String(n)}`, value: "V" })) },
      "homepageCard.facts",
    ],
    [
      "a fact label over 30 characters",
      { facts: [{ label: "x".repeat(31), value: "V" }] },
      "homepageCard.facts.0.label",
    ],
    [
      "a fact value over 40 characters",
      { facts: [{ label: "L", value: "x".repeat(41) }] },
      "homepageCard.facts.0.value",
    ],
    ["a badge over 30 characters", { badge: "x".repeat(31) }, "homepageCard.badge"],
    [
      "a link label over 40 characters",
      { link: { label: "x".repeat(41), url: "https://example.com" } },
      "homepageCard.link.label",
    ],
    [
      "a plain http link",
      { link: { label: "Visit", url: "http://example.com" } },
      "homepageCard.link.url",
    ],
    [
      "a link without a domain",
      { link: { label: "Visit", url: "https://localhost" } },
      "homepageCard.link.url",
    ],
    [
      "a script link",
      { link: { label: "Visit", url: "javascript:alert(1)" } },
      "homepageCard.link.url",
    ],
  ])("refuses %s and names the field", (_, change, path) => {
    const result = ProjectUpdateSchema.safeParse({ homepageCard: { ...card, ...change } });
    expect(refusedPaths(result)).toContain(path);
  });

  it.each([
    ["a card without a category", "category"],
    ["a card without a teaser", "teaser"],
    ["a card without tags", "tags"],
  ])("refuses %s", (_, field) => {
    const incomplete = Object.fromEntries(Object.entries(card).filter(([key]) => key !== field));
    expect(ProjectUpdateSchema.safeParse({ homepageCard: incomplete }).success).toBe(false);
  });

  it("refuses an unknown card field", () => {
    expect(
      ProjectUpdateSchema.safeParse({ homepageCard: { ...card, status: "Live" } }).success,
    ).toBe(false);
  });
});

describe("the homepage card of an exploration", () => {
  it("is null when it is omitted", () => {
    expect(ExplorationCreateSchema.parse(exploration)).toMatchObject({ homepageCard: null });
  });

  it("accepts a card with every field an exploration allows", () => {
    expect(ExplorationCreateSchema.parse({ ...exploration, homepageCard: card })).toMatchObject({
      homepageCard: card,
    });
  });

  it("fills unset facts and link of a card, without a badge", () => {
    const minimal = { category: "Research", teaser: "Short.", tags: ["Agents"] };
    expect(ExplorationUpdateSchema.parse({ homepageCard: minimal })).toEqual({
      homepageCard: { ...minimal, facts: [], link: null },
    });
  });

  it("refuses a badge, so a card never claims more than the stored status", () => {
    const result = ExplorationUpdateSchema.safeParse({
      homepageCard: { ...card, badge: "Live" },
    });
    expect(refusedPaths(result)).toContain("homepageCard");
    expect(JSON.stringify(result.error?.issues)).toMatch(/badge/);
    expect(
      ExplorationCreateSchema.safeParse({
        ...exploration,
        homepageCard: { ...card, badge: null },
      }).success,
    ).toBe(false);
  });

  it.each([
    ["a teaser over 240 characters", { teaser: "x".repeat(241) }, "homepageCard.teaser"],
    ["six tags", { tags: ["a", "b", "c", "d", "e", "f"] }, "homepageCard.tags"],
    [
      "a plain http link",
      { link: { label: "Visit", url: "http://example.com" } },
      "homepageCard.link.url",
    ],
  ])("refuses %s and names the field", (_, change, path) => {
    const result = ExplorationUpdateSchema.safeParse({ homepageCard: { ...card, ...change } });
    expect(refusedPaths(result)).toContain(path);
  });

  it("clears the card on an update", () => {
    expect(ExplorationUpdateSchema.parse({ homepageCard: null })).toEqual({ homepageCard: null });
  });

  it("is part of a stored exploration", () => {
    const read = {
      ...stored,
      ...exploration,
      concepts: [],
      endedOn: null,
      selectedForHomepage: true,
      homepagePosition: null,
      topics: [],
      coverId,
      coverDarkId,
      homepageCard: card,
    };
    expect(ExplorationSchema.parse(read)).toEqual(read);
  });
});

describe("the covers of a project and an exploration", () => {
  it("are null when they are omitted", () => {
    expect(ProjectCreateSchema.parse(project)).toMatchObject({ coverId: null, coverDarkId: null });
    expect(ExplorationCreateSchema.parse(exploration)).toMatchObject({
      coverId: null,
      coverDarkId: null,
    });
  });

  it("attach and clear a cover and its dark-theme variant by media identifier", () => {
    for (const schema of [ProjectUpdateSchema, ExplorationUpdateSchema]) {
      expect(schema.parse({ coverId, coverDarkId })).toEqual({ coverId, coverDarkId });
      expect(schema.parse({ coverDarkId: null })).toEqual({ coverDarkId: null });
    }
  });

  it.each([
    ["a cover that is a path", { coverId: "../cover.png" }],
    ["a dark cover that is a path", { coverDarkId: "../cover-dark.png" }],
    ["an embedded dark cover", { coverDark: null }],
  ])("refuse %s", (_, input) => {
    expect(ProjectUpdateSchema.safeParse(input).success).toBe(false);
    expect(ExplorationUpdateSchema.safeParse(input).success).toBe(false);
  });
});
