import { describe, expect, it } from "vitest";

import { createApiClient, type Page } from "@sebela/api-client";

import { footerPages, loadContentPage, loadPageList } from "./load-pages";

const BASE = "https://api.example.test";
const STAMP = "2026-01-01T00:00:00.000Z";

function page(overrides: Partial<Page> = {}): Page {
  return {
    id: "6a1d5c2e-3b4f-4c7d-9e8f-0a1b2c3d4e5f",
    slug: "colophon",
    title: "Colophon",
    body: "## How this site is made\n\nA fictional page for tests.",
    inFooter: true,
    createdAt: STAMP,
    updatedAt: "2026-11-30T23:30:00.000Z",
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

function clientWith(routes: Record<string, Route>) {
  const requests: Request[] = [];
  const client = createApiClient({
    baseUrl: BASE,
    fetch: async (request) => {
      requests.push(request);
      const path = new URL(request.url).pathname;
      const route = routes[path];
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

/**
 * Requests the API never answers, held here: otherwise nothing but their own abort listeners
 * reaches them, and garbage collection may drop them before their deadline aborts them.
 */
const hanging = new Set<Request>();

const hang: Route = (request) =>
  new Promise<Response>((_resolve, reject) => {
    hanging.add(request);
    request.signal.addEventListener("abort", () => {
      hanging.delete(request);
      reject(request.signal.reason as Error);
    });
  });

describe("loadContentPage", () => {
  it("returns the page's slug, title, body and last change, reading only that page", async () => {
    const { client, requests } = clientWith({ "/v1/pages/colophon": () => json(page()) });

    expect(await loadContentPage(client, "colophon")).toEqual({
      status: "ready",
      page: {
        slug: "colophon",
        title: "Colophon",
        body: "## How this site is made\n\nA fictional page for tests.",
        updatedAt: "2026-11-30T23:30:00.000Z",
      },
    });
    expect(requests.map((request) => `${request.method} ${new URL(request.url).pathname}`)).toEqual(
      ["GET /v1/pages/colophon"],
    );
  });

  it("serves a page whether or not the footer links to it", async () => {
    const { client } = clientWith({
      "/v1/pages/imprint": () => json(page({ slug: "imprint", title: "Imprint", inFooter: false })),
    });

    expect(await loadContentPage(client, "imprint")).toMatchObject({
      status: "ready",
      page: { slug: "imprint", title: "Imprint" },
    });
  });

  it("reads only a public route, without credentials and without a cache", async () => {
    const { client, requests } = clientWith({ "/v1/pages/colophon": () => json(page()) });

    await loadContentPage(client, "colophon");

    for (const request of requests) {
      expect(request.headers.get("Authorization")).toBeNull();
      expect(request.cache).toBe("no-store");
    }
  });

  it("reports a page that does not exist as missing", async () => {
    const { client } = clientWith({ "/v1/pages/unknown": () => apiError("not_found", 404) });

    expect(await loadContentPage(client, "unknown")).toEqual({ status: "missing" });
  });

  it("reports an address the API refuses as a slug as missing", async () => {
    const { client } = clientWith({ "/v1/pages/x0": () => apiError("validation_failed", 400) });

    expect(await loadContentPage(client, "x0")).toEqual({ status: "missing" });
  });

  it("reports an address that is not a slug as missing, without asking the API", async () => {
    const { client, requests } = clientWith({});

    for (const address of ["Not-A-Slug", "a..b", "-leading", "trailing-", "a b", "ä"]) {
      expect(await loadContentPage(client, address)).toEqual({ status: "missing" });
    }
    expect(requests).toEqual([]);
  });

  it.each(failures)("is unavailable when the page route %s", async (_label, route) => {
    const { client } = clientWith({ "/v1/pages/colophon": route });

    expect(await loadContentPage(client, "colophon")).toEqual({ status: "unavailable" });
  });

  it("gives up on an API that does not answer in time", async () => {
    const { client } = clientWith({ "/v1/pages/colophon": hang });

    expect(await loadContentPage(client, "colophon", { timeoutMs: 20 })).toEqual({
      status: "unavailable",
    });
  });
});

describe("loadPageList", () => {
  it("returns every page's slug, title, footer flag and last change in the API's order", async () => {
    const { client } = clientWith({
      "/v1/pages": () =>
        json([
          page({ slug: "colophon", title: "Colophon" }),
          page({
            slug: "imprint",
            title: "Imprint",
            inFooter: false,
            updatedAt: "2026-10-01T08:00:00.000Z",
          }),
        ]),
    });

    expect(await loadPageList(client)).toEqual({
      status: "ready",
      pages: [
        {
          slug: "colophon",
          title: "Colophon",
          inFooter: true,
          updatedAt: "2026-11-30T23:30:00.000Z",
        },
        {
          slug: "imprint",
          title: "Imprint",
          inFooter: false,
          updatedAt: "2026-10-01T08:00:00.000Z",
        },
      ],
    });
  });

  it("returns no pages when none exists", async () => {
    const { client } = clientWith({ "/v1/pages": () => json([]) });

    expect(await loadPageList(client)).toEqual({ status: "ready", pages: [] });
  });

  it.each(failures)("is unavailable when the list route %s", async (_label, route) => {
    const { client } = clientWith({ "/v1/pages": route });

    expect(await loadPageList(client)).toEqual({ status: "unavailable" });
  });

  it("is unavailable when the list route answers not found", async () => {
    const { client } = clientWith({ "/v1/pages": () => apiError("not_found", 404) });

    expect(await loadPageList(client)).toEqual({ status: "unavailable" });
  });

  it("gives up on an API that does not answer in time", async () => {
    const { client } = clientWith({ "/v1/pages": hang });

    expect(await loadPageList(client, { timeoutMs: 20 })).toEqual({ status: "unavailable" });
  });
});

describe("footerPages", () => {
  it("links only the pages marked for the footer, by title, in the API's order", () => {
    expect(
      footerPages({
        status: "ready",
        pages: [
          {
            slug: "about-this-site",
            title: "About this site",
            inFooter: true,
            updatedAt: "2026-11-30T23:30:00.000Z",
          },
          {
            slug: "colophon",
            title: "Colophon",
            inFooter: false,
            updatedAt: "2026-11-30T23:30:00.000Z",
          },
          {
            slug: "imprint",
            title: "Imprint",
            inFooter: true,
            updatedAt: "2026-11-30T23:30:00.000Z",
          },
        ],
      }),
    ).toEqual([
      { title: "About this site", href: "/about-this-site" },
      { title: "Imprint", href: "/imprint" },
    ]);
  });

  it("links nothing when no page is marked or none exists", () => {
    expect(
      footerPages({
        status: "ready",
        pages: [
          {
            slug: "colophon",
            title: "Colophon",
            inFooter: false,
            updatedAt: "2026-11-30T23:30:00.000Z",
          },
        ],
      }),
    ).toEqual([]);
    expect(footerPages({ status: "ready", pages: [] })).toEqual([]);
  });

  it("links nothing when the list cannot be read", () => {
    expect(footerPages({ status: "unavailable" })).toEqual([]);
  });
});
