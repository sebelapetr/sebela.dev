import { describe, expect, it } from "vitest";

import type { Exploration, Project } from "@sebela/api-client";

import { toSelectedWork } from "./selected-work";

const STAMP = "2026-01-01T00:00:00.000Z";

/** A fictional project as the public route returns it. */
function project(overrides: Partial<Project> = {}): Project {
  return {
    id: "2e4f6a8c-0b1d-4e3f-8a5c-7e9b1d3f5a70",
    slug: "fictional-route-planner",
    experience: "fictional-staff-engineer",
    name: "Route planner",
    summary: "Plans **fictional** delivery routes.",
    problem: "Drivers planned routes **by hand**.",
    workDone: "Built a planner over PostgreSQL.",
    result: "The team plans a day in minutes.",
    startedOn: "2022-05-02",
    endedOn: null,
    links: [],
    selectedForHomepage: true,
    homepagePosition: null,
    position: 0,
    coverId: null,
    coverDarkId: null,
    homepageCard: null,
    technologies: [
      {
        id: "4c5d6e7f-8a9b-4c0d-9e1f-2a3b4c5d6e70",
        slug: "postgresql",
        name: "PostgreSQL",
        tier: "primary",
        group: "core",
        logoKey: null,
        position: 1,
        createdAt: STAMP,
        updatedAt: STAMP,
      },
    ],
    caseStudy: null,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

/** A fictional exploration as the public route returns it. */
function exploration(overrides: Partial<Exploration> = {}): Exploration {
  return {
    id: "6a7b8c9d-0e1f-4a2b-8c3d-4e5f6a7b8c90",
    slug: "fictional-tide-model",
    name: "Tide model",
    summary: "Predicts **fictional** tides.",
    status: "built",
    concepts: ["Retrieval"],
    startedOn: "2025-03-01",
    endedOn: null,
    position: 0,
    selectedForHomepage: true,
    homepagePosition: null,
    coverId: null,
    coverDarkId: null,
    homepageCard: null,
    technologies: [],
    topics: [
      {
        id: "1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d50",
        slug: "rag",
        name: "RAG",
        position: 0,
        group: null,
        createdAt: STAMP,
        updatedAt: STAMP,
      },
    ],
    caseStudy: null,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

const explorationCaseStudy = {
  id: "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c60",
  exploration: "fictional-tide-model",
  role: "Sole builder",
  blocks: [{ type: "markdown" as const, props: { text: "A **fictional** experiment." } }],
  createdAt: STAMP,
  updatedAt: STAMP,
};

const caseStudy = {
  id: "8f9e0d1c-2b3a-4c5d-8e6f-7a8b9c0d1e20",
  project: "fictional-route-planner",
  role: "Lead engineer",
  blocks: [{ type: "markdown" as const, props: { text: "A **fictional** account." } }],
  createdAt: STAMP,
  updatedAt: STAMP,
};

describe("toSelectedWork", () => {
  it("maps a selected project with a case study to a teaser that links to the case study", () => {
    expect(toSelectedWork([project({ caseStudy, endedOn: "2023-01-31" })], [])).toEqual([
      {
        kind: "project",
        slug: "fictional-route-planner",
        number: "01",
        name: "Route planner",
        period: "May 2nd, 2022 – January 31st, 2023",
        technologies: [{ slug: "postgresql", name: "PostgreSQL" }],
        problem: "Drivers planned routes **by hand**.",
        role: "Lead engineer",
        result: "The team plans a day in minutes.",
        href: "/case-studies/projects/fictional-route-planner",
        linkLabel: "Read the case study",
      },
    ]);
  });

  it("links a project without a case study to the project, with no role", () => {
    const [item] = toSelectedWork([project({ caseStudy: null })], []);

    expect(item).toMatchObject({
      role: null,
      href: "/experience#project-fictional-route-planner",
      linkLabel: "View the project",
    });
  });

  it("reads an ongoing project's period as present", () => {
    expect(toSelectedWork([project({ endedOn: null })], [])[0]?.period).toBe(
      "May 2nd, 2022 – present",
    );
  });

  it("keeps only the selected projects, in the API's order, numbered from 01", () => {
    const items = toSelectedWork(
      [
        project({ slug: "first" }),
        project({ slug: "not-selected", selectedForHomepage: false }),
        project({ slug: "second" }),
      ],
      [],
    );

    expect(items.map((item) => [item.number, item.slug])).toEqual([
      ["01", "first"],
      ["02", "second"],
    ]);
  });

  it("is empty when no project is selected", () => {
    expect(toSelectedWork([project({ selectedForHomepage: false })], [])).toEqual([]);
    expect(toSelectedWork([], [])).toEqual([]);
  });

  it("maps a selected exploration with a case study to a row with its status and topics", () => {
    expect(
      toSelectedWork([], [exploration({ caseStudy: explorationCaseStudy, endedOn: "2025-06-30" })]),
    ).toEqual([
      {
        kind: "exploration",
        slug: "fictional-tide-model",
        number: "01",
        name: "Tide model",
        period: "March 1st, 2025 – June 30th, 2025",
        status: "built",
        statusLabel: "Built",
        statusMeaning: expect.any(String) as string,
        summary: "Predicts **fictional** tides.",
        topics: [{ slug: "rag", name: "RAG" }],
        href: "/case-studies/explorations/fictional-tide-model",
        linkLabel: "Read the case study",
      },
    ]);
  });

  it("links an exploration without a case study to its place in Independent R&D", () => {
    const [item] = toSelectedWork([], [exploration({ caseStudy: null })]);

    expect(item).toMatchObject({
      href: "/experience#exploration-fictional-tide-model",
      linkLabel: "View the exploration",
    });
  });

  it("keeps a tested exploration's status visible", () => {
    const [item] = toSelectedWork([], [exploration({ status: "tested" })]);

    expect(item).toMatchObject({ kind: "exploration", status: "tested", statusLabel: "Tested" });
  });

  it("never shows a designed exploration, even when it reads as selected", () => {
    expect(toSelectedWork([], [exploration({ status: "designed" })])).toEqual([]);
  });

  it("leaves out explorations that are not selected", () => {
    expect(toSelectedWork([], [exploration({ selectedForHomepage: false })])).toEqual([]);
  });

  it("orders projects and explorations by their shared position, lowest first, numbered from 01", () => {
    const items = toSelectedWork(
      [project({ slug: "harbor-tide", homepagePosition: 2 })],
      [
        exploration({ slug: "page-turner", homepagePosition: 1 }),
        exploration({ slug: "quiet-studio", homepagePosition: 0 }),
      ],
    );

    expect(items.map((item) => [item.number, item.kind, item.slug])).toEqual([
      ["01", "exploration", "quiet-studio"],
      ["02", "exploration", "page-turner"],
      ["03", "project", "harbor-tide"],
    ]);
  });

  it("puts records without a position last: projects before explorations, each in the API's order", () => {
    const items = toSelectedWork(
      [
        project({ slug: "project-b" }),
        project({ slug: "project-a", homepagePosition: 5 }),
        project({ slug: "project-c" }),
      ],
      [
        exploration({ slug: "exploration-b" }),
        exploration({ slug: "exploration-a", homepagePosition: 5 }),
      ],
    );

    expect(items.map((item) => item.slug)).toEqual([
      "project-a",
      "exploration-a",
      "project-b",
      "project-c",
      "exploration-b",
    ]);
  });
});
