import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { startAnalyticsStub, type AnalyticsStub } from "./analytics-stub";
import { startApi, startWebsite, type Started } from "./stack";

// The privacy page on the fictional person of e2e/fixtures/with-experience/ (Casey Morrow): the
// controller's name and email come from the API, the policy's text from the privacy module.

const person = { name: "Casey Morrow", email: "casey@morrow.example.test" } as const;
const websiteId = "0b6e1d6c-4f3a-4c8e-9d2b-7a5f3e1c2b4a";
const widths = [360, 768, 1280] as const;
const schemes = ["light", "dark"] as const;

const sections = [
  "Who is responsible",
  "What is processed and why",
  "Your right to object",
  "Who else receives data",
  "Transfers outside the EU",
  "How long data is kept",
  "Cookies",
  "Your rights",
  "Automated decisions",
  "Changes",
] as const;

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

/** Waits until the page is hydrated: Next's router then marks its history entry. */
async function hydrated(page: Page) {
  await page.waitForFunction(
    () => (window.history.state as { __NA?: boolean } | null)?.__NA === true,
  );
}

test.describe("privacy page without analytics", () => {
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

  test("names the controller and contact from the API, in its sections", async ({ page }) => {
    const response = await page.goto(`${website.url}/privacy`);
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(/Privacy/);
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toContainText(person.name);
    await expect(heading).toContainText("Privacy");
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { level: 2 })).toHaveText([...sections]);
    for (const title of sections) {
      await expect(main.getByRole("region", { name: title })).toBeVisible();
    }
    const responsible = main.getByRole("region", { name: "Who is responsible" });
    await expect(responsible).toContainText(`${person.name} runs this website`);
    await expect(responsible.getByRole("link", { name: person.email })).toHaveAttribute(
      "href",
      `mailto:${person.email}`,
    );
    // Better Stack's role in alerting: counts and codes, no personal data.
    await expect(main.getByRole("heading", { name: "Monitoring" })).toBeVisible();
    await expect(main.getByRole("region", { name: "Who else receives data" })).toContainText(
      "Better Stack: uptime checks and alerts about failures",
    );
    // Without analytics the page does not describe them.
    await expect(main).not.toContainText("Umami");
    await expect(main.getByRole("heading", { name: "Website statistics" })).toHaveCount(0);
    await expect(main.getByRole("link", { name: /uoou\.gov\.cz/ })).toHaveAttribute(
      "href",
      "https://uoou.gov.cz",
    );
  });

  test("is reached from the footer's Privacy link", async ({ page }) => {
    await page.goto(`${website.url}/services`);
    await hydrated(page);
    await page.getByRole("contentinfo").getByRole("link", { name: "Privacy" }).click();
    await expect(page).toHaveURL(`${website.url}/privacy`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Privacy");
  });

  for (const scheme of schemes) {
    for (const width of widths) {
      test(`fits ${String(width)} px in ${scheme} mode without violations`, async ({
        page,
      }, testInfo) => {
        await page.emulateMedia({ colorScheme: scheme });
        await page.setViewportSize({ width, height: 900 });
        await page.goto(`${website.url}/privacy`);
        await page.mouse.move(0, 0);
        await expectNoHorizontalScroll(page);
        await expectAccessible(page);
        await page.screenshot({
          path: testInfo.outputPath(`privacy-${String(width)}-${scheme}.png`),
          fullPage: true,
        });
      });
    }
  }
});

test.describe("privacy page with analytics", () => {
  let api: Started;
  let website: Started;
  let stub: AnalyticsStub;

  test.beforeAll(async () => {
    stub = await startAnalyticsStub();
    api = await startApi("with-experience");
    website = await startWebsite(api.url, { analytics: { scriptUrl: stub.scriptUrl, websiteId } });
  });

  test.afterAll(async () => {
    await website.stop();
    await stub.stop();
    await api.stop();
  });

  test("describes the statistics while the website loads them", async ({ page }) => {
    await page.goto(`${website.url}/privacy`);
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { name: "Website statistics" })).toBeVisible();
    await expect(main).toContainText("Umami Software, Inc.");
    await expect(main.getByRole("region", { name: "Who else receives data" })).toContainText(
      "Umami Software, Inc. (USA): page-view statistics.",
    );
  });
});
