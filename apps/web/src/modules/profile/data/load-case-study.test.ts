import { describe, expect, it } from "vitest";

import {
  createApiClient,
  type CaseStudy,
  type Exploration,
  type ExplorationCaseStudy,
  type Media,
  type Person,
  type Project,
} from "@sebela/api-client";

import { loadCaseStudy } from "./load-case-study";

const BASE = "https://api.example.test";
const STAMP = "2026-01-01T00:00:00.000Z";
const OPTIONS = { mediaBaseUrl: "https://media.example.test/files/test" };

const LIGHT_ID = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
const DARK_ID = "2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e";
const BROKEN_ID = "3c4d5e6f-7a8b-4c9d-8e1f-2a3b4c5d6e7f";

function person(): Person {
  return {
    id: "0b6f4f43-61a4-4c1e-8f0e-6f1c1c5d2a10",
    name: "Robin Example",
    headline: "Fictional engineer for tests",
    shortBio: "Robin is **made up** for the tests.",
    longBio: null,
    location: null,
    email: null,
    links: [],
    availability: null,
    careerStartedOn: null,
    servicesIntro: null,
    collaborationSteps: [],
    servicesNote: null,
    experienceSummary: null,
    assistantEvidence: null,
    focusAreas: [],
    alternateNames: [],
    searchTitle: null,
    searchDescription: null,
    photoId: null,
    cvPdfId: null,
    cvShowLogos: false,
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

function media(id: string, file: string): Media {
  return {
    id,
    key: `test/${file}`,
    mediaType: "image/png",
    byteSize: 1234,
    width: 1200,
    height: 800,
    altText: "The media's own alt text.",
    url: `https://media.example.test/files/test/${file}`,
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

function projectCaseStudy(overrides: Partial<CaseStudy> = {}): CaseStudy {
  return {
    id: "4d5e6f7a-8b9c-4d0e-9f2a-3b4c5d6e7f80",
    project: "fictional-route-planner",
    role: "Lead engineer",
    blocks: [
      { type: "markdown", props: { text: "## Context\n\nA fictional story." } },
      {
        type: "figure",
        props: {
          imageId: LIGHT_ID,
          imageDarkId: DARK_ID,
          alt: "A map of fictional routes.",
          caption: "The routes after the change.",
        },
      },
    ],
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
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
    caseStudy: projectCaseStudy(),
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

function explorationCaseStudy(): ExplorationCaseStudy {
  return {
    id: "5e6f7a8b-9c0d-4e1f-8a3b-4c5d6e7f8091",
    exploration: "fictional-exploration",
    role: "Sole builder",
    blocks: [{ type: "markdown", props: { text: "A fictional exploration story." } }],
    createdAt: STAMP,
    updatedAt: STAMP,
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
    caseStudy: explorationCaseStudy(),
    topics: [],
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function apiError(code: string, status: number): Response {
  return json({ error: { code, message: "A fictional failure." } }, status);
}

type Route = (request: Request) => Response | Promise<Response>;

const PROJECT_PATH = "/v1/projects/fictional-route-planner";
const EXPLORATION_PATH = "/v1/explorations/fictional-exploration";

const mediaRoutes: Record<string, Route> = {
  [`/v1/media/${LIGHT_ID}`]: () => json(media(LIGHT_ID, "route-map.png")),
  [`/v1/media/${DARK_ID}`]: () => json(media(DARK_ID, "route-map-dark.png")),
  [`/v1/media/${BROKEN_ID}`]: () => apiError("not_found", 404),
};

function clientWith(routes: Record<string, Route>) {
  const requests: Request[] = [];
  const client = createApiClient({
    baseUrl: BASE,
    fetch: async (request) => {
      requests.push(request);
      const path = new URL(request.url).pathname;
      const route = routes[path] ?? mediaRoutes[path];
      if (!route) throw new Error(`unexpected request to ${path}`);
      return route(request);
    },
  });
  return { client, requests };
}

const failures: [string, Route][] = [
  ["fails", () => apiError("internal_error", 500)],
  ["is rate limited", () => apiError("rate_limited", 429)],
  ["answers through a failing proxy", () => new Response("Bad gateway", { status: 502 })],
  [
    "cannot be reached",
    () => {
      throw new TypeError("fetch failed");
    },
  ],
];

describe("loadCaseStudy", () => {
  it("reads a project's case study with its figures' images as the site's own", async () => {
    const { client, requests } = clientWith({
      "/v1/person": () => json(person()),
      [PROJECT_PATH]: () => json(project()),
    });

    const result = await loadCaseStudy(
      client,
      { kind: "project", slug: "fictional-route-planner" },
      OPTIONS,
    );

    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.content.name).toBe("Robin Example");
    expect(result.content.headline).toBe("Fictional engineer for tests");
    expect(result.content.record.kind).toBe("project");
    expect(result.content.record.name).toBe("Route planner");
    expect(result.content.caseStudy.role).toBe("Lead engineer");
    expect(result.content.caseStudy.blocks).toEqual([
      { type: "markdown", props: { text: "## Context\n\nA fictional story." } },
      {
        type: "figure",
        props: {
          image: {
            url: "/media/route-map.png",
            altText: "The media's own alt text.",
            width: 1200,
            height: 800,
          },
          imageDark: {
            url: "/media/route-map-dark.png",
            altText: "The media's own alt text.",
            width: 1200,
            height: 800,
          },
          alt: "A map of fictional routes.",
          caption: "The routes after the change.",
        },
      },
    ]);
    for (const request of requests) {
      expect(request.headers.get("Authorization")).toBeNull();
      expect(request.cache).toBe("no-store");
    }
  });

  it("reads an exploration's case study", async () => {
    const { client } = clientWith({
      "/v1/person": () => json(person()),
      [EXPLORATION_PATH]: () => json(exploration()),
    });

    const result = await loadCaseStudy(
      client,
      { kind: "exploration", slug: "fictional-exploration" },
      OPTIONS,
    );

    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.content.record.kind).toBe("exploration");
    expect(result.content.record.name).toBe("Fictional exploration");
    expect(result.content.caseStudy.role).toBe("Sole builder");
    expect(result.content.caseStudy.blocks).toEqual([
      { type: "markdown", props: { text: "A fictional exploration story." } },
    ]);
  });

  it("leaves out a figure whose image cannot be shown and keeps one without its dark variant", async () => {
    const { client } = clientWith({
      "/v1/person": () => json(person()),
      [PROJECT_PATH]: () =>
        json(
          project({
            caseStudy: projectCaseStudy({
              blocks: [
                {
                  type: "figure",
                  props: { imageId: BROKEN_ID, imageDarkId: null, alt: "Lost", caption: "x" },
                },
                { type: "markdown", props: { text: "Between the figures." } },
                {
                  type: "figure",
                  props: { imageId: LIGHT_ID, imageDarkId: BROKEN_ID, alt: "Half", caption: "y" },
                },
              ],
            }),
          }),
        ),
    });

    const result = await loadCaseStudy(
      client,
      { kind: "project", slug: "fictional-route-planner" },
      OPTIONS,
    );

    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.content.caseStudy).toMatchObject({
      blocks: [
        { type: "markdown", props: { text: "Between the figures." } },
        { type: "figure", props: { alt: "Half", imageDark: null } },
      ],
    });
  });

  it("reads a gallery's images as the site's own, with each item's alt text and caption", async () => {
    const { client } = clientWith({
      "/v1/person": () => json(person()),
      [PROJECT_PATH]: () =>
        json(
          project({
            caseStudy: projectCaseStudy({
              blocks: [
                {
                  type: "gallery",
                  props: {
                    heading: "The screens",
                    layout: "row",
                    items: [
                      {
                        imageId: LIGHT_ID,
                        imageDarkId: DARK_ID,
                        alt: "The fictional map.",
                        caption: "The map.",
                      },
                      { imageId: DARK_ID, imageDarkId: null, alt: "The fictional dark map." },
                    ],
                  },
                },
              ],
            }),
          }),
        ),
    });

    const result = await loadCaseStudy(
      client,
      { kind: "project", slug: "fictional-route-planner" },
      OPTIONS,
    );

    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    const light = {
      url: "/media/route-map.png",
      altText: "The media's own alt text.",
      width: 1200,
      height: 800,
    };
    const dark = { ...light, url: "/media/route-map-dark.png" };
    expect(result.content.caseStudy.blocks).toEqual([
      {
        type: "gallery",
        props: {
          heading: "The screens",
          layout: "row",
          items: [
            { image: light, imageDark: dark, alt: "The fictional map.", caption: "The map." },
            { image: dark, imageDark: null, alt: "The fictional dark map." },
          ],
        },
      },
    ]);
  });

  it("leaves out gallery items that cannot be shown, and a gallery with none left", async () => {
    const { client } = clientWith({
      "/v1/person": () => json(person()),
      [PROJECT_PATH]: () =>
        json(
          project({
            caseStudy: projectCaseStudy({
              blocks: [
                {
                  type: "gallery",
                  props: {
                    layout: "grid",
                    items: [
                      { imageId: BROKEN_ID, imageDarkId: null, alt: "Lost" },
                      { imageId: LIGHT_ID, imageDarkId: BROKEN_ID, alt: "Half" },
                    ],
                  },
                },
                {
                  type: "gallery",
                  props: {
                    layout: "grid",
                    items: [
                      { imageId: BROKEN_ID, imageDarkId: null, alt: "Gone" },
                      { imageId: BROKEN_ID, imageDarkId: LIGHT_ID, alt: "Gone too" },
                    ],
                  },
                },
              ],
            }),
          }),
        ),
    });

    const result = await loadCaseStudy(
      client,
      { kind: "project", slug: "fictional-route-planner" },
      OPTIONS,
    );

    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.content.caseStudy.blocks).toMatchObject([
      { type: "gallery", props: { items: [{ alt: "Half", imageDark: null }] } },
    ]);
  });

  it("is missing for a record without a case study", async () => {
    const { client } = clientWith({
      "/v1/person": () => json(person()),
      [PROJECT_PATH]: () => json(project({ caseStudy: null })),
    });

    expect(
      await loadCaseStudy(client, { kind: "project", slug: "fictional-route-planner" }, OPTIONS),
    ).toEqual({ status: "missing" });
  });

  it.each([
    ["does not exist", 404, "not_found"],
    ["is not a slug", 400, "validation_failed"],
  ])("is missing when the record %s", async (_case, status, code) => {
    const { client } = clientWith({
      "/v1/person": () => json(person()),
      [EXPLORATION_PATH]: () => apiError(code, status),
    });

    expect(
      await loadCaseStudy(client, { kind: "exploration", slug: "fictional-exploration" }, OPTIONS),
    ).toEqual({ status: "missing" });
  });

  it("is missing while no person exists", async () => {
    const { client } = clientWith({
      "/v1/person": () => apiError("not_found", 404),
      [PROJECT_PATH]: () => json(project()),
    });

    expect(
      await loadCaseStudy(client, { kind: "project", slug: "fictional-route-planner" }, OPTIONS),
    ).toEqual({ status: "missing" });
  });

  it.each(failures)("is unavailable when the record read %s", async (_case, route) => {
    const { client } = clientWith({ "/v1/person": () => json(person()), [PROJECT_PATH]: route });

    expect(
      await loadCaseStudy(client, { kind: "project", slug: "fictional-route-planner" }, OPTIONS),
    ).toEqual({ status: "unavailable" });
  });

  it.each(failures)("is unavailable when the person read %s", async (_case, route) => {
    const { client } = clientWith({ "/v1/person": route, [PROJECT_PATH]: () => json(project()) });

    expect(
      await loadCaseStudy(client, { kind: "project", slug: "fictional-route-planner" }, OPTIONS),
    ).toEqual({ status: "unavailable" });
  });
  describe("the cover", () => {
    const image = (file: string) => ({
      url: `/media/${file}`,
      altText: "The media's own alt text.",
      width: 1200,
      height: 800,
    });

    it("reads a project's cover with its dark variant", async () => {
      const { client } = clientWith({
        "/v1/person": () => json(person()),
        [PROJECT_PATH]: () => json(project({ coverId: LIGHT_ID, coverDarkId: DARK_ID })),
      });

      const result = await loadCaseStudy(
        client,
        { kind: "project", slug: "fictional-route-planner" },
        OPTIONS,
      );

      expect(result.status === "ready" && result.content.cover).toEqual({
        image: image("route-map.png"),
        imageDark: image("route-map-dark.png"),
      });
    });

    it("reads an exploration's cover", async () => {
      const { client } = clientWith({
        "/v1/person": () => json(person()),
        [EXPLORATION_PATH]: () => json(exploration({ coverId: LIGHT_ID })),
      });

      const result = await loadCaseStudy(
        client,
        { kind: "exploration", slug: "fictional-exploration" },
        OPTIONS,
      );

      expect(result.status === "ready" && result.content.cover).toEqual({
        image: image("route-map.png"),
        imageDark: null,
      });
    });

    it("is absent without a cover, and a dark variant alone is never read", async () => {
      // An id of its own: the case study's figure reads DARK_ID.
      const lonelyDarkId = "5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b";
      const { client, requests } = clientWith({
        "/v1/person": () => json(person()),
        [PROJECT_PATH]: () => json(project({ coverDarkId: lonelyDarkId })),
      });

      const result = await loadCaseStudy(
        client,
        { kind: "project", slug: "fictional-route-planner" },
        OPTIONS,
      );

      expect(result.status === "ready" && result.content.cover).toBeNull();
      expect(requests.map((request) => new URL(request.url).pathname)).not.toContain(
        `/v1/media/${lonelyDarkId}`,
      );
    });

    it("is absent when the cover cannot be shown, and the page stays ready", async () => {
      const { client } = clientWith({
        "/v1/person": () => json(person()),
        [PROJECT_PATH]: () => json(project({ coverId: BROKEN_ID, coverDarkId: DARK_ID })),
      });

      const result = await loadCaseStudy(
        client,
        { kind: "project", slug: "fictional-route-planner" },
        OPTIONS,
      );

      expect(result.status).toBe("ready");
      expect(result.status === "ready" && result.content.cover).toBeNull();
    });

    it("shows the cover in both themes when its dark variant cannot be shown", async () => {
      const { client } = clientWith({
        "/v1/person": () => json(person()),
        [PROJECT_PATH]: () => json(project({ coverId: LIGHT_ID, coverDarkId: BROKEN_ID })),
      });

      const result = await loadCaseStudy(
        client,
        { kind: "project", slug: "fictional-route-planner" },
        OPTIONS,
      );

      expect(result.status === "ready" && result.content.cover).toEqual({
        image: image("route-map.png"),
        imageDark: null,
      });
    });
  });
});
