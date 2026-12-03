import { fileURLToPath } from "node:url";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

import { startApi, startWebsite, type Started } from "./stack";

// The fictional demo seed (packages/db/seed/demo/) selects four records of both kinds, in this
// order: the reading assistant (a project with a full homepage card, a cover, a dark cover and a
// live link), the citation checker (an exploration with a card and no cover), the editorial
// workbench (a closed project with a short card and a cover) and the store replatforming (a closed
// project with a cover and no card, so its card falls back to the first sentence of its summary).
const demoSeed = fileURLToPath(new URL("../../../packages/db/seed/demo", import.meta.url));

const cards = [
  {
    name: "Reading assistant",
    category: "Applied AI · Publishing",
    activity: "Active",
    statusLine: "In production · Mar 2024 – present",
    cover: true,
  },
  {
    name: "Citation checker",
    category: "Applied AI · Exploration",
    activity: "Archived",
    statusLine: "Built · Oct 2024 – Jan 2025",
    cover: false,
  },
  {
    name: "Editorial workbench",
    category: "Product engineering",
    activity: "Archived",
    statusLine: "Jun 2022 – Sep 2023",
    cover: true,
  },
  {
    name: "Store replatforming",
    category: null,
    activity: "Archived",
    statusLine: "Apr 2019 – Feb 2021",
    cover: true,
  },
] as const;

const widths = [360, 768, 1280] as const;
const schemes = ["light", "dark"] as const;

function selectedWork(page: Page) {
  return page.getByRole("region", { name: "Selected work" });
}

function card(page: Page, name: string): Locator {
  return selectedWork(page)
    .locator('[data-slot="selected-work-item"]')
    .filter({ has: page.getByRole("heading", { level: 3, name, exact: true }) });
}

async function box(locator: Locator) {
  const found = await locator.boundingBox();
  if (found === null) throw new Error("The element has no box.");
  return found;
}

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

