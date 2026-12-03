import { describe, expect, it } from "vitest";

import {
  CaseStudyCreateSchema,
  CaseStudySchema,
  CaseStudyUpdateSchema,
  ExplorationCaseStudySchema,
  ExplorationSchema,
  ProjectSchema,
} from "./index.js";

const stored = {
  id: "7a1d2c3b-4e5f-4a6b-8c7d-9e0f1a2b3c4d",
  createdAt: "2026-01-01T10:00:00.000Z",
  updatedAt: "2026-01-02T10:00:00.000Z",
};

const blocks = [
  {
    type: "markdown",
    props: { text: "## Context\n\nA **fictional** dispatcher planned routes by hand." },
  },
  {
    type: "figure",
    props: {
      imageId: "0f1e2d3c-4b5a-4c6d-8e7f-a0b1c2d3e4f5",
      imageDarkId: null,
      alt: "A fictional map with three planned delivery routes.",
      caption: "Routes the fictional planner proposed for one morning.",
    },
  },
  { type: "callout", props: { heading: "Lesson", tone: "result", text: "Plan first." } },
];

const narrative = { role: "Lead engineer of a fictional team of four.", blocks };

describe("CaseStudyCreateSchema", () => {
  it("accepts the role and the blocks in their order", () => {
    expect(CaseStudyCreateSchema.parse(narrative)).toEqual(narrative);
  });

  it("trims the role", () => {
    expect(CaseStudyCreateSchema.parse({ ...narrative, role: " Lead " })).toMatchObject({
      role: "Lead",
    });
  });

  it.each([
    ["a missing role", { blocks }],
    ["an empty role", { ...narrative, role: " " }],
    ["a role that is too long", { ...narrative, role: "r".repeat(501) }],
    ["missing blocks", { role: narrative.role }],
    ["no blocks", { ...narrative, blocks: [] }],
    ["an unknown block type", { ...narrative, blocks: [{ type: "video", props: {} }] }],
    ["a Markdown body instead of blocks", { role: narrative.role, body: "Text" }],
    ["figures beside the blocks", { ...narrative, figures: [] }],
    ["a project in the body", { ...narrative, project: "routing-engine" }],
    ["rendered HTML", { ...narrative, html: "<p>x</p>" }],
  ])("rejects %s", (_, input) => {
    expect(CaseStudyCreateSchema.safeParse(input).success).toBe(false);
  });

  it("names the offending block", () => {
    const result = CaseStudyCreateSchema.safeParse({
      ...narrative,
      blocks: [blocks[0], { type: "callout", props: { tone: "loud", text: "x" } }],
    });
    expect(result.error?.issues.map((issue) => issue.path.slice(0, 2))).toEqual([["blocks", 1]]);
  });
});

describe("CaseStudyUpdateSchema", () => {
  it("accepts a change of one field without filling the others", () => {
    expect(CaseStudyUpdateSchema.parse({ role: "Architect" })).toEqual({ role: "Architect" });
    expect(CaseStudyUpdateSchema.parse({ blocks: [blocks[2]] })).toEqual({ blocks: [blocks[2]] });
  });

  it.each([
    ["an empty change", {}],
    ["clearing the role", { role: null }],
    ["clearing the blocks", { blocks: null }],
    ["an empty block list", { blocks: [] }],
    ["a Markdown body", { body: "New" }],
    ["moving it to another project", { project: "fleet-dashboard" }],
  ])("rejects %s", (_, input) => {
    expect(CaseStudyUpdateSchema.safeParse(input).success).toBe(false);
  });
});

describe("CaseStudySchema", () => {
  const caseStudy = { ...stored, project: "routing-engine", ...narrative };

  it("returns the blocks in their order", () => {
    expect(CaseStudySchema.parse(caseStudy)).toMatchObject({ blocks });
    expect(CaseStudySchema.safeParse({ ...caseStudy, blocks: undefined }).success).toBe(false);
  });

  it("reads a stored case study without blocks, which only a migrated body can leave", () => {
    expect(CaseStudySchema.parse({ ...caseStudy, blocks: [] })).toMatchObject({ blocks: [] });
  });

  it("describes a stored case study with the slug of its project", () => {
    expect(CaseStudySchema.parse(caseStudy)).toEqual(caseStudy);
  });

  it("rejects a case study without its project", () => {
    expect(CaseStudySchema.safeParse({ ...caseStudy, project: undefined }).success).toBe(false);
  });

  it("is part of the project it explains, or null while there is none", () => {
    const project = {
      ...stored,
      slug: "routing-engine",
      experience: "northwind-lead",
      name: "Routing engine",
      summary: "A fictional route planner.",
      problem: "Routes were planned by hand.",
      workDone: "Built the planner.",
      result: "Routes in minutes.",
      startedOn: "2022-01-01",
      endedOn: null,
      links: [],
      selectedForHomepage: true,
      homepagePosition: null,
      position: 0,
      technologies: [],
      coverId: null,
      coverDarkId: null,
      homepageCard: null,
      caseStudy,
    };
    expect(ProjectSchema.parse(project)).toEqual(project);
    expect(ProjectSchema.parse({ ...project, caseStudy: null })).toMatchObject({
      caseStudy: null,
    });
    expect(ProjectSchema.safeParse({ ...project, caseStudy: undefined }).success).toBe(false);
  });
});

describe("ExplorationCaseStudySchema", () => {
  const caseStudy = { ...stored, exploration: "agent-lab", ...narrative };
  const exploration = {
    ...stored,
    slug: "agent-lab",
    name: "Agent lab",
    summary: "A fictional playground for tool-calling agents.",
    status: "tested",
    concepts: [],
    startedOn: "2025-02-01",
    endedOn: null,
    position: 0,
    selectedForHomepage: false,
    homepagePosition: null,
    coverId: null,
    coverDarkId: null,
    homepageCard: null,
    technologies: [],
    topics: [],
    caseStudy,
  };

  it("describes a stored case study with the slug of its exploration", () => {
    expect(ExplorationCaseStudySchema.parse(caseStudy)).toEqual(caseStudy);
  });

  it("rejects a case study without its exploration", () => {
    expect(
      ExplorationCaseStudySchema.safeParse({ ...caseStudy, exploration: undefined }).success,
    ).toBe(false);
  });

  it("shares the narrative limits of a project case study", () => {
    expect(
      ExplorationCaseStudySchema.safeParse({ ...caseStudy, role: "r".repeat(501) }).success,
    ).toBe(false);
    expect(
      ExplorationCaseStudySchema.safeParse({ ...caseStudy, blocks: Array(101).fill(blocks[0]) })
        .success,
    ).toBe(false);
  });

  it("is part of the exploration it explains, or null while there is none", () => {
    expect(ExplorationSchema.parse(exploration)).toEqual(exploration);
    expect(ExplorationSchema.parse({ ...exploration, caseStudy: null })).toMatchObject({
      caseStudy: null,
    });
    expect(ExplorationSchema.safeParse({ ...exploration, caseStudy: undefined }).success).toBe(
      false,
    );
  });

  it("does not take the case study of a project", () => {
    const projectCaseStudy = { ...stored, project: "routing-engine", ...narrative };
    expect(
      ExplorationSchema.safeParse({ ...exploration, caseStudy: projectCaseStudy }).success,
    ).toBe(false);
  });
});
