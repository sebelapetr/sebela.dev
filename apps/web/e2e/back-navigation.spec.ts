// The way back from a case study (docs/design.md, Back navigation) against a real API with the
// with-experience fixture: the link above the title names the page the visitor came from and
// returns to it through history, so the browser restores the scroll position; a direct visit
// leads to the work's place on the experience page.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

import { startApi, startWebsite, type Started } from "./stack";

const CLINIC = "/case-studies/projects/clinic-scheduling";
const CHUNKS = "/case-studies/explorations/chunk-comparison";
const widths = [360, 768, 1280] as const;
const schemes = ["light", "dark"] as const;

function topLink(page: Page): Locator {
  return page.locator('[data-slot="case-study-back-top"]');
}

function bottomLink(page: Page): Locator {
  return page.locator('[data-slot="case-study-back-bottom"]');
}

/** Opens the homepage, scrolls the clinic card into view and opens its case study. */
async function openFromHomepage(page: Page, origin: string): Promise<{ scrollY: number }> {
  await page.goto(origin);
  const link = page.getByRole("link", { name: "Explore case study: Clinic scheduling" });
  await link.scrollIntoViewIfNeeded();
  const scrollY = await page.evaluate(() => window.scrollY);
  expect(scrollY).toBeGreaterThan(0);
  await link.click();
  await expect(page).toHaveURL(`${origin}${CLINIC}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Clinic scheduling");
  return { scrollY };
}

/** Opens the experience page, scrolls to the chunk comparison and opens its case study. */
async function openFromExperience(page: Page, origin: string): Promise<{ scrollY: number }> {
  await page.goto(`${origin}/experience`);
  const link = page.getByRole("link", { name: "Read the case study: Chunk comparison" });
  await link.scrollIntoViewIfNeeded();
  const scrollY = await page.evaluate(() => window.scrollY);
  expect(scrollY).toBeGreaterThan(0);
  await link.click();
  await expect(page).toHaveURL(`${origin}${CHUNKS}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Chunk comparison");
  return { scrollY };
}

async function expectScrollRestored(page: Page, scrollY: number) {
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scrollY - 40);
  expect(await page.evaluate(() => window.scrollY)).toBeLessThan(scrollY + 40);
}