test.describe("selected work cards on the demo seed", () => {
  let api: Started;
  let website: Started;

  test.beforeAll(async () => {
    api = await startApi("with-experience", { seedFolder: demoSeed });
    website = await startWebsite(api.url);
  });

  test.afterAll(async () => {
    await website.stop();
    await api.stop();
  });

  test("shows projects and explorations as one kind of card, in their order", async ({ page }) => {
    await page.goto(website.url);
    const items = selectedWork(page).locator('[data-slot="selected-work-item"]');
    await expect(items).toHaveCount(cards.length);
    await expect(items.getByRole("heading", { level: 3 })).toHaveText(cards.map((c) => c.name));

    for (const expected of cards) {
      const item = card(page, expected.name);
      await expect(item.locator('[data-slot="selected-work-activity"]')).toHaveText(
        expected.activity,
      );
      await expect(item.getByText(expected.statusLine, { exact: true })).toBeVisible();
      if (expected.category !== null) {
        await expect(item.getByText(expected.category, { exact: true })).toBeVisible();
      }
      await expect(item.locator('[data-slot="selected-work-cover"]')).toHaveCount(
        expected.cover ? 1 : 0,
      );
      for (const gone of ["Problem", "My role", "Result"]) {
        await expect(item.getByText(gone, { exact: true })).toHaveCount(0);
      }
    }

    const assistant = card(page, "Reading assistant");
    await expect(assistant.getByRole("list", { name: "Tags" }).getByRole("listitem")).toHaveText([
      "Retrieval",
      "Citations",
      "Evals",
    ]);
    await expect(assistant.locator("dt")).toHaveText(["Sources", "Archive", "Team"]);
    await expect(assistant.locator("dd")).toHaveText([
      "Every answer",
      "Fictional articles",
      "Three people",
    ]);
    await expect(
      assistant.getByRole("link", { name: "Explore case study: Reading assistant" }),
    ).toHaveAttribute("href", "/case-studies/projects/reading-assistant");
    // The live link is a second, external text link, and only this card has one.
    const live = assistant.getByRole("link", { name: "Visit example.com" });
    await expect(live).toHaveAttribute("href", "https://example.com/");
    await expect(selectedWork(page).locator('a[href^="https://"]')).toHaveCount(1);
    // Its address shows in the cover's browser bar.
    await expect(assistant.locator('[data-slot="selected-work-cover"]')).toContainText(
      "example.com",
    );

    // Without a card the record still renders: its summary's first sentence, no facts, one link.
    const store = card(page, "Store replatforming");
    await expect(
      store.getByText("Every change to the old store risked the checkout.", { exact: true }),
    ).toBeVisible();
    await expect(store.locator("dl")).toHaveCount(0);
    await expect(store.getByRole("link")).toHaveCount(1);
    await expect(
      store.getByRole("link", { name: "View the project: Store replatforming" }),
    ).toHaveAttribute("href", "/experience#project-store-replatforming");
  });

  test("puts the cover above the text on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 900 });
    await page.goto(website.url);
    for (const expected of cards.filter((c) => c.cover)) {
      const item = card(page, expected.name);
      const cover = await box(item.locator('[data-slot="selected-work-cover"]'));
      const heading = await box(item.getByRole("heading", { level: 3 }));
      expect(cover.y + cover.height).toBeLessThanOrEqual(heading.y);
    }
  });

  test("puts the cover beside the text from the tablet, alternating sides", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(website.url);
    const sides: string[] = [];
    for (const expected of cards.filter((c) => c.cover)) {
      const item = card(page, expected.name);
      const cover = await box(item.locator('[data-slot="selected-work-cover"]'));
      const heading = await box(item.getByRole("heading", { level: 3 }));
      sides.push(cover.x < heading.x ? "left" : "right");
    }
    // The first (index 0) and the third (index 2) on the left, the fourth (index 3) on the right.
    expect(sides).toEqual(["left", "left", "right"]);
    // The card without a cover is text alone across the column.
    const checker = card(page, "Citation checker");
    expect((await box(checker)).width).toBeGreaterThan(900);
  });

  test("shows the dark cover in the dark theme and the light one otherwise", async ({ page }) => {
    const sources: string[] = [];
    for (const scheme of schemes) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(website.url);
      const cover = card(page, "Reading assistant").locator('[data-slot="selected-work-cover"]');
      const shown = cover.locator("img").filter({ visible: true });
      await expect(shown).toHaveCount(1);
      // The dark variant says what the cover says.
      await expect(shown).toHaveAttribute("alt", "A placeholder cover for the reading assistant.");
      await expect
        .poll(() => shown.evaluate((image) => (image as HTMLImageElement).naturalWidth))
        .toBeGreaterThan(0);
      sources.push(await shown.evaluate((image) => (image as HTMLImageElement).currentSrc));
    }
    expect(sources[0]).not.toBe(sources[1]);
  });

  test("shows the cover at the top of the case study", async ({ page }) => {
    await page.goto(`${website.url}/case-studies/projects/reading-assistant`);
    const cover = page.locator('[data-slot="case-study-cover"]');
    await expect(cover).toBeVisible();
    const heading = await box(page.getByRole("heading", { level: 1 }));
    const coverBox = await box(cover);
    expect(heading.y).toBeLessThan(coverBox.y);
    const shown = cover.locator("img").filter({ visible: true });
    await expect(shown).toHaveCount(1);
    await expect
      .poll(() => shown.evaluate((image) => (image as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
  });

  for (const scheme of schemes) {
    for (const width of widths) {
      test(`fits ${String(width)} px in ${scheme} mode without violations`, async ({
        page,
      }, testInfo) => {
        await page.emulateMedia({ colorScheme: scheme });
        await page.setViewportSize({ width, height: 900 });
        await page.goto(website.url);
        await expect(selectedWork(page)).toBeVisible();
        await expectNoHorizontalScroll(page);
        await expectAccessible(page);
        await selectedWork(page).screenshot({
          path: testInfo.outputPath(`selected-work-cards-${String(width)}-${scheme}.png`),
        });

        await page.goto(`${website.url}/case-studies/projects/reading-assistant`);
        await expect(page.locator('[data-slot="case-study-cover"]')).toBeVisible();
        await expectNoHorizontalScroll(page);
        await expectAccessible(page);
      });
    }
  }
});
