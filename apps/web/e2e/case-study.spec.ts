// A case study's own page (`/case-studies/projects/<slug>`, `/case-studies/explorations/<slug>`)
// against a real API with the with-experience fixture. A seed cannot declare figures, so the route
// planner's case study gets one over the authenticated API before the website starts: the Open
// Ledger Kit logo and its dark variant stand in for a diagram.
import { randomBytes } from "node:crypto";
import { mkdir, readFile, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { startApi, startWebsite, type Started } from "./stack";

const SITE = "https://site.example.test";
const scratch = fileURLToPath(new URL("../../../.tmp/", import.meta.url));
const widths = [360, 768, 1280] as const;
const schemes = ["light", "dark"] as const;

const figure = {
  key: "route-map",
  alt: "A fictional diagram: a ring around a dot, standing in for the route map.",
  caption: "The replayed routes of one fictional month.",
};

const plannerBody = [
  "## Context",
  "",
  "A **fictional** dispatch team with one spreadsheet.",
  "",
  `![](figure:${figure.key})`,
  "",
  "## Approach",
  "",
  "We replayed a month of old routes against every planner change before it shipped.",
  "",
  "![An outside picture](https://images.example.test/outside.png)",
  "",
  "## Outcome",
  "",
  "The replay suite now guards every change to the planner.",
].join("\n");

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
        body: plannerBody,
        figures: [{ ...figure, imageId: logoId, imageDarkId: logoDarkId }],
      }),
    });
    expect(response.ok, `the figure is attached (${String(response.status)})`).toBe(true);
    // Started after the write, so its content cache holds the figure from the first read.
    website = await startWebsite(api.url, { siteOrigin: SITE });
  });

  test.afterAll(async () => {
    await website.stop();
    await api.stop();
    await rm(keyFile, { force: true });
  });

  test("shows a project's case study with its facts, body and figure", async ({ page }) => {
    const response = await page.goto(`${website.url}/case-studies/projects/route-planner`);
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
    await expect(main.locator("dt")).toHaveText(["My role"]);
    await expect(main.locator("dd")).toHaveText(["Lead engineer"]);
    await expect(main).toContainText("Plans the daily routes of a fictional freight company");
    // A project shows no exploration status.
    await expect(main.locator('[data-slot="case-study-status"]')).toHaveCount(0);
    // The body's sections sit under the page's h1.
    await expect(
      main.locator('[data-slot="case-study-body"]').getByRole("heading", { level: 2 }),
    ).toHaveText(["Context", "Approach", "Outcome"]);

    // The figure: the site's own image with the figure's alt text and caption.
    const shown = main.getByRole("figure");
    await expect(shown).toHaveCount(1);
    await expect(shown.locator("figcaption")).toHaveText(figure.caption);
    await expect(shown.getByRole("img", { name: figure.alt })).toBeVisible();
    // The outside picture is refused: no image from another host.
    await expect(main.locator('img[src*="images.example.test"]')).toHaveCount(0);
    await expect(main).not.toContainText("An outside picture");
    await expectImagesLoaded(page);

    await expect(main.getByRole("region", { name: "Technologies" })).toContainText("TypeScript");
    await expect(main.getByRole("link", { name: "Back to experience" })).toHaveAttribute(
      "href",
      "/experience#project-route-planner",
    );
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
    await expectImagesLoaded(page);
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
    await expect(main.getByRole("link", { name: "Back to experience" })).toHaveAttribute(
      "href",
      "/experience#exploration-chunk-comparison",
    );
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
    const back = page.getByRole("link", { name: "Back to experience" });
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
    for (const width of widths) {
      test(`fits ${String(width)} px in ${scheme} mode without violations`, async ({
        page,
      }, testInfo) => {
        await page.emulateMedia({ colorScheme: scheme });
        await page.setViewportSize({ width, height: 900 });
        for (const [label, path] of [
          ["project", "/case-studies/projects/route-planner"],
          ["exploration", "/case-studies/explorations/chunk-comparison"],
        ] as const) {
          await page.goto(`${website.url}${path}`);
          await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
          await expectImagesLoaded(page);
          await page.mouse.move(0, 0);
          await expectNoHorizontalScroll(page);
          await expectAccessible(page);
          await expectTouchTargets(page);
          await page.screenshot({
            path: testInfo.outputPath(`case-study-${label}-${String(width)}-${scheme}.png`),
            fullPage: true,
          });
        }
      });
    }
  }
});