test.describe("the way back from a case study", () => {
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

  for (const width of [360, 1280] as const) {
    test(`returns to the homepage card it was opened from (${String(width)} px)`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      const { scrollY } = await openFromHomepage(page, website.url);
      const top = topLink(page);
      await expect(top).toHaveText("Selected work");
      await expect(top).toHaveAccessibleName("Back to selected work");
      await expect(top).toHaveAttribute("href", "/#selected-work");
      await expect(bottomLink(page)).toHaveText("Back to selected work");
      const box = await top.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);

      // Browser back returns to the card where the visitor left it.
      await page.goBack();
      await expect(page).toHaveURL(`${website.url}/`);
      const card = page.getByRole("link", { name: "Explore case study: Clinic scheduling" });
      await expect(card).toBeInViewport();
      await expectScrollRestored(page, scrollY);

      // So does the link: it goes back in history, leaving the case study ahead.
      await page.goForward();
      await expect(page).toHaveURL(`${website.url}${CLINIC}`);
      await topLink(page).click();
      await expect(page).toHaveURL(`${website.url}/`);
      await expect(card).toBeInViewport();
      await expectScrollRestored(page, scrollY);
      expect(await page.evaluate(() => navigation.canGoForward)).toBe(true);
    });
  }

  for (const width of [360, 1280] as const) {
    test(`returns to the work on the experience page it was opened from (${String(width)} px)`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      const { scrollY } = await openFromExperience(page, website.url);
      const top = topLink(page);
      await expect(top).toHaveText("Experience");
      await expect(top).toHaveAccessibleName("Back to experience");
      await expect(top).toHaveAttribute("href", "/experience#exploration-chunk-comparison");

      await page.goBack();
      await expect(page).toHaveURL(`${website.url}/experience`);
      const link = page.getByRole("link", { name: "Read the case study: Chunk comparison" });
      await expect(link).toBeInViewport();
      await expectScrollRestored(page, scrollY);

      // The bottom link goes back the same way.
      await page.goForward();
      await expect(page).toHaveURL(`${website.url}${CHUNKS}`);
      await bottomLink(page).click();
      await expect(page).toHaveURL(`${website.url}/experience`);
      await expect(link).toBeInViewport();
    });
  }

  test("returns to the service it was opened from", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`${website.url}/services`);
    const link = page
      .locator('[id="service-process-automation"]')
      .getByRole("link", { name: "Read the case study: Clinic scheduling" });
    await link.scrollIntoViewIfNeeded();
    const scrollY = await page.evaluate(() => window.scrollY);
    expect(scrollY).toBeGreaterThan(0);
    await link.click();
    await expect(page).toHaveURL(`${website.url}${CLINIC}`);
    const top = topLink(page);
    await expect(top).toHaveText("Services");
    await expect(top).toHaveAccessibleName("Back to services");
    await expect(top).toHaveAttribute("href", "/services");
    await expect(bottomLink(page)).toHaveText("Back to services");

    await top.click();
    await expect(page).toHaveURL(`${website.url}/services`);
    await expect(link).toBeInViewport();
    await expectScrollRestored(page, scrollY);
    expect(await page.evaluate(() => navigation.canGoForward)).toBe(true);
  });

  test("leads a direct visit to the work's place on the experience page", async ({ page }) => {
    await page.goto(`${website.url}${CLINIC}`);
    const top = topLink(page);
    await expect(top).toHaveText("Experience");
    await expect(top).toHaveAccessibleName("Back to experience");
    await expect(top).toHaveAttribute("href", "/experience#project-clinic-scheduling");
    await expect(bottomLink(page)).toHaveText("Back to experience");

    await top.click();
    await expect(page).toHaveURL(`${website.url}/experience#project-clinic-scheduling`);
    await expect(page.locator('[id="project-clinic-scheduling"]')).toBeInViewport();
  });

  test("names the page that opened the case study in a new tab, as a plain link", async ({
    page,
  }) => {
    await page.goto(`${website.url}${CLINIC}`, { referer: `${website.url}/` });
    const top = topLink(page);
    await expect(top).toHaveText("Selected work");
    await top.click();
    await expect(page).toHaveURL(`${website.url}/#selected-work`);
    await expect(page.getByRole("heading", { name: "Selected work" })).toBeInViewport();
  });

  test("is a plain link to the work without JavaScript", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(`${website.url}/`);
    await page.goto(`${website.url}${CLINIC}`, { referer: `${website.url}/` });
    await expect(topLink(page)).toHaveText("Experience");
    await expect(topLink(page)).toHaveAttribute("href", "/experience#project-clinic-scheduling");
    await context.close();
  });

  test("is accessible after the homepage", async ({ page }) => {
    await openFromHomepage(page, website.url);
    await expect(topLink(page)).toHaveText("Selected work");
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(
      violations.map(({ id, nodes }) => ({ id, nodes: nodes.map((node) => node.target) })),
    ).toEqual([]);
  });

  for (const scheme of schemes) {
    test(`shows the link above the title at every width (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width: 360, height: 800 });
      await openFromHomepage(page, website.url);
      for (const width of widths) {
        await page.setViewportSize({ width, height: 800 });
        await page.evaluate(() => {
          window.scrollTo(0, 0);
        });
        const top = topLink(page);
        await expect(top).toHaveText("Selected work");
        const link = await top.boundingBox();
        const title = await page.getByRole("heading", { level: 1 }).boundingBox();
        expect(link && title && link.y + link.height <= title.y).toBe(true);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          ),
        ).toBe(0);
        await page.screenshot({
          path: test.info().outputPath(`back-link-${String(width)}-${scheme}.png`),
        });
      }
    });
  }
});
