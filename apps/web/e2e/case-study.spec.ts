// A case study's own page (`/case-studies/projects/<slug>`, `/case-studies/explorations/<slug>`)
// against a real API with the with-experience fixture. A seed cannot name uploaded images, so the
// route planner's case study is composed of every block type over the authenticated API before
// the website starts: the Open Ledger Kit logo and its dark variant stand in for a figure.
import { randomBytes } from "node:crypto";
import { mkdir, readFile, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import {
  architecturePaths,
  diagram,
  figure,
  pipelineNote,
  routePlannerBlocks,
} from "./case-study-blocks";
import { startApi, startWebsite, type Started } from "./stack";

const SITE = "https://site.example.test";
const scratch = fileURLToPath(new URL("../../../.tmp/", import.meta.url));
const widths = [360, 768, 1280] as const;
const schemes = ["light", "dark"] as const;
const motions = ["no-preference", "reduce"] as const;
const PLANNER = "/case-studies/projects/route-planner";

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
}

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.map(({ id, nodes }) => ({ id, nodes: nodes.map((node) => node.target) })),
  ).toEqual([]);
}

// Every link outside running text is at least 44 px tall (docs/design.md, Components).
async function expectTouchTargets(page: Page) {
  const heights = await page
    .locator("main a:not(p a), main button, footer a")
    .evaluateAll((elements) =>
      elements
        .filter((element) => element.checkVisibility())
        .map((element) => element.getBoundingClientRect().height),
    );
  for (const height of heights) expect(height).toBeGreaterThanOrEqual(44);
}

/** Every visible image has loaded. */
async function expectImagesLoaded(page: Page) {
  await expect
    .poll(() =>
      page
        .locator("main img")
        .evaluateAll((images) =>
          (images as HTMLImageElement[])
            .filter((image) => image.checkVisibility())
            .every((image) => image.complete && image.naturalWidth > 0),
        ),
    )
    .toBe(true);
}

