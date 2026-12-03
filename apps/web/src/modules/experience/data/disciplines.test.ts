import { describe, expect, it } from "vitest";

import type { Topic } from "@sebela/api-client";

import { toDisciplines } from "./disciplines";
import type { TechnologyGroup } from "./technologies";

const STAMP = "2026-01-01T00:00:00.000Z";

function topic(slug: string, group: Topic["group"]): Topic {
  return {
    id: "9f0a1b2c-3d4e-4f5a-8b6c-7d8e9f0a1b2c",
    slug,
    name: slug.toUpperCase(),
    position: 0,
    group,
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

function group(key: TechnologyGroup["key"], ...slugs: string[]): TechnologyGroup {
  return {
    key,
    anchor: `technology-group-${key}`,
    label: key,
    technologies: slugs.map((slug) => ({ slug, name: slug.toUpperCase(), logoKey: null })),
  };
}

describe("toDisciplines", () => {
  it("puts the engineering focus with the core and secondary technologies, and the AI focus with the AI technologies", () => {
    const core = group("core", "typescript");
    const ai = group("ai-engineering-focus", "evals");
    const secondary = group("secondary", "python");

    expect(
      toDisciplines({
        technologyGroups: [core, ai, secondary],
        engineeringFocus: [topic("api-design", "engineering_focus")],
        aiEngineeringFocus: [topic("agents", "ai_engineering_focus")],
      }),
    ).toEqual([
      {
        key: "software",
        heading: "Software engineering",
        focus: [{ slug: "api-design", name: "API-DESIGN" }],
        technologyGroups: [core, secondary],
      },
      {
        key: "ai",
        heading: "AI engineering",
        focus: [{ slug: "agents", name: "AGENTS" }],
        technologyGroups: [ai],
      },
    ]);
  });

  it("keeps the given order of topics", () => {
    const [software] = toDisciplines({
      technologyGroups: [],
      engineeringFocus: [
        topic("web-platforms", "engineering_focus"),
        topic("api-design", "engineering_focus"),
      ],
      aiEngineeringFocus: [],
    });

    expect(software?.focus.map((item) => item.slug)).toEqual(["web-platforms", "api-design"]);
  });

  it("leaves out a discipline with neither topics nor technologies", () => {
    expect(
      toDisciplines({
        technologyGroups: [group("ai-engineering-focus", "evals")],
        engineeringFocus: [],
        aiEngineeringFocus: [],
      }).map((discipline) => discipline.key),
    ).toEqual(["ai"]);
  });

  it("is empty without topics and technologies", () => {
    expect(
      toDisciplines({ technologyGroups: [], engineeringFocus: [], aiEngineeringFocus: [] }),
    ).toEqual([]);
  });
});
