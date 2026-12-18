import { describe, expect, it } from "vitest";

import {
  createApiClient,
  type Cv,
  type Education,
  type Experience,
  type Media,
  type Person,
  type Topic,
} from "@sebela/api-client";

import { loadCv } from "./load-cv";

const BASE = "https://api.example.test";
const STAMP = "2026-01-01T00:00:00.000Z";
const PDF_ID = "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d";
/** The configured media folder the fixtures' addresses are in. */
const OPTIONS = { mediaBaseUrl: "https://media.example.test/files/test" };
const ORG_LOGO_ID = "7d2c4e6f-8a1b-4c3d-9e5f-0a1b2c3d4e5f";
const ORG_DARK_ID = "1e2d3c4b-5a69-4788-8a9b-0c1d2e3f4a5b";
const SCHOOL_LOGO_ID = "5c4b3a29-1807-4f6e-9d5c-4b3a29180716";
const SCHOOL_DARK_ID = "2f3e4d5c-6b7a-4891-a0b1-c2d3e4f5a6b7";
const PHOTO_ID = "4e5f6a7b-8c9d-4e0f-a1b2-c3d4e5f6a7b8";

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
    cvPdfId: PDF_ID,
    cvShowLogos: false,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

function pdf(overrides: Partial<Media> = {}): Media {
  return {
    id: PDF_ID,
    key: "test/cv.pdf",
    mediaType: "application/pdf",
    byteSize: 831,
    width: null,
    height: null,
    altText: null,
    url: "https://api.example.test/v1/media/files/test/cv.pdf",
    createdAt: "2026-03-14T09:30:00.000Z",
    updatedAt: "2026-03-14T09:30:00.000Z",
    ...overrides,
  };
}

function cv(overrides: Partial<Cv> = {}): Cv {
  return {
    person: person(),
    experiences: [],
    technologies: { primary: { core: [], aiEngineeringFocus: [] }, secondary: [] },
    education: [],
    explorations: [],
    cvPdf: pdf(),
    ...overrides,
  };
}

