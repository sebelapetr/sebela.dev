import { describe, expect, it } from "vitest";

import {
  createApiClient,
  type Exploration,
  type Person,
  type Project,
  type Service,
} from "@sebela/api-client";

import { loadServices } from "./load-services";

const BASE = "https://api.example.test";
const STAMP = "2026-01-01T00:00:00.000Z";

function person(overrides: Partial<Person> = {}): Person {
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
    ...overrides,
  };
}

function service(slug: string): Service {
  return {
    id: "5d6e7f80-9a1b-4c2d-8e3f-4a5b6c7d8e9f",
    slug,
    name: `Fictional ${slug}`,
    summary: "Made up.",
    audience: "Fictional firms.",
    deliverable: "A fictional result.",
    position: 0,
    evidence: [{ kind: "link", label: "Experience", path: "/experience" }],
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

function project(slug: string, withCaseStudy: boolean): Project {
  return {
    id: "2e4f6a8c-0b1d-4e3f-8a5c-7e9b1d3f5a70",
    slug,
    experience: "fictional-role",
    name: `Project ${slug}`,
    summary: "Made up.",
    problem: "A fictional problem.",
    workDone: "Fictional work.",
    result: "A fictional result.",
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
    caseStudy: withCaseStudy
      ? {
          id: "4d5e6f7a-8b9c-4d0e-9f2a-3b4c5d6e7f80",
          project: slug,
          role: "Lead engineer",
          blocks: [{ type: "markdown", props: { text: "A fictional story." } }],
          createdAt: STAMP,
          updatedAt: STAMP,
        }
      : null,
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

function exploration(slug: string, withCaseStudy: boolean): Exploration {
  return {
    id: "0a5b7c9d-1e3f-4a6b-8c4d-5e7f9a1b3c65",
    slug,
    name: `Exploration ${slug}`,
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
    caseStudy: withCaseStudy
      ? {
          id: "5e6f7a8b-9c0d-4e1f-8a3b-4c5d6e7f8091",
          exploration: slug,
          role: "Sole builder",
          blocks: [{ type: "markdown", props: { text: "A fictional exploration story." } }],
          createdAt: STAMP,
          updatedAt: STAMP,
        }
      : null,
    topics: [],
    createdAt: STAMP,
    updatedAt: STAMP,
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

/** The work lists, without any case study unless a test says otherwise. */
const workRoutes: Record<string, Route> = {
  "/v1/projects": () => json([]),
  "/v1/explorations": () => json([]),
};

function clientWith(routes: Record<string, Route>) {
  const requests: Request[] = [];
  const client = createApiClient({
    baseUrl: BASE,
    fetch: async (request) => {
      requests.push(request);
      const path = new URL(request.url).pathname;
      const route = routes[path] ?? workRoutes[path];
      if (!route) throw new Error(`unexpected request to ${path}`);
      return route(request);
    },
  });
  return { client, requests };
}

/**
 * Requests the API never answers, held here: otherwise nothing but their own abort listeners
 * reaches them, and garbage collection may drop them before their deadline aborts them.
 */
const hanging = new Set<Request>();

describe("loadServices", () => {
  it("returns the services in the API's order with the person's services prose", async () => {
    const services = [service("automation"), service("software"), service("ai")];
    const steps = [
      { title: "Understand the problem", description: "A short **call**." },
      { title: "Build in small steps", description: "Increments." },
    ];
    const { client } = clientWith({
      "/v1/person": () =>
        json(
          person({
            servicesIntro: "Robin connects *fictional* systems.",
            collaborationSteps: steps,
            servicesNote: "Software is long-standing practice; AI is newer.",
          }),
        ),
      "/v1/services": () => json(services),
    });

    expect(await loadServices(client)).toEqual({
      status: "ready",
      content: {
        name: "Robin Example",
        headline: "Fictional engineer for tests",
        intro: "Robin connects *fictional* systems.",
        services,
        collaborationSteps: steps,
        note: "Software is long-standing practice; AI is newer.",
        caseStudies: [],
      },
    });
  });

  it("is ready without services and without any services prose", async () => {
    const { client } = clientWith({
      "/v1/person": () => json(person()),
      "/v1/services": () => json([]),
    });

    expect(await loadServices(client)).toEqual({
      status: "ready",
      content: {
        name: "Robin Example",
        headline: "Fictional engineer for tests",
        intro: null,
        services: [],
        collaborationSteps: [],
        note: null,
        caseStudies: [],
      },
    });
  });

  it("reads only public routes, without credentials and without a cache", async () => {
    const { client, requests } = clientWith({
      "/v1/person": () => json(person()),
      "/v1/services": () => json([]),
    });

    await loadServices(client);

    expect(
      requests.map((request) => [request.method, new URL(request.url).pathname]).sort(),
    ).toEqual([
      ["GET", "/v1/explorations"],
      ["GET", "/v1/person"],
      ["GET", "/v1/projects"],
      ["GET", "/v1/services"],
    ]);
    for (const request of requests) {
      expect(request.headers.get("Authorization")).toBeNull();
      expect(request.cache).toBe("no-store");
    }
  });

  it("names the projects and explorations that have a case study, projects first", async () => {
    const { client } = clientWith({
      "/v1/person": () => json(person()),
      "/v1/services": () => json([]),
      "/v1/projects": () =>
        json([project("route-planner", true), project("records-export", false)]),
      "/v1/explorations": () =>
        json([exploration("answer-checker", false), exploration("chunk-comparison", true)]),
    });

    const result = await loadServices(client);

    expect(result.status).toBe("ready");
    if (result.status !== "ready") return;
    expect(result.content.caseStudies).toEqual([
      { kind: "project", slug: "route-planner" },
      { kind: "exploration", slug: "chunk-comparison" },
    ]);
  });

  it("reports a profile that does not exist yet as missing", async () => {
    const { client } = clientWith({
      "/v1/person": () => apiError("not_found", 404),
      "/v1/services": () => json([]),
    });

    expect(await loadServices(client)).toEqual({ status: "missing" });
  });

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

  it.each(failures)("is unavailable when the person route %s", async (_label, route) => {
    const { client } = clientWith({
      "/v1/person": route,
      "/v1/services": () => json([service("a")]),
    });

    expect(await loadServices(client)).toEqual({ status: "unavailable" });
  });

  it.each(failures)(
    "is unavailable, never a page without its services, when the services route %s",
    async (_label, route) => {
      const { client } = clientWith({
        "/v1/person": () => json(person()),
        "/v1/services": route,
      });

      expect(await loadServices(client)).toEqual({ status: "unavailable" });
    },
  );

  it.each(failures)(
    "is unavailable, never evidence without its case studies, when the projects route %s",
    async (_label, route) => {
      const { client } = clientWith({
        "/v1/person": () => json(person()),
        "/v1/services": () => json([service("a")]),
        "/v1/projects": route,
      });

      expect(await loadServices(client)).toEqual({ status: "unavailable" });
    },
  );

  it.each(failures)(
    "is unavailable, never evidence without its case studies, when the explorations route %s",
    async (_label, route) => {
      const { client } = clientWith({
        "/v1/person": () => json(person()),
        "/v1/services": () => json([service("a")]),
        "/v1/explorations": route,
      });

      expect(await loadServices(client)).toEqual({ status: "unavailable" });
    },
  );

  it("gives up on an API that does not answer in time", async () => {
    const hang: Route = (request) =>
      new Promise<Response>((_resolve, reject) => {
        hanging.add(request);
        request.signal.addEventListener("abort", () => {
          hanging.delete(request);
          reject(request.signal.reason as Error);
        });
      });
    const { client } = clientWith({
      "/v1/person": hang,
      "/v1/services": hang,
      "/v1/projects": hang,
      "/v1/explorations": hang,
    });

    expect(await loadServices(client, { timeoutMs: 20 })).toEqual({ status: "unavailable" });
  });
});
