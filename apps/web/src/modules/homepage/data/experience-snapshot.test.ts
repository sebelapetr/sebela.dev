import { describe, expect, it } from "vitest";

import type { Technology, Topic } from "@sebela/api-client";

import { toExperienceSnapshot, type ExperienceSnapshotSource } from "./experience-snapshot";

const STAMP = "2026-01-01T00:00:00.000Z";
const TODAY = new Date("2026-11-17T12:00:00Z");

function technology(overrides: Partial<Technology> = {}): Technology {
  return {
    id: "8e3f5a7b-9c1d-4e4f-8a2b-3c5d7e9f1a43",
    slug: "fictional-language",
    name: "Fictional Language",
    tier: "primary",
    group: "core",
    logoKey: null,
    position: 0,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

function topic(overrides: Partial<Topic> = {}): Topic {
  return {
    id: "9f0a1b2c-3d4e-4f5a-8b6c-7d8e9f0a1b2c",
    slug: "fictional-topic",
    name: "Fictional Topic",
    position: 0,
    group: "engineering_focus",
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

/** A source without anything, for the overrides of one case. */
function source(overrides: Partial<ExperienceSnapshotSource> = {}): ExperienceSnapshotSource {
  return {
    careerStartedOn: null,
    experienceSummary: null,
    technologies: [],
    engineeringFocus: [],
    aiEngineeringFocus: [],
    ...overrides,
  };
}

describe("toExperienceSnapshot", () => {
  it("counts the whole years of the career, not of one technology", () => {
    expect(toExperienceSnapshot(source({ careerStartedOn: "2018-03-01" }), TODAY).years).toBe(8);
  });

  it("states no years without a career start", () => {
    expect(toExperienceSnapshot(source(), TODAY).years).toBeNull();
  });

  it("carries the summary sentence as written", () => {
    const summary = "Fictional engineer who builds web platforms and the assistants inside them.";

    expect(toExperienceSnapshot(source({ experienceSummary: summary }), TODAY).summary).toBe(
      summary,
    );
  });

  it("has no summary without one or with only whitespace", () => {
    expect(toExperienceSnapshot(source(), TODAY).summary).toBeNull();
    expect(toExperienceSnapshot(source({ experienceSummary: "   " }), TODAY).summary).toBeNull();
  });

  it("splits the focus and the stack into software engineering and AI engineering, in the API's order", () => {
    const snapshot = toExperienceSnapshot(
      source({
        technologies: [
          technology({ slug: "typescript", name: "TypeScript" }),
          technology({ slug: "postgresql", name: "PostgreSQL" }),
          technology({ slug: "evals", name: "Evals", group: "ai_engineering_focus" }),
          technology({ slug: "rag-kit", name: "RAG Kit", group: "ai_engineering_focus" }),
        ],
        engineeringFocus: [
          topic({ slug: "api-design", name: "API Design" }),
          topic({ slug: "web-platforms", name: "Web Platforms", position: 1 }),
        ],
        aiEngineeringFocus: [
          topic({ slug: "retrieval", name: "Retrieval", group: "ai_engineering_focus" }),
          topic({ slug: "agents", name: "Agents", group: "ai_engineering_focus", position: 1 }),
        ],
      }),
      TODAY,
    );

    expect(snapshot.columns).toEqual([
      {
        key: "software",
        heading: "Software engineering",
        focus: ["API Design", "Web Platforms"],
        stack: ["TypeScript", "PostgreSQL"],
      },
      {
        key: "ai",
        heading: "AI engineering",
        focus: ["Retrieval", "Agents"],
        stack: ["Evals", "RAG Kit"],
      },
    ]);
  });

  it("leaves the secondary technologies out of the stack", () => {
    const snapshot = toExperienceSnapshot(
      source({
        technologies: [
          technology({ slug: "typescript", name: "TypeScript" }),
          technology({ slug: "python", name: "Python", tier: "secondary", group: null }),
        ],
      }),
      TODAY,
    );

    expect(snapshot.columns).toEqual([
      { key: "software", heading: "Software engineering", focus: [], stack: ["TypeScript"] },
    ]);
  });

  it("keeps a column with only a focus or only a stack, with the other row empty", () => {
    const snapshot = toExperienceSnapshot(
      source({
        technologies: [technology({ slug: "evals", name: "Evals", group: "ai_engineering_focus" })],
        engineeringFocus: [topic({ slug: "api-design", name: "API Design" })],
      }),
      TODAY,
    );

    expect(snapshot.columns).toEqual([
      { key: "software", heading: "Software engineering", focus: ["API Design"], stack: [] },
      { key: "ai", heading: "AI engineering", focus: [], stack: ["Evals"] },
    ]);
  });

  it("leaves out a column with neither focus nor stack", () => {
    const snapshot = toExperienceSnapshot(
      source({
        aiEngineeringFocus: [
          topic({ slug: "agents", name: "Agents", group: "ai_engineering_focus" }),
        ],
      }),
      TODAY,
    );

    expect(snapshot.columns.map((column) => column.key)).toEqual(["ai"]);
  });

  it("is empty but present without any content", () => {
    expect(toExperienceSnapshot(source(), TODAY)).toEqual({
      years: null,
      summary: null,
      columns: [],
    });
  });
});