function topic(slug: string, group: Topic["group"], position: number): Topic {
  return {
    id: "5c6d7e8f-9a0b-4c1d-8e2f-3a4b5c6d7e8f",
    slug,
    name: `Fictional ${slug}`,
    position,
    group,
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

function experience(slug: string, logoId: string | null, logoDarkId: string | null): Experience {
  return {
    id: "6a1f3c2e-0b4d-4e7a-9c11-2f8d5b6e7a01",
    slug,
    title: "Engineer",
    kind: "main_job",
    startedOn: "2020-01-01",
    endedOn: null,
    summary: "Fictional.",
    responsibilities: [],
    inCv: true,
    organization: {
      id: "3c9e1b7a-5d2f-4a6b-8e0c-1f2a3b4c5d60",
      slug: `org-${slug}`,
      name: "Fictional Org",
      website: null,
      description: null,
      logoId,
      logoDarkId,
      createdAt: STAMP,
      updatedAt: STAMP,
    },
    technologies: [],
    projects: [],
    testimonials: [],
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

function education(slug: string, logoId: string | null, logoDarkId: string | null): Education {
  return {
    id: "2c3d4e5f-6a7b-4c8d-9e0f-1a2b3c4d5e6f",
    slug,
    kind: "school",
    title: "Fictional degree",
    institution: "Fictional University",
    startedOn: "2010-09-01",
    endedOn: "2014-06-30",
    description: null,
    position: 0,
    logoId,
    logoDarkId,
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

function image(id: string, file: string): Media {
  return {
    id,
    key: `test/${file}`,
    mediaType: "image/png",
    byteSize: 321,
    width: 96,
    height: 48,
    altText: `The fictional ${file}.`,
    url: `https://media.example.test/files/test/${file}`,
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

/** A client whose CV route answers with `route` and whose topics route with `topics` (none by default). */
function clientAnswering(
  route: (request: Request) => Response | Promise<Response>,
  topics: (request: Request) => Response | Promise<Response> = () => json([]),
) {
  const requests: Request[] = [];
  const client = createApiClient({
    baseUrl: BASE,
    fetch: async (request) => {
      requests.push(request);
      return new URL(request.url).pathname === "/v1/topics" ? topics(request) : route(request);
    },
  });
  return { client, requests };
}

/**
 * Requests the API never answers, held here: otherwise nothing but their own abort listeners
 * reaches them, and garbage collection may drop them before their deadline aborts them.
 */
const hanging = new Set<Request>();

describe("loadCv", () => {
  it("keeps the assembled CV as the API returns it, with the PDF's upload day", async () => {
    const given = cv({
      person: person({
        location: "Fictional City",
        alternateNames: ["Robin Exämple"],
        email: "robin.example@example.test",
        links: [
          { label: "Code", url: "https://code.example.test/robin" },
          { label: "Unsafe", url: "javascript:alert(1)" },
        ],
      }),
    });
    const engineeringFocus = [topic("api-design", "engineering_focus", 0)];
    const aiEngineeringFocus = [topic("evaluation", "ai_engineering_focus", 2)];
    const { client } = clientAnswering(
      () => json(given),
      () => json([engineeringFocus[0], topic("tool-use", null, 1), ...aiEngineeringFocus]),
    );

    expect(await loadCv(client, OPTIONS)).toEqual({
      status: "ready",
      content: {
        name: "Robin Example",
        headline: "Fictional engineer for tests",
        alternateNames: ["Robin Exämple"],
        location: "Fictional City",
        shortBio: "Robin is **made up** for the tests.",
        contact: {
          email: {
            address: "robin.example@example.test",
            href: "mailto:robin.example@example.test",
          },
          links: [{ label: "Code", url: "https://code.example.test/robin" }],
        },
        experiences: given.experiences,
        technologies: given.technologies,
        education: given.education,
        explorations: given.explorations,
        engineeringFocus,
        aiEngineeringFocus,
        cvPdf: { updatedOn: "2026-03-14" },
        photo: null,
        logos: new Map(),
      },
    });
  });

  it("reads only the public CV and topics routes, without credentials and without a cache", async () => {
    const { client, requests } = clientAnswering(() => json(cv()));

    await loadCv(client, OPTIONS);

    expect(requests.map((request) => [request.method, new URL(request.url).pathname])).toEqual([
      ["GET", "/v1/cv"],
      ["GET", "/v1/topics"],
    ]);
    for (const request of requests) {
      expect(request.headers.get("Authorization")).toBeNull();
      expect(request.cache).toBe("no-store");
    }
  });

  it("has no PDF when the person has none", async () => {
    const { client } = clientAnswering(() =>
      json(cv({ person: person({ cvPdfId: null }), cvPdf: null })),
    );

    const result = await loadCv(client, OPTIONS);
    expect(result.status === "ready" && result.content.cvPdf).toBeNull();
  });

  it("has no PDF when its file has no web address", async () => {
    const { client } = clientAnswering(() => json(cv({ cvPdf: pdf({ url: null }) })));

    const result = await loadCv(client, OPTIONS);
    expect(result.status === "ready" && result.content.cvPdf).toBeNull();
  });

  it("dates the PDF by its upload, never by an edit of the profile", async () => {
    const { client } = clientAnswering(() =>
      json(cv({ person: person({ updatedAt: "2026-11-16T12:00:00.000Z" }) })),
    );

    const result = await loadCv(client, OPTIONS);
    expect(result.status === "ready" && result.content.cvPdf).toEqual({ updatedOn: "2026-03-14" });
  });

  it("reports a profile that does not exist yet as missing", async () => {
    const { client } = clientAnswering(() => apiError("not_found", 404));

    expect(await loadCv(client, OPTIONS)).toEqual({ status: "missing" });
  });

  it.each([
    ["the API fails", () => apiError("internal_error", 500)],
    ["the API is rate limited", () => apiError("rate_limited", 429)],
    ["a proxy answers without the API", () => new Response("Bad gateway", { status: 502 })],
    [
      "the API cannot be reached",
      () => {
        throw new TypeError("fetch failed");
      },
    ],
  ])("reports the content as unavailable when %s", async (_label, route) => {
    const { client } = clientAnswering(route);

    expect(await loadCv(client, OPTIONS)).toEqual({ status: "unavailable" });
  });

  it("reports the content as unavailable when the topics cannot be read", async () => {
    const { client } = clientAnswering(
      () => json(cv()),
      () => apiError("internal_error", 500),
    );

    expect(await loadCv(client, OPTIONS)).toEqual({ status: "unavailable" });
  });

  it("gives up on an API that does not answer in time", async () => {
    const { client } = clientAnswering(
      (request) =>
        new Promise<Response>((_resolve, reject) => {
          hanging.add(request);
          request.signal.addEventListener("abort", () => {
            hanging.delete(request);
            reject(request.signal.reason as Error);
          });
        }),
    );

    expect(await loadCv(client, { ...OPTIONS, timeoutMs: 20 })).toEqual({ status: "unavailable" });
  });

  describe("logos", () => {
    const withLogos = (showLogos: boolean) =>
      cv({
        person: person({ cvShowLogos: showLogos }),
        experiences: [
          experience("current", ORG_LOGO_ID, ORG_DARK_ID),
          experience("older", ORG_LOGO_ID, null),
          experience("plain", null, ORG_DARK_ID),
        ],
        education: [
          education("degree", SCHOOL_LOGO_ID, SCHOOL_DARK_ID),
          education("master", SCHOOL_LOGO_ID, SCHOOL_DARK_ID),
        ],
      });
    const media: Record<string, Media> = {
      [ORG_LOGO_ID]: image(ORG_LOGO_ID, "org.png"),
      [ORG_DARK_ID]: image(ORG_DARK_ID, "org-dark.png"),
      [SCHOOL_LOGO_ID]: image(SCHOOL_LOGO_ID, "school.png"),
      [SCHOOL_DARK_ID]: image(SCHOOL_DARK_ID, "school-dark.png"),
    };
    const answering = (given: Cv, failing: readonly string[] = []) =>
      clientAnswering((request) => {
        const path = new URL(request.url).pathname;
        if (path === "/v1/cv") return json(given);
        const id = path.replace("/v1/media/", "");
        if (failing.includes(id)) return apiError("internal_error", 500);
        const item = media[id];
        return item === undefined ? apiError("not_found", 404) : json(item);
      });
    const paths = (requests: readonly Request[]) =>
      requests.map((request) => new URL(request.url).pathname);

    it("reads no logo while the CV does not show logos", async () => {
      const { client, requests } = answering(withLogos(false));

      const result = await loadCv(client, OPTIONS);

      expect(result.status === "ready" && result.content.logos).toEqual(new Map());
      expect(paths(requests)).toEqual(["/v1/cv", "/v1/topics"]);
    });

    it("reads each organization's and education record's logo once, with its dark-theme variant", async () => {
      const { client, requests } = answering(withLogos(true));

      const result = await loadCv(client, OPTIONS);

      expect(result.status === "ready" && result.content.logos).toEqual(
        new Map([
          [
            ORG_LOGO_ID,
            { url: "/media/org.png", altText: "The fictional org.png.", width: 96, height: 48 },
          ],
          [
            ORG_DARK_ID,
            {
              url: "/media/org-dark.png",
              altText: "The fictional org-dark.png.",
              width: 96,
              height: 48,
            },
          ],
          [
            SCHOOL_LOGO_ID,
            {
              url: "/media/school.png",
              altText: "The fictional school.png.",
              width: 96,
              height: 48,
            },
          ],
          [
            SCHOOL_DARK_ID,
            {
              url: "/media/school-dark.png",
              altText: "The fictional school-dark.png.",
              width: 96,
              height: 48,
            },
          ],
        ]),
      );
      expect(paths(requests)).toEqual([
        "/v1/cv",
        "/v1/topics",
        `/v1/media/${ORG_LOGO_ID}`,
        `/v1/media/${ORG_DARK_ID}`,
        `/v1/media/${SCHOOL_LOGO_ID}`,
        `/v1/media/${SCHOOL_DARK_ID}`,
      ]);
      for (const request of requests) {
        expect(request.headers.get("Authorization")).toBeNull();
        expect(request.cache).toBe("no-store");
      }
    });

    it("leaves out a logo that cannot be read, and keeps the CV", async () => {
      const { client } = answering(withLogos(true), [ORG_LOGO_ID]);

      const result = await loadCv(client, OPTIONS);

      expect(result.status).toBe("ready");
      expect(result.status === "ready" && [...result.content.logos.keys()]).toEqual([
        ORG_DARK_ID,
        SCHOOL_LOGO_ID,
        SCHOOL_DARK_ID,
      ]);
    });
  });
  describe("photo", () => {
    const answering = (photo: Media | "failing" | "missing") =>
      clientAnswering((request) => {
        const path = new URL(request.url).pathname;
        if (path === "/v1/cv") return json(cv({ person: person({ photoId: PHOTO_ID }) }));
        if (photo === "failing") return apiError("internal_error", 500);
        if (photo === "missing") return apiError("not_found", 404);
        return json(photo);
      });

    it("reads the person's photo once through the public media route", async () => {
      const { client, requests } = answering(image(PHOTO_ID, "portrait.jpg"));

      const result = await loadCv(client, OPTIONS);

      expect(result.status === "ready" && result.content.photo).toEqual({
        url: "/media/portrait.jpg",
        altText: "The fictional portrait.jpg.",
        width: 96,
        height: 48,
      });
      expect(requests.map((request) => new URL(request.url).pathname)).toEqual([
        "/v1/cv",
        "/v1/topics",
        `/v1/media/${PHOTO_ID}`,
      ]);
      for (const request of requests) {
        expect(request.headers.get("Authorization")).toBeNull();
        expect(request.cache).toBe("no-store");
      }
    });

    it("has no photo and reads no media when the person has none", async () => {
      const { client, requests } = clientAnswering(() => json(cv()));

      const result = await loadCv(client, OPTIONS);

      expect(result.status === "ready" && result.content.photo).toBeNull();
      expect(requests.map((request) => new URL(request.url).pathname)).toEqual([
        "/v1/cv",
        "/v1/topics",
      ]);
    });

    it.each([
      [
        "is not an image",
        { ...image(PHOTO_ID, "portrait.pdf"), mediaType: "application/pdf" as const },
      ],
      [
        "is not an image file",
        { ...image(PHOTO_ID, "portrait.txt"), mediaType: "image/png" as const },
      ],
      ["has no dimensions", { ...image(PHOTO_ID, "portrait.jpg"), width: null }],
      ["has no web address", { ...image(PHOTO_ID, "portrait.jpg"), url: null }],
      [
        "is outside the media folder",
        { ...image(PHOTO_ID, "portrait.jpg"), url: "https://elsewhere.example.test/portrait.jpg" },
      ],
      ["cannot be read", "failing" as const],
      ["no longer exists", "missing" as const],
    ])("has no photo, and keeps the CV, when the photo %s", async (_label, photo) => {
      const { client } = answering(photo);

      const result = await loadCv(client, OPTIONS);

      expect(result.status).toBe("ready");
      expect(result.status === "ready" && result.content.photo).toBeNull();
    });
  });
});
