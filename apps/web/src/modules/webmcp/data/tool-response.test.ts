import { describe, expect, it } from "vitest";
import { z } from "zod";

import type {
  Education,
  Experience,
  Exploration,
  Person,
  Project,
  Roadmap,
  Service,
  Technology,
  Testimonial,
  Topic,
} from "@sebela/api-client";
import { PersonSchema, SlugParamsSchema } from "@sebela/contracts";

import { toolResponse, type ToolReaders } from "./tool-response";

const STAMP = "2026-01-01T00:00:00.000Z";

function person(): Person {
  return {
    id: "0b6f4f43-61a4-4c1e-8f0e-6f1c1c5d2a10",
    name: "Robin Example",
    alternateNames: [],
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
    searchTitle: null,
    searchDescription: null,
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

function technology(): Technology {
  return {
    id: "7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d",
    slug: "fictional-lang",
    name: "Fictional Lang",
    tier: "primary",
    group: "core",
    logoKey: "fictional-lang",
    position: 3,
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

function topic(): Topic {
  return {
    id: "1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f",
    slug: "fictional-topic",
    name: "Fictional topic",
    position: 2,
    group: "ai_engineering_focus",
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

/** The case study's blocks as the API reads them, with the image identifiers of a figure. */
function blocks(): NonNullable<Project["caseStudy"]>["blocks"] {
  return [
    { type: "markdown", props: { text: "## Context\n\nA fictional story." } },
    {
      type: "figure",
      props: {
        heading: "The planner",
        imageId: "3f4a5b6c-7d8e-4f9a-8b0c-1d2e3f4a5b6c",
        imageDarkId: "4a5b6c7d-8e9f-4a0b-9c1d-2e3f4a5b6c7d",
        alt: "A fictional route on a map.",
        caption: "The planned route.",
      },
    },
    {
      type: "gallery",
      props: {
        items: [
          {
            imageId: "5b6c7d8e-9f0a-4b1c-8d2e-3f4a5b6c7d8e",
            imageDarkId: null,
            alt: "A fictional first screen.",
            caption: "First",
          },
          {
            imageId: "6c7d8e9f-0a1b-4c2d-9e3f-4a5b6c7d8e9f",
            imageDarkId: null,
            alt: "A fictional second screen.",
          },
        ],
        layout: "row",
      },
    },
  ];
}

/** The blocks as a tool answers them: the same content without the image identifiers. */
const blocksOutput = [
  { type: "markdown", props: { text: "## Context\n\nA fictional story." } },
  {
    type: "figure",
    props: {
      heading: "The planner",
      alt: "A fictional route on a map.",
      caption: "The planned route.",
    },
  },
  {
    type: "gallery",
    props: {
      items: [
        { alt: "A fictional first screen.", caption: "First" },
        { alt: "A fictional second screen." },
      ],
      layout: "row",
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
    endedOn: null,
    links: [{ label: "Demo", url: "https://demo.example.test/planner" }],
    selectedForHomepage: true,
    homepagePosition: 1,
    position: 4,
    coverId: "8e9f0a1b-2c3d-4e4f-8a5b-6c7d8e9f0a1b",
    coverDarkId: null,
    homepageCard: {
      category: "Logistics",
      teaser: "A fictional teaser.",
      tags: ["Maps"],
      facts: [{ label: "Stops", value: "40" }],
      link: null,
      badge: null,
    },
    technologies: [technology()],
    caseStudy: {
      id: "4d5e6f7a-8b9c-4d0e-9f2a-3b4c5d6e7f80",
      project: "fictional-route-planner",
      role: "Lead engineer",
      blocks: blocks(),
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
    concepts: ["Retrieval"],
    startedOn: "2026-02-01",
    endedOn: null,
    selectedForHomepage: true,
    homepagePosition: 2,
    coverId: "9f0a1b2c-3d4e-4f5a-9b6c-7d8e9f0a1b2c",
    coverDarkId: null,
    homepageCard: null,
    position: 1,
    technologies: [technology()],
    caseStudy: {
      id: "5e6f7a8b-9c0d-4e1f-8a3b-4c5d6e7f8091",
      exploration: "fictional-exploration",
      role: "Sole builder",
      blocks: [{ type: "markdown", props: { text: "A fictional exploration story." } }],
      createdAt: STAMP,
      updatedAt: STAMP,
    },
    topics: [topic()],
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

function testimonial(): Testimonial {
  return {
    id: "2a3b4c5d-6e7f-4a8b-9c0d-1e2f3a4b5c6d",
    slug: "fictional-praise",
    experience: "fictional-staff-engineer",
    quote: "Robin is a fictional delight.",
    quoteLanguage: "en",
    translation: null,
    selectedForHomepage: true,
    authorName: "Alex Sample",
    authorRole: "Fictional manager",
    position: 0,
    authorPhotoId: "3b4c5d6e-7f8a-4b9c-8d0e-1f2a3b4c5d6e",
    createdAt: STAMP,
    updatedAt: STAMP,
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
    responsibilities: ["Fictional planning"],
    inCv: true,
    organization: {
      id: "3c9e1b7a-5d2f-4a6b-8e0c-1f2a3b4c5d60",
      slug: "fictional-org",
      name: "Fictional Org",
      website: "https://org.example.test",
      description: null,
      logoId: "4c5d6e7f-8a9b-4c0d-9e1f-2a3b4c5d6e7f",
      logoDarkId: null,
      createdAt: STAMP,
      updatedAt: STAMP,
    },
    technologies: [technology()],
    projects: [
      project(),
      project({ slug: "no-case-study", name: "No case study", caseStudy: null }),
    ],
    testimonials: [testimonial()],
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

function education(): Education {
  return {
    id: "5d6e7f8a-9b0c-4d1e-8f2a-3b4c5d6e7f8a",
    slug: "fictional-school",
    kind: "school",
    title: "Fictional studies",
    institution: "Fictional University",
    startedOn: "2010-09-01",
    endedOn: "2015-06-30",
    description: null,
    logoId: "6e7f8a9b-0c1d-4e2f-9a3b-4c5d6e7f8a9b",
    logoDarkId: null,
    position: 0,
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
    evidence: [
      {
        kind: "project",
        project: {
          slug: "fictional-route-planner",
          name: "Route planner",
          summary: "Plans fictional delivery routes.",
          experience: "fictional-staff-engineer",
        },
      },
      {
        kind: "exploration",
        exploration: {
          slug: "fictional-exploration",
          name: "Fictional exploration",
          summary: "A made-up experiment.",
          status: "tested",
        },
      },
      { kind: "link", label: "AI Roadmap", path: "/ai-roadmap" },
    ],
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

const summary = {
  areaCount: 1,
  moduleCount: 1,
  resourceCount: 2,
  completed: 1,
  total: 2,
  estimatedMinutes: 90,
  estimatedHours: 2,
  lastUpdatedAt: STAMP,
};

function roadmap(): Roadmap {
  return {
    summary,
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
            resources: [
              {
                id: "0e1f2a3b-4c5d-4e6f-9a7b-8c9d0e1f2a3b",
                slug: "fictional-book",
                name: "A fictional book",
                description: null,
                type: "book",
                status: "completed",
                estimatedMinutes: 60,
                startedAt: STAMP,
                finishedAt: STAMP,
                link: null,
                position: 0,
                book: "fictional-book",
                topics: [topic()],
                createdAt: STAMP,
                updatedAt: STAMP,
              },
              {
                id: "1f2a3b4c-5d6e-4f7a-8b8c-9d0e1f2a3b4c",
                slug: "fictional-video",
                name: "A fictional video",
                description: "Made up.",
                type: "video",
                status: "planned",
                estimatedMinutes: 30,
                startedAt: null,
                finishedAt: null,
                link: "https://video.example.test/watch",
                position: 1,
                book: null,
                topics: [],
                createdAt: STAMP,
                updatedAt: STAMP,
              },
            ],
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
        technologies: [technology()],
        education: [education()],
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

/** Keys of the API's records that no page shows: identifiers, timestamps, ordering and flags. */
const INTERNAL_KEYS = new Set([
  "id",
  "createdAt",
  "updatedAt",
  "position",
  "inCv",
  "logoId",
  "logoDarkId",
  "logoKey",
  "coverId",
  "coverDarkId",
  "authorPhotoId",
  "photoId",
  "cvPdfId",
  "imageId",
  "imageDarkId",
  "selectedForHomepage",
  "homepagePosition",
  "homepageCard",
]);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The paths in `value` that name an internal key or hold a UUID. */
function internals(value: unknown, path = "$"): string[] {
  if (typeof value === "string") return UUID.test(value) ? [path] : [];
  if (Array.isArray(value))
    return value.flatMap((item, index) => internals(item, `${path}[${String(index)}]`));
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, item]) => [
    ...(INTERNAL_KEYS.has(key) ? [`${path}.${key}`] : []),
    ...internals(item, `${path}.${key}`),
  ]);
}

/** The name of a field the API might add later, for example the identifier of a stored file. */
const LATER_FIELD = "futureMediaId";

/** `value` with the later field added to every object in it, at every depth. */
function withLaterField<T>(value: T): T {
  if (Array.isArray(value)) return value.map(withLaterField) as T;
  if (typeof value !== "object" || value === null) return value;
  return {
    ...Object.fromEntries(Object.entries(value).map(([key, item]) => [key, withLaterField(item)])),
    [LATER_FIELD]: "9e8d7c6b-5a4f-4e3d-8c2b-1a0f9e8d7c6b",
  } as T;
}

const technologyOutput = {
  slug: "fictional-lang",
  name: "Fictional Lang",
  tier: "primary",
  group: "core",
};
const topicOutput = {
  slug: "fictional-topic",
  name: "Fictional topic",
  group: "ai_engineering_focus",
};

const explorationOutput = {
  slug: "fictional-exploration",
  name: "Fictional exploration",
  summary: "A made-up experiment.",
  status: "tested",
  concepts: ["Retrieval"],
  startedOn: "2026-02-01",
  endedOn: null,
  technologies: [technologyOutput],
  topics: [topicOutput],
  path: "/experience#exploration-fictional-exploration",
  caseStudyPath: "/case-studies/explorations/fictional-exploration",
};

const projectOutput = {
  slug: "fictional-route-planner",
  name: "Route planner",
  summary: "Plans fictional delivery routes.",
  problem: "Drivers planned routes by hand.",
  workDone: "Built a planner.",
  result: "The team plans a day in minutes.",
  startedOn: "2022-05-02",
  endedOn: null,
  links: [{ label: "Demo", url: "https://demo.example.test/planner" }],
  technologies: [technologyOutput],
  path: "/experience#project-fictional-route-planner",
  caseStudyPath: "/case-studies/projects/fictional-route-planner",
};

/** A work's output without its case-study path, as get_case_study answers the work it explains. */
function withoutCaseStudyPath(work: object): Record<string, unknown> {
  return Object.fromEntries(Object.entries(work).filter(([key]) => key !== "caseStudyPath"));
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

  it("answers get_experience with what the experience page shows, and the pages of each item", async () => {
    const response = await toolResponse("get_experience", params(), readers());
    expect(response.status).toBe(200);
    expect(await body(response)).toEqual({
      experiences: [
        {
          slug: "fictional-staff-engineer",
          title: "Engineer",
          kind: "main_job",
          startedOn: "2020-01-01",
          endedOn: null,
          summary: "Fictional.",
          responsibilities: ["Fictional planning"],
          organization: {
            slug: "fictional-org",
            name: "Fictional Org",
            website: "https://org.example.test",
            description: null,
          },
          technologies: [technologyOutput],
          projects: [
            projectOutput,
            {
              ...projectOutput,
              slug: "no-case-study",
              name: "No case study",
              path: "/experience#project-no-case-study",
              caseStudyPath: null,
            },
          ],
          testimonials: [
            {
              slug: "fictional-praise",
              quote: "Robin is a fictional delight.",
              quoteLanguage: "en",
              translation: null,
              authorName: "Alex Sample",
              authorRole: "Fictional manager",
            },
          ],
          path: "/experience#experience-fictional-staff-engineer",
        },
      ],
      explorations: [explorationOutput],
      education: [
        {
          slug: "fictional-school",
          kind: "school",
          title: "Fictional studies",
          institution: "Fictional University",
          startedOn: "2010-09-01",
          endedOn: "2015-06-30",
          description: null,
        },
      ],
      technologies: [technologyOutput],
    });
  });

  it("answers get_services with the services page's services, their evidence and pages", async () => {
    const response = await toolResponse("get_services", params(), readers());
    expect(response.status).toBe(200);
    expect(await body(response)).toEqual({
      intro: "I build **fictional** tools.",
      services: [
        {
          slug: "fictional-service",
          name: "Fictional service",
          summary: "A **made-up** service.",
          audience: "Fictional teams.",
          deliverable: "A fictional tool.",
          evidence: [
            {
              kind: "project",
              slug: "fictional-route-planner",
              name: "Route planner",
              summary: "Plans fictional delivery routes.",
              path: "/experience#project-fictional-route-planner",
            },
            {
              kind: "exploration",
              slug: "fictional-exploration",
              name: "Fictional exploration",
              summary: "A made-up experiment.",
              status: "tested",
              path: "/experience#exploration-fictional-exploration",
            },
            { kind: "link", label: "AI Roadmap", path: "/ai-roadmap" },
          ],
          path: "/services#service-fictional-service",
        },
      ],
      collaborationSteps: [{ title: "Talk", description: "A fictional first call." }],
      note: null,
    });
  });

  it("answers get_roadmap with the roadmap pages' tree, progress and pages", async () => {
    const response = await toolResponse("get_roadmap", params(), readers());
    expect(response.status).toBe(200);
    expect(await body(response)).toEqual({
      summary,
      areas: [
        {
          slug: "fictional-area",
          name: "Fictional area",
          description: "A made-up **area**.",
          weight: 40,
          progress,
          path: "/ai-roadmap/fictional-area",
          modules: [
            {
              slug: "fictional-module",
              name: "Fictional module",
              description: null,
              progress,
              path: "/ai-roadmap/fictional-area/fictional-module",
              resources: [
                {
                  slug: "fictional-book",
                  name: "A fictional book",
                  description: null,
                  type: "book",
                  status: "completed",
                  estimatedMinutes: 60,
                  startedAt: STAMP,
                  finishedAt: STAMP,
                  link: null,
                  bookPath: "/ai-roadmap/bookshelf/fictional-book",
                  topics: [topicOutput],
                  path: "/ai-roadmap/fictional-area/fictional-module#resource-fictional-book",
                },
                {
                  slug: "fictional-video",
                  name: "A fictional video",
                  description: "Made up.",
                  type: "video",
                  status: "planned",
                  estimatedMinutes: 30,
                  startedAt: null,
                  finishedAt: null,
                  link: "https://video.example.test/watch",
                  bookPath: null,
                  topics: [],
                  path: "/ai-roadmap/fictional-area/fictional-module#resource-fictional-video",
                },
              ],
            },
          ],
        },
      ],
    });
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

  it("answers get_case_study with its page, role and blocks, and the work it explains", async () => {
    const projectResponse = await toolResponse(
      "get_case_study",
      params({ kind: "project", slug: "fictional-route-planner" }),
      readers(),
    );
    expect(projectResponse.status).toBe(200);
    const projectWork = withoutCaseStudyPath(projectOutput);
    expect(await body(projectResponse)).toEqual({
      kind: "project",
      path: "/case-studies/projects/fictional-route-planner",
      role: "Lead engineer",
      blocks: blocksOutput,
      project: projectWork,
    });

    const explorationResponse = await toolResponse(
      "get_case_study",
      params({ kind: "exploration", slug: "fictional-exploration" }),
      readers(),
    );
    const explorationWork = withoutCaseStudyPath(explorationOutput);
    expect(await body(explorationResponse)).toEqual({
      kind: "exploration",
      path: "/case-studies/explorations/fictional-exploration",
      role: "Sole builder",
      blocks: [{ type: "markdown", props: { text: "A fictional exploration story." } }],
      exploration: explorationWork,
    });
  });

  it("answers no identifier, timestamp, ordering or homepage flag from any tool", async () => {
    const calls: [string, Record<string, string>][] = [
      ["get_profile", {}],
      ["get_experience", {}],
      ["get_services", {}],
      ["get_roadmap", {}],
      ["list_case_studies", {}],
      ["get_case_study", { kind: "project", slug: "fictional-route-planner" }],
      ["get_case_study", { kind: "exploration", slug: "fictional-exploration" }],
    ];
    for (const [tool, query] of calls) {
      const response = await toolResponse(tool, params(query), readers());
      expect(response.status, tool).toBe(200);
      expect(internals(await body(response)), tool).toEqual([]);
    }
  });

  it("answers no field the API adds later, at any depth of any tool's output", async () => {
    const base = readers();
    const later: ToolReaders = {
      homepage: async () => withLaterField(await base.homepage()),
      experience: async () => withLaterField(await base.experience()),
      services: async () => withLaterField(await base.services()),
      roadmap: async () => withLaterField(await base.roadmap()),
      caseStudy: async (kind, slug) => withLaterField(await base.caseStudy(kind, slug)),
    };
    const calls: [string, Record<string, string>][] = [
      ["get_profile", {}],
      ["get_experience", {}],
      ["get_services", {}],
      ["get_roadmap", {}],
      ["list_case_studies", {}],
      ["get_case_study", { kind: "project", slug: "fictional-route-planner" }],
      ["get_case_study", { kind: "exploration", slug: "fictional-exploration" }],
    ];
    for (const [tool, query] of calls) {
      const response = await toolResponse(tool, params(query), later);
      expect(response.status, tool).toBe(200);
      expect(JSON.stringify(await body(response)), tool).not.toContain(LATER_FIELD);
    }
  });

  it("refuses invalid input with 400 and a fixed error naming the tool's parameters, before reading anything", async () => {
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
      expect(await body(response)).toEqual({
        error: "Invalid input for get_case_study. It takes the parameters kind and slug.",
      });
    }
    const extra = await toolResponse("get_profile", params({ name: "x" }), tools);
    expect(extra.status).toBe(400);
    expect(await body(extra)).toEqual({
      error: "Invalid input for get_profile. It takes no parameters.",
    });
    expect(tools.calls).toEqual([]);
  });

  it("never echoes the caller's keys or values in an invalid input's error", async () => {
    const hostile = "<script>alert(1)</script>";
    for (const query of [
      { [hostile]: "1" },
      { kind: "project", slug: "fictional-route-planner", [hostile]: hostile },
      { kind: hostile, slug: hostile },
    ]) {
      const response = await toolResponse("get_case_study", params(query), readers());
      expect(response.status).toBe(400);
      const text = await response.text();
      expect(text).not.toContain("script");
      expect(text).not.toContain("alert");
    }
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
