// The read-only WebMCP tools (`src/modules/webmcp`) against a real API with the with-experience
// fixture (Casey Morrow, fictional). The CI Chromium has no WebMCP, so a stand-in
// `document.modelContext` records what the site registers; the tools' calls then run for real
// through the website's route `/api/webmcp/<tool>`.
import { expect, test, type Page } from "@playwright/test";

import { startApi, startWebsite, type Started } from "./stack";

interface Recorded {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: unknown;
  readonly annotations: unknown;
  readonly aborted: boolean;
}

declare global {
  interface Window {
    __webmcp?: {
      registered: {
        tool: {
          name: string;
          description: string;
          inputSchema: unknown;
          annotations: unknown;
          execute: (input: Record<string, unknown>) => Promise<unknown>;
        };
        signal: AbortSignal | undefined;
      }[];
    };
  }
}

/** Gives every page of `page` a stand-in model context that records each registration. */
async function standInModelContext(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const record: NonNullable<Window["__webmcp"]> = { registered: [] };
    window.__webmcp = record;
    Object.defineProperty(document, "modelContext", {
      configurable: true,
      value: {
        registerTool(
          tool: NonNullable<Window["__webmcp"]>["registered"][number]["tool"],
          options?: { signal?: AbortSignal },
        ) {
          record.registered.push({ tool, signal: options?.signal });
        },
      },
    });
  });
}

function registered(page: Page): Promise<Recorded[]> {
  return page.evaluate(() =>
    (window.__webmcp?.registered ?? []).map(({ tool, signal }) => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
      annotations: tool.annotations,
      aborted: signal?.aborted ?? false,
    })),
  );
}

/** Calls the registered tool `name` in the page, as an agent would. */
function call(page: Page, name: string, input: Record<string, unknown> = {}) {
  return page.evaluate(
    async ([toolName, toolInput]) => {
      const entry = window.__webmcp?.registered.find(({ tool }) => tool.name === toolName);
      if (entry === undefined) throw new Error(`${toolName} is not registered`);
      try {
        return { output: await entry.tool.execute(toolInput) };
      } catch (error) {
        return { error: error instanceof Error ? error.message : String(error) };
      }
    },
    [name, input] as const,
  );
}

const TOOLS = [
  "get_profile",
  "get_experience",
  "get_services",
  "get_roadmap",
  "list_case_studies",
  "get_case_study",
];

test.describe("the WebMCP tools", () => {
  let api: Started;
  let website: Started;

  test.beforeAll(async () => {
    api = await startApi("with-experience");
    website = await startWebsite(api.url);
  });

  test.afterAll(async () => {
    await website.stop();
    await api.stop();
  });

  test("are registered once, read-only, in a browser with WebMCP", async ({ page }) => {
    await standInModelContext(page);
    await page.goto(website.url);
    await expect.poll(async () => (await registered(page)).length).toBe(TOOLS.length);
    const tools = await registered(page);
    expect(tools.map(({ name }) => name)).toEqual(TOOLS);
    for (const tool of tools) {
      expect(tool.annotations, tool.name).toEqual({ readOnlyHint: true });
      expect(tool.aborted, tool.name).toBe(false);
      expect(tool.inputSchema, tool.name).toMatchObject({
        type: "object",
        additionalProperties: false,
      });
    }

    // A client-side navigation keeps the same registration.
    await page.getByRole("navigation").getByRole("link", { name: "Services" }).first().click();
    await expect(page).toHaveURL(/\/services$/);
    expect(await registered(page)).toEqual(tools);
  });

  test("answer with the public content the pages show", async ({ page }) => {
    await standInModelContext(page);
    await page.goto(website.url);
    await expect.poll(async () => (await registered(page)).length).toBe(TOOLS.length);

    expect(await call(page, "get_profile")).toEqual({
      output: expect.objectContaining({
        name: "Casey Morrow",
        email: "casey@morrow.example.test",
      }) as unknown,
    });

    const listed = await call(page, "list_case_studies");
    expect(listed).toEqual({
      output: {
        caseStudies: expect.arrayContaining([
          expect.objectContaining({
            kind: "project",
            slug: "route-planner",
            path: "/case-studies/projects/route-planner",
          }),
          expect.objectContaining({
            kind: "exploration",
            slug: "chunk-comparison",
            path: "/case-studies/explorations/chunk-comparison",
          }),
        ]) as unknown,
      },
    });

    const caseStudy = await call(page, "get_case_study", {
      kind: "project",
      slug: "route-planner",
    });
    expect(caseStudy).toEqual({
      output: expect.objectContaining({
        kind: "project",
        path: "/case-studies/projects/route-planner",
        record: expect.objectContaining({
          slug: "route-planner",
          name: "Route planner",
          caseStudy: expect.objectContaining({ blocks: expect.any(Array) }),
        }),
      }) as unknown,
    });

    for (const tool of ["get_experience", "get_services", "get_roadmap"]) {
      const answer = await call(page, tool);
      expect(answer, tool).toHaveProperty("output");
    }

    expect(await call(page, "get_case_study", { kind: "project", slug: "records-export" })).toEqual(
      { error: expect.stringContaining("list_case_studies") as unknown },
    );
  });

  test("are not loaded in a browser without WebMCP", async ({ page }) => {
    const requests: string[] = [];
    page.on("request", (request) => requests.push(request.url()));
    await page.goto(website.url);
    await page.waitForLoadState("networkidle");
    expect(await page.evaluate(() => "modelContext" in document)).toBe(false);
    expect(requests.filter((url) => url.includes("/api/webmcp"))).toEqual([]);
    const scripts = await Promise.all(
      requests
        .filter((url) => url.endsWith(".js"))
        .map(async (url) => (await page.request.get(url)).text()),
    );
    expect(scripts.filter((text) => text.includes("list_case_studies"))).toEqual([]);
  });

  test("answer through a read-only route that refuses anything else", async ({ request }) => {
    const ok = await request.get(`${website.url}/api/webmcp/get_roadmap`);
    expect(ok.status()).toBe(200);
    expect(ok.headers()["cache-control"]).toBe("no-store");
    expect(ok.headers()["x-robots-tag"]).toContain("noindex");

    const invalid = await request.get(`${website.url}/api/webmcp/get_case_study?kind=article`);
    expect(invalid.status()).toBe(400);
    expect(await invalid.json()).toEqual({
      error: expect.stringMatching(/^Invalid input for get_case_study: /) as unknown,
    });

    expect((await request.get(`${website.url}/api/webmcp/save_profile`)).status()).toBe(404);
    expect((await request.post(`${website.url}/api/webmcp/get_profile`)).status()).toBe(405);
  });
});
