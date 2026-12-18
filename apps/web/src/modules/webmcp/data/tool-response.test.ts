import { describe, expect, it } from "vitest";
import { z } from "zod";

import type {
  Experience,
  Exploration,
  Person,
  Project,
  Roadmap,
  Service,
} from "@sebela/api-client";
import {
  CollaborationStepSchema,
  EducationListSchema,
  ExperienceListSchema,
  ExplorationListSchema,
  ExplorationSchema,
  PersonSchema,
  ProjectSchema,
  RoadmapSchema,
  ServiceListSchema,
  SlugParamsSchema,
  TechnologyListSchema,
} from "@sebela/contracts";

import { toolResponse, type ToolReaders } from "./tool-response";

const STAMP = "2026-01-01T00:00:00.000Z";

function person(): Person {
  return {
    id: "0b6f4f43-61a4-4c1e-8f0e-6f1c1c5d2a10",
    name: "Robin Example",
    headline: "Fictional engineer for tests",
    shortBio: "Robin is **made up** for the tests.",
    longBio: null,
    location: null,
    email: "robin@example.test",
    links: [{ label: "Code", url: "https://code.example.test/robin" }],
    availability: null,
    careerStartedOn: "2015-03-01",
    servicesIntro: "I build **fictional** tools.",
    collaborationSteps: [{ title: "Talk", description: "A fictional first call." }],
    servicesNote: null,
    experienceSummary: "Ten fictional years.",
    assistantEvidence: null,
    focusAreas: [{ title: "Tools", sentence: "Fictional internal tools." }],
    photoId: null,
    cvPdfId: null,
    cvShowLogos: false,
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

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
    caseStudy: {
      id: "4d5e6f7a-8b9c-4d0e-9f2a-3b4c5d6e7f80",
      project: "fictional-route-planner",
      role: "Lead engineer",
      blocks: [{ type: "markdown", props: { text: "## Context\n\nA fictional story." } }],
      createdAt: STAMP,
      updatedAt: STAMP,
    },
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
    caseStudy: {
      id: "5e6f7a8b-9c0d-4e1f-8a3b-4c5d6e7f8091",
      exploration: "fictional-exploration",
      role: "Sole builder",
      blocks: [{ type: "markdown", props: { text: "A fictional exploration story." } }],
      createdAt: STAMP,
      updatedAt: STAMP,
    },
    topics: [],
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

function experience(): Experience {
  return {
    id: "6a1f3c2e-0b4d-4e7a-9c11-2f8d5b6e7a01",
    slug: "fictional-staff-engineer",
    title: "Engineer",
    kind: "main_job",
    startedOn: "2020-01-01",
    endedOn: null,
    summary: "Fictional.",
    responsibilities: [],
    inCv: true,
    organization: {
      id: "3c9e1b7a-5d2f-4a6b-8e0c-1f2a3b4c5d60",
      slug: "fictional-org",
      name: "Fictional Org",
      website: null,
      description: null,
      logoId: null,
      logoDarkId: null,
      createdAt: STAMP,
      updatedAt: STAMP,
    },
    technologies: [],
    projects: [project()],
    testimonials: [],
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

function service(): Service {
  return {
    id: "1b6c8d0e-2f4a-4b7c-9d5e-6f8a0b2c4d76",
    slug: "fictional-service",
    name: "Fictional service",
    summary: "A **made-up** service.",
    audience: "Fictional teams.",
    deliverable: "A fictional tool.",
    position: 0,
    evidence: [],
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

const progress = {
  completed: 1,
  total: 2,
  status: "in-progress" as const,
  completedAt: null,
  lastUpdatedAt: STAMP,
  estimatedMinutes: 90,
};

function roadmap(): Roadmap {
  return {
    summary: {
      areaCount: 1,
      moduleCount: 1,
      resourceCount: 2,
      completed: 1,
      total: 2,
      estimatedMinutes: 90,
      estimatedHours: 2,
      lastUpdatedAt: STAMP,
    },
    areas: [
      {
        id: "8c1e2f3a-4b5c-4d6e-8f70-81a2b3c4d5e6",
        slug: "fictional-area",
        name: "Fictional area",
        description: "A made-up **area**.",
        weight: 40,
        position: 0,
        createdAt: STAMP,
        updatedAt: STAMP,
        progress,
        modules: [
          {
            id: "9d2f3a4b-5c6d-4e7f-8a81-92b3c4d5e6f7",
            slug: "fictional-module",
            name: "Fictional module",
            description: null,
            position: 0,
            createdAt: STAMP,
            updatedAt: STAMP,
            progress,
            resources: [],
          },
        ],
      },
    ],
  };
}

const ready = <T>(content: T) => Promise.resolve({ status: "ready" as const, content });

/** Readers answering from the fictional records above; `caseStudies` holds what can be read. */
function readers(overrides: Partial<ToolReaders> = {}): ToolReaders & { calls: string[] } {
  const calls: string[] = [];
  const p = person();
  return {
    calls,
    homepage: () =>
      Promise.resolve({
        status: "ready" as const,
        profile: {
          name: p.name,
          headline: p.headline,
          shortBio: p.shortBio,
          careerStartedOn: p.careerStartedOn,
          experienceSummary: p.experienceSummary,
          focusAreas: p.focusAreas,
          contact: {
            email: { address: "robin@example.test", href: "mailto:robin@example.test" },
            links: p.links,
          },
          projects: [project(), project({ slug: "no-case-study", caseStudy: null })],
          explorations: [exploration()],
        },
      }),
    experience: () =>
      ready({
        experiences: [experience()],
        explorations: [exploration()],
        technologies: [],
        education: [],
      }),
    services: () =>
      ready({
        intro: p.servicesIntro,
        services: [service()],
        collaborationSteps: p.collaborationSteps,
        note: null,
      }),
    roadmap: () => ready({ roadmap: roadmap() }),
    caseStudy: (kind, slug) => {
      calls.push(`${kind}/${slug}`);
      if (kind === "project" && slug === "fictional-route-planner") {
        return ready({ record: { kind: "project" as const, ...project() } });
      }
      if (kind === "exploration" && slug === "fictional-exploration") {
        return ready({ record: { kind: "exploration" as const, ...exploration() } });
      }
      return Promise.resolve({ status: "missing" as const });
    },
    ...overrides,
  };
}

const params = (query: Record<string, string> = {}) => new URLSearchParams(query);

async function body(response: Response): Promise<unknown> {
  expect(response.headers.get("Content-Type")).toMatch(/^application\/json/);
  return response.json();
}

function expectNotStored(response: Response): void {
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(response.headers.get("X-Robots-Tag")).toBe("noindex");
}

describe("toolResponse", () => {
  it("answers get_profile with the public profile fields of the contract's person", async () => {
    const response = await toolResponse("get_profile", params(), readers());
    expect(response.status).toBe(200);
    expectNotStored(response);
    const profile = await body(response);
    const p = person();
    expect(profile).toEqual({
      name: p.name,
      headline: p.headline,
      shortBio: p.shortBio,
      careerStartedOn: p.careerStartedOn,
      experienceSummary: p.experienceSummary,
      focusAreas: p.focusAreas,
      email: p.email,
      links: p.links,
    });
    PersonSchema.pick({
      name: true,
      headline: true,
      shortBio: true,
      careerStartedOn: true,
      experienceSummary: true,
      focusAreas: true,
      email: true,
      links: true,
    })
      .strict()
      .parse(profile);
  });

  it("answers a profile without an email with null", async () => {
    const base = readers();
    const response = await toolResponse(
      "get_profile",
      params(),
      readers({
        homepage: async () => {
          const result = await base.homepage();
          if (result.status !== "ready") throw new Error("fixture");
          return { ...result, profile: { ...result.profile, contact: { email: null, links: [] } } };
        },
      }),
    );
    expect(await body(response)).toMatchObject({ email: null, links: [] });
  });

  it("answers get_experience with the contract's experiences, explorations, education and technologies", async () => {
    const response = await toolResponse("get_experience", params(), readers());
    expect(response.status).toBe(200);
    const output = z
      .strictObject({
        experiences: ExperienceListSchema,
        explorations: ExplorationListSchema,
        education: EducationListSchema,
        technologies: TechnologyListSchema,
      })
      .parse(await body(response));
    expect(output.experiences.map(({ slug }) => slug)).toEqual(["fictional-staff-engineer"]);
    expect(output.explorations.map(({ slug }) => slug)).toEqual(["fictional-exploration"]);
  });

  it("answers get_services with the contract's services and collaboration steps", async () => {
    const response = await toolResponse("get_services", params(), readers());
    expect(response.status).toBe(200);
    const output = z
      .strictObject({
        intro: z.string().nullable(),
        services: ServiceListSchema,
        collaborationSteps: z.array(CollaborationStepSchema),
        note: z.string().nullable(),
      })
      .parse(await body(response));
    expect(output.intro).toBe("I build **fictional** tools.");
    expect(output.services.map(({ slug }) => slug)).toEqual(["fictional-service"]);
  });

  it("answers get_roadmap with the contract's roadmap tree", async () => {
    const response = await toolResponse("get_roadmap", params(), readers());
    expect(response.status).toBe(200);
    const output = z.strictObject({ roadmap: RoadmapSchema }).parse(await body(response));
    expect(output.roadmap).toEqual(roadmap());
  });

  it("lists the case studies of the projects, then the explorations, with their pages", async () => {
    const response = await toolResponse("list_case_studies", params(), readers());
    expect(response.status).toBe(200);
    expect(await body(response)).toEqual({
      caseStudies: [
        {
          kind: "project",
          slug: "fictional-route-planner",
          name: "Route planner",
          summary: "Plans fictional delivery routes.",
          status: null,
          path: "/case-studies/projects/fictional-route-planner",
        },
        {
          kind: "exploration",
          slug: "fictional-exploration",
          name: "Fictional exploration",
          summary: "A made-up experiment.",
          status: "tested",
          path: "/case-studies/explorations/fictional-exploration",
        },
      ],
    });
  });

  it("answers get_case_study with the contract's project or exploration and its page", async () => {
    const projectResponse = await toolResponse(
      "get_case_study",
      params({ kind: "project", slug: "fictional-route-planner" }),
      readers(),
    );
    expect(projectResponse.status).toBe(200);
    const projectOutput = z
      .strictObject({ kind: z.literal("project"), path: z.string(), record: ProjectSchema })
      .parse(await body(projectResponse));
    expect(projectOutput.path).toBe("/case-studies/projects/fictional-route-planner");
    expect(projectOutput.record).toEqual(project());

    const explorationResponse = await toolResponse(
      "get_case_study",
      params({ kind: "exploration", slug: "fictional-exploration" }),
      readers(),
    );
    const explorationOutput = z
      .strictObject({ kind: z.literal("exploration"), path: z.string(), record: ExplorationSchema })
      .parse(await body(explorationResponse));
    expect(explorationOutput.record).toEqual(exploration());
  });

  it("refuses invalid input with 400 and a descriptive error, before reading anything", async () => {
    const tools = readers();
    for (const query of [
      {},
      { kind: "project" },
      { kind: "article", slug: "fictional-route-planner" },
      { kind: "project", slug: "Not A Slug" },
      { kind: "project", slug: "fictional-route-planner", extra: "1" },
    ]) {
      const response = await toolResponse("get_case_study", params(query), tools);
      expect(response.status, JSON.stringify(query)).toBe(400);
      expectNotStored(response);
      const { error } = z.strictObject({ error: z.string() }).parse(await body(response));
      expect(error).toMatch(/^Invalid input for get_case_study: /);
    }
    const extra = await toolResponse("get_profile", params({ name: "x" }), tools);
    expect(extra.status).toBe(400);
    expect(tools.calls).toEqual([]);
  });

  it("answers an unknown tool with 404 naming the tools, without echoing the name", async () => {
    const response = await toolResponse("set_profile<script>", params(), readers());
    expect(response.status).toBe(404);
    expectNotStored(response);
    const { error } = z.strictObject({ error: z.string() }).parse(await body(response));
    expect(error).not.toContain("<script>");
    expect(error).toContain("get_profile");
    expect(error).toContain("get_case_study");
  });

  it("answers a case study that does not exist with 404 pointing to list_case_studies", async () => {
    const response = await toolResponse(
      "get_case_study",
      params({ kind: "exploration", slug: "fictional-route-planner" }),
      readers(),
    );
    expect(response.status).toBe(404);
    expectNotStored(response);
    expect(await body(response)).toEqual({
      error: expect.stringContaining("list_case_studies") as unknown,
    });
  });

  it("answers 404 while the profile is not published and 503 while it cannot be read", async () => {
    const missing = () => Promise.resolve({ status: "missing" as const });
    const unavailable = () => Promise.resolve({ status: "unavailable" as const });
    const cases: [string, Partial<ToolReaders>][] = [
      ["get_profile", { homepage: missing }],
      ["get_experience", { experience: missing }],
      ["get_services", { services: missing }],
      ["get_roadmap", { roadmap: missing }],
      ["list_case_studies", { homepage: missing }],
    ];
    for (const [tool, override] of cases) {
      const response = await toolResponse(tool, params(), readers(override));
      expect(response.status, tool).toBe(404);
      expectNotStored(response);
    }
    const unavailableCases: [string, Partial<ToolReaders>, Record<string, string>][] = [
      ["get_profile", { homepage: unavailable }, {}],
      ["get_experience", { experience: unavailable }, {}],
      ["get_services", { services: unavailable }, {}],
      ["get_roadmap", { roadmap: unavailable }, {}],
      ["list_case_studies", { homepage: unavailable }, {}],
      ["get_case_study", { caseStudy: unavailable }, { kind: "project", slug: "x" }],
    ];
    for (const [tool, override, query] of unavailableCases) {
      const response = await toolResponse(tool, params(query), readers(override));
      expect(response.status, tool).toBe(503);
      expectNotStored(response);
      expect(await body(response)).toEqual({ error: expect.any(String) as unknown });
    }
  });

  it("uses the contract's slug rule for a case study's slug", () => {
    expect(SlugParamsSchema.shape.slug.safeParse("fictional-route-planner").success).toBe(true);
  });
});
