import { expect, test } from "@playwright/test";

import { startApi, startWebsite, type Started } from "./stack";

// The Agentic Resource Discovery manifest (src/modules/ard): both well-known addresses answer with
// the same ARD document on the canonical origin, and every page points at it, under the relations
// `ai-catalog` and `ard`, in its head and in an HTTP Link header. The canonical origin is a placeholder no test resolves.
const SITE = "https://site.example.test";
const MEDIA_TYPE = "application/ai-catalog+json";
// Both relation names a page points at the manifest with, each to its own well-known address.
const RELATIONS = [
  ["ai-catalog", "/.well-known/ai-catalog.json"],
  ["ard", "/.well-known/ard.json"],
] as const;
const rule = "public, max-age=0, s-maxage=60, stale-while-revalidate=60, stale-if-error=86400";

interface Manifest {
  readonly specVersion: string;
  readonly entries: readonly {
    readonly identifier: string;
    readonly url: string;
    readonly type: string;
  }[];
}

test.describe("the ARD manifest", () => {
  let api: Started;
  let website: Started;

  test.beforeAll(async () => {
    api = await startApi("with-experience");
    website = await startWebsite(api.url, { siteOrigin: SITE });
  });

  test.afterAll(async () => {
    await website.stop();
    await api.stop();
  });

  test("both well-known addresses answer with the same manifest on the canonical origin", async ({
    request,
  }) => {
    const bodies: string[] = [];
    for (const path of ["/.well-known/ard.json", "/.well-known/ai-catalog.json"]) {
      const response = await request.get(`${website.url}${path}`);
      expect(response.status(), path).toBe(200);
      expect(response.headers()["content-type"], path).toBe(MEDIA_TYPE);
      expect(response.headers()["cache-control"], path).toBe(rule);
      bodies.push(await response.text());
    }
    expect(bodies[1]).toBe(bodies[0]);

    const manifest = JSON.parse(bodies[0] ?? "") as Manifest;
    expect(manifest.specVersion).toBe("1.0");
    expect(manifest.entries.map((entry) => entry.url)).toEqual([
      `${SITE}/`,
      `${SITE}/llms.txt`,
      `${SITE}/sitemap.xml`,
    ]);
    expect(manifest.entries.map((entry) => entry.identifier)).toEqual([
      "urn:air:site.example.test:website",
      "urn:air:site.example.test:llms-txt",
      "urn:air:site.example.test:sitemap",
    ]);
  });

  test("every page points at the manifest in its head and in a Link header", async ({ page }) => {
    for (const path of ["/", "/experience"]) {
      const response = await page.goto(`${website.url}${path}`);
      expect(response?.status(), path).toBe(200);
      const link = (await response?.headerValue("link")) ?? "";
      for (const [rel, href] of RELATIONS) {
        expect(link, `${path} ${rel}`).toContain(`<${href}>; rel="${rel}"; type="${MEDIA_TYPE}"`);
        const head = page.locator(`head link[rel="${rel}"]`);
        await expect(head, `${path} ${rel}`).toHaveAttribute("href", href);
        await expect(head, `${path} ${rel}`).toHaveAttribute("type", MEDIA_TYPE);
      }
    }
  });
});

// With WEB_PUBLIC_MCP_URL set, the manifest lists the public MCP server at that address, on its
// own origin; without it (above) the manifest lists no MCP entry. The address is a placeholder no
// test resolves.
test.describe("the ARD manifest with the public MCP server configured", () => {
  const MCP_ENDPOINT = "https://mcp.example.test/mcp";
  let api: Started;
  let website: Started;

  test.beforeAll(async () => {
    api = await startApi("with-experience");
    website = await startWebsite(api.url, { siteOrigin: SITE, publicMcpUrl: MCP_ENDPOINT });
  });

  test.afterAll(async () => {
    await website.stop();
    await api.stop();
  });

  test("lists the MCP server at the configured endpoint after the site's own entries", async ({
    request,
  }) => {
    const bodies: string[] = [];
    for (const path of ["/.well-known/ard.json", "/.well-known/ai-catalog.json"]) {
      const response = await request.get(`${website.url}${path}`);
      expect(response.status(), path).toBe(200);
      bodies.push(await response.text());
    }
    expect(bodies[1]).toBe(bodies[0]);

    const manifest = JSON.parse(bodies[0] ?? "") as Manifest;
    expect(
      manifest.entries.map(({ identifier, url, type }) => ({ identifier, url, type })),
    ).toEqual([
      { identifier: "urn:air:site.example.test:website", url: `${SITE}/`, type: "text/html" },
      {
        identifier: "urn:air:site.example.test:llms-txt",
        url: `${SITE}/llms.txt`,
        type: "text/plain",
      },
      {
        identifier: "urn:air:site.example.test:sitemap",
        url: `${SITE}/sitemap.xml`,
        type: "application/xml",
      },
      { identifier: "urn:air:site.example.test:mcp", url: MCP_ENDPOINT, type: "application/json" },
    ]);
  });
});
