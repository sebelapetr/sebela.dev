import { describe, expect, it } from "vitest";

import type { Exploration, Project } from "@sebela/api-client";

import type { CaseStudyContent } from "../../profile";
import { caseStudyPageFacts, toCaseStudyPage } from "./case-study-page";

const STAMP = "2026-01-01T00:00:00.000Z";

const BLOCKS: CaseStudyContent["caseStudy"]["blocks"] = [
  { type: "markdown", props: { text: "## Context\n\nA fictional story." } },
  {
    type: "figure",
    props: {
      image: { url: "/media/route-map.png", altText: "Media alt", width: 1200, height: 800 },
      imageDark: null,
      alt: "A map of fictional routes.",
      caption: "The routes after the change.",
    },
  },
];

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
    endedOn: "2023-01-31",
    links: [
      { label: "Repository", url: "https://example.test/route-planner" },
      { label: "Unsafe", url: "javascript:alert(1)" },
    ],
    selectedForHomepage: false,
    homepagePosition: null,
    position: 0,
    coverId: null,
    coverDarkId: null,
    homepageCard: null,
    technologies: [
      {
        id: "7f1e2d3c-4b5a-4968-8776-5a4b3c2d1e0f",
        slug: "typescript",
        name: "TypeScript",
        tier: "primary",
        group: "core",
        logoKey: "typescript",
        position: 0,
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
    caseStudy: null,
    topics: [],
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

function projectContent(cover: CaseStudyContent["cover"] = null): CaseStudyContent {
  return {
    name: "Robin Example",
    headline: "Fictional engineer for tests",
    record: { kind: "project", ...project() },
    cover,
    caseStudy: { role: "Lead engineer", blocks: BLOCKS },
  };
}

function explorationContent(overrides: Partial<Exploration> = {}): CaseStudyContent {
  return {
    name: "Robin Example",
    headline: "Fictional engineer for tests",
    record: { kind: "exploration", ...exploration(overrides) },
    cover: null,
    caseStudy: {
      role: "Sole builder",
      blocks: [{ type: "markdown", props: { text: "A fictional exploration story." } }],
    },
  };
}

describe("toCaseStudyPage", () => {
  it("shows a project's name, period, role, lead, blocks, technologies and safe links", () => {
    expect(toCaseStudyPage(projectContent())).toEqual({
      kind: "project",
      name: "Route planner",
      period: "May 2nd, 2022 – January 31st, 2023",
      status: null,
      role: "Lead engineer",
      lead: "Plans fictional delivery routes.",
      blocks: BLOCKS,
      technologies: [{ slug: "typescript", name: "TypeScript" }],
      links: [{ label: "Repository", url: "https://example.test/route-planner" }],
      backHref: "/experience#project-fictional-route-planner",
      cover: null,
    });
  });

  it("shows the work's cover with its dark variant, and none without a cover", () => {
    const image = {
      url: "/media/7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d",
      altText: "The fictional route planner's map",
      width: 1600,
      height: 1000,
    };
    const imageDark = { ...image, url: "/media/8b9c0d1e-2f3a-4b4c-9d5e-6f7a8b9c0d1e" };
    expect(toCaseStudyPage(projectContent({ image, imageDark })).cover).toEqual({
      image,
      imageDark,
    });
    expect(toCaseStudyPage(explorationContent()).cover).toBeNull();
  });

  it("shows an exploration's stored status and leads back to it on the experience page", () => {
    const page = toCaseStudyPage(explorationContent());
    expect(page.kind).toBe("exploration");
    expect(page.period).toBe("February 1st, 2026 – present");
    expect(page.status).toEqual({ label: "Tested", meaning: "Tried hands-on" });
    expect(page.links).toEqual([]);
    expect(page.backHref).toBe("/experience#exploration-fictional-exploration");
  });

  it("never shows an exploration's status stronger than the stored one", () => {
    expect(toCaseStudyPage(explorationContent({ status: "designed" })).status).toEqual({
      label: "Designed",
      meaning: "Unimplemented design, planned or architected only",
    });
  });
});

describe("caseStudyPageFacts", () => {
  it("gives the page's metadata the person, the work and the page's own address", () => {
    expect(caseStudyPageFacts(projectContent())).toEqual({
      name: "Robin Example",
      kind: "project",
      title: "Route planner",
      href: "/case-studies/projects/fictional-route-planner",
      summary: "Plans fictional delivery routes.",
    });
    expect(caseStudyPageFacts(explorationContent()).href).toBe(
      "/case-studies/explorations/fictional-exploration",
    );
  });
});