test.describe("a case study's page", () => {
  let api: Started;
  let website: Started;
  let keyFile: string;

  test.beforeAll(async () => {
    await mkdir(scratch, { recursive: true });
    keyFile = `${scratch}e2e-api-key-${randomBytes(6).toString("hex")}`;
    api = await startApi("with-experience", { keyFile });
    const key = (await readFile(keyFile, "utf8")).trim();
    const organization = await fetch(`${api.url}/v1/organizations/open-ledger-kit`);
    expect(organization.ok).toBe(true);
    const { logoId, logoDarkId } = (await organization.json()) as {
      logoId: string;
      logoDarkId: string;
    };
    const response = await fetch(`${api.url}/v1/projects/route-planner/case-study`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        blocks: routePlannerBlocks({ imageId: logoId, imageDarkId: logoDarkId }),
      }),
    });
    expect(response.ok, `the blocks are stored (${String(response.status)})`).toBe(true);
    // Started after the write, so its content cache holds the blocks from the first read.
    website = await startWebsite(api.url, { siteOrigin: SITE });
  });

  test.afterAll(async () => {
    await website.stop();
    await api.stop();
    await rm(keyFile, { force: true });
  });

  test("shows a project's case study with its facts and every block", async ({ page }) => {
    const response = await page.goto(`${website.url}${PLANNER}`);
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle("Route planner · Case study · Casey Morrow");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `${SITE}/case-studies/projects/route-planner`,
    );
    // Indexed and shareable.
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      `${SITE}/og/case-studies/projects/route-planner`,
    );

    const main = page.getByRole("main");
    await expect(main.getByText("Case study", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Route planner");
    await expect(main).toContainText("February 1st, 2024 – present");
    await expect(main.locator("header dt")).toHaveText(["My role"]);
    await expect(main.locator("header dd")).toHaveText(["Lead engineer"]);
    await expect(main).toContainText("Plans the daily routes of a fictional freight company");
    // A project shows no exploration status.
    await expect(main.locator('[data-slot="case-study-status"]')).toHaveCount(0);
    // The Markdown sections and the blocks' headings sit under the page's h1, in reading order.
    const body = main.locator('[data-slot="case-study-body"]');
    await expect(body.getByRole("heading", { level: 2 })).toHaveText([
      "Context",
      figure.heading,
      "What changed",
      "Before and after",
      "From an order to a route",
      "Recognition tiers",
      "The parts",
      "Replay runs",
      diagram.heading,
      "Outcome",
    ]);
    // A block with a heading is a section named by it, a Markdown block and a figure included,
    // opened by its eyebrow and intro.
    await expect(body.getByRole("region", { name: "Recognition tiers" })).toBeVisible();
    const figureSection = body.getByRole("region", { name: figure.heading });
    await expect(figureSection.getByText(figure.eyebrow, { exact: true })).toBeVisible();
    await expect(figureSection.getByText(figure.intro, { exact: true })).toBeVisible();
    await expect(figureSection.locator("figure")).toBeVisible();
    const outcome = body.getByRole("region", { name: "Outcome" });
    await expect(outcome.getByText("Result", { exact: true })).toBeVisible();
    await expect(outcome.getByText("What the morning looks like now.")).toBeVisible();
    await expect(outcome).toContainText("The dispatcher reviews a plan instead of drawing one.");

    // The figure: the site's own image with the figure's alt text and caption.
    const shown = body.locator("figure").filter({ has: page.locator("img") });
    await expect(shown).toHaveCount(1);
    await expect(shown.locator("figcaption")).toHaveText(figure.caption);
    await expect(shown.getByRole("img", { name: figure.alt })).toBeVisible();

    // The metrics end on their stored values once they have counted up.
    const metrics = body.locator('[data-slot="case-study-metrics"]');
    await metrics.scrollIntoViewIfNeeded();
    await expect(metrics.locator("[data-counting]")).toHaveCount(0);
    await expect(metrics.locator("dd.type-title")).toHaveText(["4", "−38 %", "120/120", "0"]);
    await expect(metrics.locator("dt")).toHaveText([
      "Minutes to plan",
      "Empty kilometres",
      "Routes replayed",
      "Missed deliveries",
    ]);

    // The callout says what it is, and the code is shown as written, never run.
    await expect(body.getByRole("complementary", { name: "Result" })).toContainText(
      "The replay suite now guards every change",
    );
    await expect(body.getByRole("region", { name: /^Code/u })).toContainText(
      "expect(replay(lastMonth)).toEqual(approvedRoutes);",
    );
    // The pipeline's note is always shown.
    await expect(body.getByText(pipelineNote)).toBeVisible();
    await expectImagesLoaded(page);

    await expect(main.getByRole("region", { name: "Technologies" })).toContainText("TypeScript");
    // A direct visit leads back, above the title and after the content, to the work's place.
    await expect(main.getByRole("link", { name: "Back to experience" })).toHaveCount(2);
    for (const back of await main.getByRole("link", { name: "Back to experience" }).all()) {
      await expect(back).toHaveAttribute("href", "/experience#project-route-planner");
    }
  });

  test("plays a pipeline's scenario step by step, only when asked, and stops it early", async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto(`${website.url}${PLANNER}`);
    const entries = await page.evaluate(() => history.length);
    const pipeline = page.getByRole("region", { name: "From an order to a route" });
    const caption = pipeline.locator('[data-slot="pipeline-caption"]');
    const trace = pipeline.locator('[data-slot="pipeline-scenario"]');
    // Nothing plays on its own: the first scenario shows in full, with its outcome.
    await expect(pipeline.getByRole("group", { name: "Scenario" })).toBeVisible();
    await expect(trace).toHaveCount(1);
    await expect(trace).toHaveAccessibleName("Scenario: A normal morning");
    await expect(trace.locator("li")).toHaveCount(4);
    await expect(trace.locator('li:not([data-state="reached"])')).toHaveCount(0);
    await expect(trace.locator('[data-slot="pipeline-outcome"]')).toContainText(
      "The drivers had their routes by eight.",
    );
    await page.clock.runFor(5000);
    await expect(caption).toBeEmpty();

    const unknown = pipeline.getByRole("button", { name: "An address off the map" });
    await unknown.click();
    await expect(unknown).toHaveAttribute("aria-pressed", "true");
    await expect(
      pipeline.getByRole("button", { name: "A normal morning", exact: true }),
    ).toHaveAttribute("aria-pressed", "false");
    await expect(trace).toHaveAccessibleName("Scenario: An address off the map");

    await pipeline.getByRole("button", { name: "Play the scenario" }).click();
    await expect(caption).toHaveText(
      "An address off the map: One order names a street the map does not know.",
    );
    await expect(trace.locator("li")).toHaveCount(4);
    for (const state of await trace.locator("li").all()) {
      await expect(state).toHaveAttribute("data-state", "pending");
    }
    await expect(pipeline.getByRole("button", { name: "Stop", exact: true })).toBeVisible();

    await page.clock.runFor(1000);
    await expect(caption).toHaveText(
      "Step 1 of 4: Check the address. Blocked: The street was not found. Outcome: Blocked. The order went back to the customer desk.",
    );
    // The scenario stopped at the first step: the rest were never reached, and playback ended.
    await expect(trace.locator("li").nth(0)).toHaveAttribute("data-state", "reached");
    await expect(trace.locator("li").nth(0)).toHaveAttribute("aria-current", "step");
    for (const index of [1, 2, 3]) {
      await expect(trace.locator("li").nth(index)).toHaveAttribute("data-state", "not-reached");
      await expect(trace.locator("li").nth(index)).toContainText("Not reached");
    }
    await expect(trace.locator('[data-slot="pipeline-outcome"]')).toContainText(
      "The order went back to the customer desk.",
    );
    await expect(pipeline.getByRole("button", { name: "Play the scenario" })).toBeVisible();

    // A step is selected by keyboard as well.
    const steps = pipeline.getByRole("list", { name: "Steps" });
    await steps.getByRole("button", { name: /Order the route/u }).focus();
    await page.keyboard.press("Enter");
    await expect(steps.locator("li").nth(2)).toHaveAttribute("aria-current", "step");
    await expect(caption).toHaveText("Step 3 of 4: Order the route. Not reached.");
    // Playback and selection add no history entry, so browser back leaves the case study.
    expect(await page.evaluate(() => history.length)).toBe(entries);
    expect(page.url()).toBe(`${website.url}${PLANNER}`);
  });

  test("shows recognition tiers as a pipeline of steps without scenarios", async ({ page }) => {
    await page.clock.install();
    await page.goto(`${website.url}${PLANNER}`);
    const tiers = page.getByRole("region", { name: "Recognition tiers" });
    await expect(tiers.getByRole("list", { name: "Steps" }).locator("> li")).toHaveText([
      /Exact match/u,
      /Close match/u,
      /By hand/u,
    ]);
    await expect(tiers.getByRole("group", { name: "Scenario" })).toHaveCount(0);
    await tiers.getByRole("button", { name: "Play the steps" }).click();
    const caption = tiers.locator('[data-slot="pipeline-caption"]');
    await expect(caption).toHaveText("Step 1 of 3: Exact match. The address is already known.");
    await page.clock.runFor(2000);
    await expect(caption).toHaveText("Step 3 of 3: By hand. A dispatcher places the pin.");
    await expect(tiers.getByRole("button", { name: "Play the steps" })).toBeVisible();
  });

  test("follows a path through the architecture and explains a component", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`${website.url}${PLANNER}`);
    const architecture = page.getByRole("region", { name: "The parts", exact: true });
    const caption = architecture.locator('[data-slot="architecture-caption"]');
    const canvas = architecture.locator('[data-slot="architecture-canvas"]');
    await expect(canvas).toBeVisible();
    await expect(caption).toBeEmpty();

    const follow = architecture
      .getByRole("group", { name: "Follow a path" })
      .getByRole("button", { name: `Follow: ${architecturePaths.plan.label}` });
    await follow.focus();
    await page.keyboard.press("Enter");
    await expect(follow).toHaveAttribute("aria-pressed", "true");
    await expect(caption).toHaveText(architecturePaths.plan.caption);

    const planner = canvas.locator('button[data-node="planner"]');
    await planner.click();
    await expect(planner).toHaveAttribute("aria-pressed", "true");
    await expect(follow).toHaveAttribute("aria-pressed", "false");
    await expect(caption).toHaveText("Planner: Groups the stops and orders each route.");
    await planner.click();
    await expect(caption).toBeEmpty();
    // A component without details is not a control; the planned one says it is planned.
    await expect(canvas.locator('button[data-node="store"]')).toHaveCount(0);
    await expect(canvas.locator('[data-node="tracking"]')).toContainText("planned");

    // The list carries the same diagram for assistive technology, planned parts marked.
    const list = architecture.locator('[data-slot="architecture-list"]');
    await expect(list).toContainText("Live tracking");
    await expect(list).toContainText(/Planning API\s*→\s*to\s*Live tracking: positions/u);
    await expect(list.getByText("planned", { exact: true })).toHaveCount(2);
  });

  test("lists the architecture's parts in place of the canvas on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`${website.url}${PLANNER}`);
    const architecture = page.getByRole("region", { name: "The parts", exact: true });
    await expect(architecture.locator('[data-slot="architecture-canvas"]')).toBeHidden();
    const list = architecture.locator('[data-slot="architecture-list"]');
    await expect(list).toBeVisible();
    await expect(list).toContainText(/Planner\s*↔\s*to and from\s*Routes: routes/u);
    await architecture
      .getByRole("button", { name: `Follow: ${architecturePaths.plan.label}` })
      .click();
    await expect(architecture.locator('[data-slot="architecture-caption"]')).toHaveText(
      architecturePaths.plan.caption,
    );
  });

  test("shows the chart's numbers as a table on request", async ({ page }) => {
    await page.goto(`${website.url}${PLANNER}`);
    const chart = page.getByRole("region", { name: "Replay runs", exact: true });
    const table = chart.locator('[data-slot="chart-table"]');
    // The table is always there for assistive technology, shown on request.
    await expect(table).not.toHaveAttribute("data-shown");
    await expect(page.getByRole("region", { name: "Replay runs: table" })).toBeAttached();
    const toggle = chart.getByRole("button", { name: "Show table" });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(table).toHaveAttribute("data-shown");
    await expect(table.getByRole("columnheader")).toHaveText([
      "Run",
      "Value",
      "Pass mark (95 %)",
      "Accepted",
    ]);
    await expect(table.getByRole("row")).toHaveText([
      /Run/u,
      /Run 1\s*72 %\s*Not reached\s*No/u,
      /Run 2\s*88 %\s*Not reached\s*No/u,
      /Run 3\s*97 %\s*Reached\s*Accepted/u,
    ]);
    await expect(chart.getByRole("list", { name: "Gates" }).locator("li")).toHaveText([
      /Met\s*Routes replayed/u,
      /Met\s*Longest route/u,
      /Not met\s*Night deliveries/u,
    ]);
    await expect(chart).toContainText("accepted");
    await expect(chart).toContainText("Fictional runs against a replayed month.");
  });

  test("highlights one side of a comparison without hiding the other", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`${website.url}${PLANNER}`);
    const comparison = page.getByRole("region", { name: "Before and after", exact: true });
    const chip = comparison.getByRole("button", { name: "Highlight: Planner" });
    await chip.click();
    await expect(chip).toHaveAttribute("aria-pressed", "true");
    const table = comparison.getByRole("table");
    await expect(table.getByRole("row")).toHaveCount(3);
    await expect(table.locator('td[data-side="left"]').first()).toBeVisible();
    await expect(table.locator('td[data-side="left"]').first()).toHaveClass(
      /text-muted-foreground/u,
    );
    await expect(table.locator('td[data-side="right"]').first()).not.toHaveClass(
      /text-muted-foreground/u,
    );
    await chip.click();
    await expect(chip).toHaveAttribute("aria-pressed", "false");
  });

  test("draws the diagram in the browser and keeps its source as text", async ({ page }) => {
    await page.goto(`${website.url}${PLANNER}`);
    const block = page.locator('[data-slot="case-study-diagram-block"]');
    const drawn = block.getByRole("img", { name: diagram.heading });
    await expect(drawn).toBeVisible();
    await expect(drawn.locator("svg")).toHaveCount(2);
    await expect(drawn.locator("svg:visible")).toHaveCount(1);
    // Mermaid breaks a long label into lines, which the drawing's text joins without a space.
    await expect(drawn).toContainText(/Dispatcher\s*review/u);
    // No external resource and nothing to run in the drawing.
    expect(
      await drawn.evaluate((element) =>
        Array.from(element.querySelectorAll("*")).flatMap((node) =>
          Array.from(node.attributes)
            .filter(
              (attribute) =>
                /^on/iu.test(attribute.name) ||
                (/href|src/iu.test(attribute.name) && !attribute.value.startsWith("#")),
            )
            .map((attribute) => `${node.tagName} ${attribute.name}`),
        ),
      ),
    ).toEqual([]);
    await expect(drawn.locator("script, foreignObject a, image")).toHaveCount(0);
    await expect(block.locator("figcaption")).toHaveText(diagram.caption);

    const source = block.locator('[data-slot="case-study-diagram-source"]');
    await expect(source.locator("pre")).toBeHidden();
    await source.getByText("Diagram source").click();
    await expect(source.locator("pre")).toHaveText(diagram.mermaid);
  });

  test("shows every metric's final value at once under reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`${website.url}${PLANNER}`);
    const metrics = page.locator('[data-slot="case-study-metrics"]');
    await metrics.scrollIntoViewIfNeeded();
    await expect(metrics.locator("[data-counting]")).toHaveCount(0);
    await expect(metrics.locator("dd.type-title")).toHaveText(["4", "−38 %", "120/120", "0"]);
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("reads every block in full", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(`${website.url}${PLANNER}`);
      const body = page.locator('[data-slot="case-study-body"]');
      // No controls: everything they would show is already shown.
      await expect(body.getByRole("button")).toHaveCount(0);
      const pipeline = body.getByRole("region", { name: "From an order to a route" });
      await expect(pipeline.locator('[data-slot="pipeline-scenario"]')).toHaveCount(2);
      const stopped = pipeline.getByRole("region", { name: "Scenario: An address off the map" });
      await expect(stopped.locator('li[data-state="not-reached"]')).toHaveCount(3);
      await expect(stopped.locator('[data-slot="pipeline-outcome"]')).toBeVisible();
      await expect(body.getByText(pipelineNote)).toBeVisible();

      await expect(body.locator('[data-slot="chart-table"]')).toHaveAttribute("data-shown");
      await expect(body.locator('[data-slot="chart-table"]')).toBeVisible();
      await expect(body.locator('[data-slot="architecture-list"]')).toBeVisible();
      await expect(body.locator('[data-slot="case-study-metrics"] [data-counting]')).toHaveCount(0);

      // The diagram is its source.
      await expect(body.getByRole("img", { name: diagram.heading })).toHaveCount(0);
      const source = body.locator('[data-slot="case-study-diagram-source"]');
      await expect(source).toBeVisible();
      await expect(source.locator("pre")).toHaveText(diagram.mermaid);
    });
  });

  test("shows the figure's dark variant in the dark theme", async ({ page }) => {
    await page.goto(`${website.url}/case-studies/projects/route-planner`);
    const light = page.locator('[data-slot="case-study-figure"]');
    const dark = page.locator('[data-slot="case-study-figure-dark"]');
    await expect(light).toBeVisible();
    await expect(dark).toBeHidden();

    await page.emulateMedia({ colorScheme: "dark" });
    await page.reload();
    await expect(light).toBeHidden();
    await expect(dark).toBeVisible();
    await expect(dark).toHaveAttribute("alt", figure.alt);
    // The dark variant is its own image, not the light one again.
    const lightSrc = await light.getAttribute("src");
    expect(lightSrc).not.toBeNull();
    expect(await dark.getAttribute("src")).not.toBe(lightSrc);
    // A figure is served at the high quality, like a cover, so a screenshot's text stays sharp.
    for (const image of [light, dark]) {
      const src = await image.getAttribute("src");
      expect(new URL(src ?? "", website.url).searchParams.get("q")).toBe("90");
    }
    await expectImagesLoaded(page);
    // The shown figure is asked for at least its rendered width in device pixels and gets that
    // many, capped at the stored image's own width (the optimizer never enlarges it).
    const shown = await dark.evaluate(async (element) => {
      const img = element as HTMLImageElement;
      const bitmap = await createImageBitmap(await (await fetch(img.currentSrc)).blob());
      return {
        width: Number(new URL(img.currentSrc).searchParams.get("w")),
        needed: Math.ceil(img.getBoundingClientRect().width * window.devicePixelRatio),
        pixels: bitmap.width,
        storedWidth: Number(img.getAttribute("width")),
      };
    });
    expect(shown.width).toBeGreaterThanOrEqual(shown.needed);
    expect(shown.pixels).toBe(Math.min(shown.width, shown.storedWidth));
  });

  test("shows an exploration's case study with its status and its table", async ({ page }) => {
    await page.goto(`${website.url}/case-studies/explorations/chunk-comparison`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Chunk comparison");
    const main = page.getByRole("main");
    const status = main.locator('[data-slot="case-study-status"]');
    await expect(status.locator(".type-tag")).toHaveText("Tested");
    await expect(status).toContainText("Tried hands-on");
    await expect(main.locator("dd")).toHaveText(["Sole builder"]);
    const table = main.getByRole("region", { name: "Table" }).getByRole("table");
    await expect(table.getByRole("columnheader")).toHaveText(["Strategy", "Chunk size", "Recall"]);
    await expect(table.getByRole("row")).toHaveCount(3);
    await expect(table.getByRole("row").nth(2)).toContainText("Section-aware");
    await expect(main.getByRole("region", { name: "Technologies" })).toContainText(
      "Retrieval-augmented generation",
    );
    await expect(main.getByRole("link", { name: "Back to experience" })).toHaveCount(2);
    for (const back of await main.getByRole("link", { name: "Back to experience" }).all()) {
      await expect(back).toHaveAttribute("href", "/experience#exploration-chunk-comparison");
    }
  });

  test("never makes a designed exploration read as built, tried or delivered", async ({ page }) => {
    await page.goto(`${website.url}/case-studies/explorations/tool-scopes`);
    const main = page.getByRole("main");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tool scopes");
    await expect(main.locator('[data-slot="case-study-status"] .type-tag')).toHaveText("Designed");
    await expect(main).toContainText("Unimplemented design, planned or architected only");
    await expect(main).not.toContainText(/Implemented and working|Tried hands-on|delivered/u);
    await expect(
      main.locator('[data-slot="case-study-body"]').getByRole("heading", { level: 2 }),
    ).toHaveText(["Threat model", "Approval"]);
    // Without technologies, the page shows no empty list.
    await expect(main.getByRole("region", { name: "Technologies" })).toHaveCount(0);
  });

  test("leads back to the work on the experience page by keyboard", async ({ page }) => {
    await page.goto(`${website.url}/case-studies/projects/clinic-scheduling`);
    const back = page.getByRole("link", { name: "Back to experience" }).last();
    await back.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(`${website.url}/experience#project-clinic-scheduling`);
    await expect(page.locator('[id="project-clinic-scheduling"]')).toBeInViewport();
  });

  test("answers 404 for an address without a case study", async ({ page, request }) => {
    for (const path of [
      // No such record.
      "/case-studies/projects/no-such-project",
      "/case-studies/explorations/no-such-exploration",
      // A record without a case study.
      "/case-studies/projects/records-export",
      "/case-studies/explorations/answer-checker",
      // A record of the other kind.
      "/case-studies/projects/chunk-comparison",
      "/case-studies/explorations/route-planner",
      // A kind that does not exist.
      "/case-studies/things/route-planner",
    ]) {
      expect((await request.get(`${website.url}${path}`)).status(), path).toBe(404);
    }
    await page.goto(`${website.url}/case-studies/projects/records-export`);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/u);
  });

  test("has a preview image", async ({ request }) => {
    const response = await request.get(`${website.url}/og/case-studies/projects/route-planner`);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toBe("image/png");
  });

  for (const scheme of schemes) {
    for (const width of [360, 1280] as const) {
      test(`has no violations with its controls pressed at ${String(width)} px in ${scheme} mode`, async ({
        page,
      }) => {
        await page.emulateMedia({ colorScheme: scheme });
        await page.setViewportSize({ width, height: 900 });
        await page.goto(`${website.url}${PLANNER}`);
        const body = page.locator('[data-slot="case-study-body"]');
        const press = async (region: string, button: string) => {
          const control = body
            .getByRole("region", { name: region, exact: true })
            .getByRole("button", { name: button, exact: true });
          await control.click();
          await expect(control).toHaveAttribute("aria-pressed", "true");
        };
        // A highlighted option, a scenario picked, a path followed and the chart's table shown.
        await press("Before and after", "Highlight: Planner");
        await press("From an order to a route", "An address off the map");
        await press("The parts", `Follow: ${architecturePaths.plan.label}`);
        await press("Replay runs", "Show table");
        await page.mouse.move(0, 0);
        await expectNoHorizontalScroll(page);
        await expectAccessible(page);
      });
    }
  }

  for (const motion of motions) {
    for (const scheme of schemes) {
      for (const width of widths) {
        test(`fits ${String(width)} px in ${scheme} mode with ${motion} motion without violations`, async ({
          page,
        }, testInfo) => {
          await page.emulateMedia({ colorScheme: scheme, reducedMotion: motion });
          await page.setViewportSize({ width, height: 900 });
          for (const [label, path] of [
            ["project", "/case-studies/projects/route-planner"],
            ["exploration", "/case-studies/explorations/chunk-comparison"],
          ] as const) {
            await page.goto(`${website.url}${path}`);
            await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
            if (label === "project") {
              // The diagram is drawn in the browser; the page is checked once it is.
              await expect(page.locator('[data-slot="case-study-diagram"]')).toBeVisible();
              // Laid out at its own size: this four-node flowchart is about 1,000 units wide. Under
              // reduced motion, labels measured mid-transition once spread it over 4,300 units,
              // which shrank its text out of reach.
              const viewBox = await page
                .locator('[data-slot="case-study-diagram"] svg')
                .filter({ visible: true })
                .getAttribute("viewBox");
              expect(Number(viewBox?.split(" ")[2])).toBeLessThan(1500);
              // Let every metric count up before the picture is taken.
              await page.locator('[data-slot="case-study-metrics"]').scrollIntoViewIfNeeded();
              await expect(page.locator("[data-counting]")).toHaveCount(0);
              await page.evaluate(() => {
                window.scrollTo(0, 0);
              });
            }
            await expectImagesLoaded(page);
            await page.mouse.move(0, 0);
            await expectNoHorizontalScroll(page);
            await expectAccessible(page);
            await expectTouchTargets(page);
            await page.screenshot({
              path: testInfo.outputPath(
                `case-study-${label}-${String(width)}-${scheme}-${motion}.png`,
              ),
              fullPage: true,
            });
          }
        });
      }
    }
  }
});
