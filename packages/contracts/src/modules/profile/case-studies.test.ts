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

const narrative = {
  role: "Lead engineer of a fictional team of four.",
  body: "## Context\n\nA **fictional** dispatcher planned routes by hand.\n\n- one\n- two",
};

const figure = {
  key: "route-map",
  imageId: "0f1e2d3c-4b5a-4c6d-8e7f-a0b1c2d3e4f5",
  imageDarkId: "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
  alt: "A fictional map with three planned delivery routes.",
  caption: "Routes the fictional planner proposed for one morning.",
};

describe("CaseStudyCreateSchema", () => {
  it("accepts the role and the Markdown body as they are, without figures", () => {
    expect(CaseStudyCreateSchema.parse(narrative)).toEqual({ ...narrative, figures: [] });
  });

  it("accepts figures in their order, with or without a dark variant", () => {
    const second = { ...figure, key: "before-after", imageDarkId: null };
    const input = { ...narrative, figures: [figure, second] };
    expect(CaseStudyCreateSchema.parse(input)).toEqual(input);
  });

  it("fills an unset dark variant with null", () => {
    const light = {
      key: figure.key,
      imageId: figure.imageId,
      alt: figure.alt,
      caption: figure.caption,
    };
    expect(CaseStudyCreateSchema.parse({ ...narrative, figures: [light] })).toEqual({
      ...narrative,
      figures: [{ ...light, imageDarkId: null }],
    });
  });

  it("trims the alt text and the caption", () => {
    const parsed = CaseStudyCreateSchema.parse({
      ...narrative,
      figures: [{ ...figure, alt: " Map ", caption: " Routes " }],
    });
    expect(parsed).toMatchObject({ figures: [{ alt: "Map", caption: "Routes" }] });
  });

  it.each([
    ["a figure without a key", { ...figure, key: undefined }],
    ["a key that is not a slug", { ...figure, key: "Route Map" }],
    ["a figure without an image", { ...figure, imageId: undefined }],
    ["a figure with a cleared image", { ...figure, imageId: null }],
    [
      "an image that is not a media identifier",
      { ...figure, imageId: "https://example.com/a.png" },
    ],
    ["a dark variant that is a path", { ...figure, imageDarkId: "../dark.png" }],
    ["a figure without alt text", { ...figure, alt: undefined }],
    ["an empty alt text", { ...figure, alt: " " }],
    ["an alt text that is too long", { ...figure, alt: "a".repeat(501) }],
    ["a figure without a caption", { ...figure, caption: undefined }],
    ["an empty caption", { ...figure, caption: "" }],
    ["a caption that is too long", { ...figure, caption: "c".repeat(1001) }],
    ["an outside image address", { ...figure, url: "https://example.com/a.png" }],
  ])("rejects %s", (_, badFigure) => {
    expect(CaseStudyCreateSchema.safeParse({ ...narrative, figures: [badFigure] }).success).toBe(
      false,
    );
  });

  it("rejects too many figures", () => {
    const figures = [...Array(31).keys()].map((n) => ({ ...figure, key: `f${String(n)}` }));
    expect(CaseStudyCreateSchema.safeParse({ ...narrative, figures }).success).toBe(false);
  });

  it("names the figures when a key repeats", () => {
    const result = CaseStudyCreateSchema.safeParse({ ...narrative, figures: [figure, figure] });
    expect(result.error?.issues.map((issue) => issue.path)).toEqual([["figures"]]);
  });

  it("keeps Markdown and inline HTML as text, without rendering it", () => {
    const body = "<b>bold</b> and [a link](https://example.com)";
    expect(CaseStudyCreateSchema.parse({ ...narrative, body })).toEqual({
      ...narrative,
      body,
      figures: [],
    });
  });

  it("trims the texts", () => {
    expect(CaseStudyCreateSchema.parse({ role: " Lead ", body: "\n Body \n" })).toEqual({
      role: "Lead",
      body: "Body",
      figures: [],
    });
  });

  it("accepts the longest role and body", () => {
    const longest = { role: "r".repeat(500), body: "b".repeat(50000) };
    expect(CaseStudyCreateSchema.parse(longest)).toEqual({ ...longest, figures: [] });
  });

  it.each([
    ["a missing role", { body: narrative.body }],
    ["an empty role", { ...narrative, role: " " }],
    ["a role that is too long", { ...narrative, role: "r".repeat(501) }],
    ["a role that is not text", { ...narrative, role: 1 }],
    ["a missing body", { role: narrative.role }],
    ["an empty body", { ...narrative, body: "\n" }],
    ["a body that is too long", { ...narrative, body: "b".repeat(50001) }],
    ["a body that is not text", { ...narrative, body: ["one"] }],
    ["a project in the body", { ...narrative, project: "routing-engine" }],
    ["rendered HTML", { ...narrative, html: "<p>x</p>" }],
    ["a visibility flag", { ...narrative, visible: true }],
  ])("rejects %s", (_, input) => {
    expect(CaseStudyCreateSchema.safeParse(input).success).toBe(false);
  });

  it("names the offending field", () => {
    const result = CaseStudyCreateSchema.safeParse({ ...narrative, body: "" });
    expect(result.error?.issues.map((issue) => issue.path)).toEqual([["body"]]);
  });
});

describe("CaseStudyUpdateSchema", () => {
  it("accepts a change of one field without filling the others", () => {
    expect(CaseStudyUpdateSchema.parse({ role: "Architect" })).toEqual({ role: "Architect" });
    expect(CaseStudyUpdateSchema.parse({ body: "New" })).toEqual({ body: "New" });
  });

  it("accepts replacing the figures, including with an empty list", () => {
    expect(CaseStudyUpdateSchema.parse({ figures: [figure] })).toEqual({ figures: [figure] });
    expect(CaseStudyUpdateSchema.parse({ figures: [] })).toEqual({ figures: [] });
  });

  it.each([
    ["an empty change", {}],
    ["clearing the role", { role: null }],
    ["clearing the body", { body: null }],
    ["a body that is too long", { body: "b".repeat(50001) }],
    ["moving it to another project", { project: "fleet-dashboard" }],
    ["clearing the figures", { figures: null }],
    ["a repeated figure key", { figures: [figure, figure] }],
  ])("rejects %s", (_, input) => {
    expect(CaseStudyUpdateSchema.safeParse(input).success).toBe(false);
  });
});

describe("CaseStudySchema", () => {
  const caseStudy = { ...stored, project: "routing-engine", ...narrative, figures: [figure] };

  it("returns the figures in their order", () => {
    expect(CaseStudySchema.parse(caseStudy)).toMatchObject({ figures: [figure] });
    expect(CaseStudySchema.safeParse({ ...caseStudy, figures: undefined }).success).toBe(false);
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
  const caseStudy = { ...stored, exploration: "agent-lab", ...narrative, figures: [] };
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
      ExplorationCaseStudySchema.safeParse({ ...caseStudy, body: "b".repeat(50001) }).success,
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
    const projectCaseStudy = { ...stored, project: "routing-engine", ...narrative, figures: [] };
    expect(
      ExplorationSchema.safeParse({ ...exploration, caseStudy: projectCaseStudy }).success,
    ).toBe(false);
  });
});
