import { describe, expect, it } from "vitest";

import type { CaseStudy, Exploration, ExplorationCaseStudy, Project } from "@sebela/api-client";

import { caseStudyPaths, discoveredCaseStudies } from "./case-study-discovery";

const STAMP = "2026-01-01T00:00:00.000Z";

const PROJECT_CASE_STUDY: CaseStudy = {
  id: "4d5e6f7a-8b9c-4d0e-9f2a-3b4c5d6e7f80",
  project: "fictional-route-planner",
  role: "Lead engineer",
  blocks: [{ type: "markdown", props: { text: "A fictional story." } }],
  createdAt: STAMP,
  updatedAt: STAMP,
};

const EXPLORATION_CASE_STUDY: ExplorationCaseStudy = {
  id: "5e6f7a8b-9c0d-4e1f-8a3b-4c5d6e7f8091",
  exploration: "fictional-exploration",
  role: "Sole builder",
  blocks: [{ type: "markdown", props: { text: "A fictional exploration story." } }],
  createdAt: STAMP,
  updatedAt: STAMP,
};

function project(overrides: Partial<Project> = {}): Project {
  return {
    id: "2e4f6a8c-0b1d-4e3f-8a5c-7e9b1d3f5a70",
    slug: "fictional-route-planner",
    experience: "fictional-staff-engineer",
    name: "Route planner",
    summary: "Plans fictional delivery routes.",
    problem: "Drivers planned routes by hand.",
    workDone: "Built a planner.",
    result: "The team plans a day in minutes.",
    startedOn: "2022-05-02",
    endedOn: null,
    links: [],
    selectedForHomepage: false,
    homepagePosition: null,
    position: 0,
    coverId: null,
    coverDarkId: null,
    homepageCard: null,
    technologies: [],
    caseStudy: PROJECT_CASE_STUDY,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

function exploration(overrides: Partial<Exploration> = {}): Exploration {
  return {
    id: "0a5b7c9d-1e3f-4a6b-8c4d-5e7f9a1b3c65",
    slug: "fictional-exploration",
    name: "Fictional exploration",
    summary: "A made-up experiment.",
    status: "tested",
    concepts: [],
    startedOn: "2026-02-01",
    endedOn: null,
    selectedForHomepage: false,
    homepagePosition: null,
    coverId: null,
    coverDarkId: null,
    homepageCard: null,
    position: 0,
    technologies: [],
    caseStudy: EXPLORATION_CASE_STUDY,
    topics: [],
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

describe("discoveredCaseStudies", () => {
  it("lists the projects' case studies, then the explorations', each in the API's order", () => {
    const found = discoveredCaseStudies({
      projects: [
        project(),
        project({ slug: "no-story", name: "No story", caseStudy: null }),
        project({ slug: "second-planner", name: "Second planner" }),
      ],
      explorations: [
        exploration({ slug: "idea", name: "Idea", status: "designed", caseStudy: null }),
        exploration(),
      ],
    });

    expect(found).toEqual([
      {
        kind: "project",
        slug: "fictional-route-planner",
        name: "Route planner",
        summary: "Plans fictional delivery routes.",
        status: null,
      },
      {
        kind: "project",
        slug: "second-planner",
        name: "Second planner",
        summary: "Plans fictional delivery routes.",
        status: null,
      },
      {
        kind: "exploration",
        slug: "fictional-exploration",
        name: "Fictional exploration",
        summary: "A made-up experiment.",
        status: "tested",
      },
    ]);
  });

  it("is empty without case studies", () => {
    expect(
      discoveredCaseStudies({
        projects: [project({ caseStudy: null })],
        explorations: [exploration({ caseStudy: null })],
      }),
    ).toEqual([]);
  });
});

describe("caseStudyPaths", () => {
  it("is each case study's own page, its slug kept inside its segment", () => {
    expect(
      caseStudyPaths([
        { kind: "project", slug: "route-planner", name: "R", summary: "", status: null },
        { kind: "exploration", slug: "odd/slug", name: "O", summary: "", status: "built" },
      ]),
    ).toEqual(["/case-studies/projects/route-planner", "/case-studies/explorations/odd%2Fslug"]);
  });
});
