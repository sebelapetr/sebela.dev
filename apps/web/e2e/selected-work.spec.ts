import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { startApi, startWebsite, type Started } from "./stack";

// Fixture values (e2e/fixtures/with-experience/): fictional work that exists only for these tests.
// Selected, in their shared homepage order: the route planner (a project with a case study), the
// answer checker (a built exploration without one), the ledger importer (a project without one),
// clinic scheduling (an older, closed experience's project with a case study) and the chunk
// comparison (a tested exploration with a case study). The records export is not selected, and
// tool scopes is only designed, so it never reaches the homepage. None of them has a homepage card
// or a cover, so every card shows the fallback: the first sentence as the teaser, no category, no
// facts, no external link and no image (selected-work-cards.spec.ts has the full cards).
const selected = [
  {
    name: "Route planner",
    activity: "Active",
    statusLine: "Feb 2024 – present",
    teaser: "Dispatchers planned every route by hand from a shared spreadsheet.",
    href: "/case-studies/projects/route-planner",
    link: "Explore case study: Route planner",
  },
  {
    name: "Answer checker",
    activity: "Archived",
    statusLine: "Built · Oct 2024 – Jan 2025",
    teaser: "A second pass that refuses answers its fictional sources do not support.",
    href: "/experience#exploration-answer-checker",
    link: "View the exploration: Answer checker",
  },
  {
    name: "Ledger importer",
    activity: "Archived",
    statusLine: "Jan – Nov 2022",
    teaser: "Every bank's statement format needed its own script.",
    href: "/experience#project-ledger-importer",
    link: "View the project: Ledger importer",
  },
  {
    name: "Clinic scheduling",
    activity: "Archived",
    statusLine: "Mar 2021 – Jun 2022",
    teaser: "Patients waited on the phone to book and clinics double-booked rooms.",
    href: "/case-studies/projects/clinic-scheduling",
    link: "Explore case study: Clinic scheduling",
  },
  {
    name: "Chunk comparison",
    activity: "Archived",
    statusLine: "Tested · May – Jun 2024",
    teaser: "Two chunking strategies compared on the same fictional question set.",
    href: "/case-studies/explorations/chunk-comparison",
    link: "Explore case study: Chunk comparison",
  },
] as const;

const widths = [360, 768, 1280] as const;
const schemes = ["light", "dark"] as const;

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

// Every link and button outside running text is at least 44 px tall (docs/design.md, Components);
// the contact block's email address is a link in its sentence.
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

/**
 * Waits until the page is hydrated: Next's router then marks its history entry. Before that, the
 * router replaces the entry with the address it started from, so a hash set earlier is lost.
 */
async function hydrated(page: Page) {
  await page.waitForFunction(
    () => (window.history.state as { __NA?: boolean } | null)?.__NA === true,
  );
}

function item(page: Page, anchor: string) {
  return page.locator(`[id="${anchor}"]`);
}

function experienceTrigger(page: Page, anchor: string) {
  return item(page, anchor).locator('[data-slot="timeline-trigger"]');
}

/**
 * The target is open, below the sticky header by the scroll margin, and has focus.
 */
async function expectOpenedAt(page: Page, anchor: string) {
  const target = item(page, anchor);
  await expect(target).toBeVisible();
  await expect(target).toBeInViewport();
  await expect(target).toBeFocused();
  const headerBottom = await page
    .getByRole("banner")
    .evaluate((element) => Math.round(element.getBoundingClientRect().bottom));
  // Scrolled to its own top with room below the header, not to the top of the experience around it.
  await expect
    .poll(() => target.evaluate((element) => Math.round(element.getBoundingClientRect().top)))
    .toBe(headerBottom + 32);
}

/**
 * Clicks a link to `anchor` placed on the experience page (none of its own links stays on the page
 * yet) and returns the page's scroll position in each frame of the second after the click.
 */
async function followInPageLink(page: Page, anchor: string): Promise<number[]> {
  await page.evaluate((hash) => {
    const link = document.createElement("a");
    link.href = `#${hash}`;
    link.textContent = "To the item";
    link.id = "in-page-link";
    link.style.cssText = "position:fixed;bottom:0;left:0;z-index:100;background:white;padding:12px";
    document.body.append(link);
    const sampled = { positions: [] as number[], done: false };
    (window as unknown as { sampled: typeof sampled }).sampled = sampled;
    link.addEventListener("click", () => {
      const started = performance.now();
      const sample = () => {
        sampled.positions.push(Math.round(window.scrollY));
        if (performance.now() - started < 1000) requestAnimationFrame(sample);
        else sampled.done = true;
      };
      requestAnimationFrame(sample);
    });
  }, anchor);
  await page.locator("#in-page-link").click();
  interface Sampled {
    sampled: { positions: number[]; done: boolean };
  }
  await expect
    .poll(() => page.evaluate(() => (window as unknown as Sampled).sampled.done))
    .toBe(true);
  return page.evaluate(() => (window as unknown as Sampled).sampled.positions);
}

test.describe("selected work and deep links into the experience page", () => {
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

  test("shows every selected record as a card, with a fallback for the ones without card or cover", async ({
    page,
  }) => {
    await page.goto(website.url);
    const section = page.getByRole("region", { name: "Selected work" });
    await expect(section.getByRole("heading", { level: 2 })).toHaveText("Selected work");

    const cards = section.locator('[data-slot="selected-work-item"]');
    await expect(cards.getByRole("heading", { level: 3 })).toHaveText(
      selected.map((work) => work.name),
    );
    for (const [index, work] of selected.entries()) {
      const card = cards.nth(index);
      await expect(card.locator('[data-slot="selected-work-activity"]')).toHaveText(work.activity);
      await expect(card.getByText(work.statusLine, { exact: true })).toBeVisible();
      await expect(card.getByText(work.teaser, { exact: true })).toBeVisible();
      // The old rows' parts are gone; nothing the record lacks is invented.
      for (const gone of ["Problem", "My role", "Result", "Independent R&D"]) {
        await expect(card).not.toContainText(gone);
      }
      await expect(card.locator("dl")).toHaveCount(0);
      await expect(card.locator("img")).toHaveCount(0);
      await expect(card.locator('[data-slot="selected-work-cover"]')).toHaveCount(0);
      await expect(card.getByRole("link")).toHaveCount(1);
      await expect(card.getByRole("link", { name: work.link })).toHaveAttribute("href", work.href);
    }
    // Not selected, or only designed: not on the homepage.
    await expect(section).not.toContainText("Records export");
    await expect(section).not.toContainText("Tool scopes");
    await expect(section.getByRole("link", { name: "View full experience" })).toHaveAttribute(
      "href",
      "/experience",
    );
    // Selected work is the first evidence after the hero and What I do (homepage-narrative.spec.ts
    // has the whole order).
    const order = await page
      .locator("main > section")
      .evaluateAll((sections) =>
        sections.map((element) => element.getAttribute("aria-labelledby")),
      );
    expect(order.slice(0, 4)).toEqual([
      "hero-heading",
      "what-i-do-heading",
      "selected-work-heading",
      "experience-snapshot-heading",
    ]);
  });

  test("shows the projects inside their own experience, each case study as a link to its page", async ({
    page,
  }) => {
    await page.goto(`${website.url}/experience`);
    const planner = item(page, "project-route-planner");
    await expect(item(page, "experience-fernway-lead-engineer")).toContainText("Route planner");
    // With a case study: the name, the period by month, the summary and the link, nothing else.
    await expect(planner.getByRole("heading", { level: 3 })).toHaveText("Route planner");
    await expect(planner).toContainText("Feb 2024 – present");
    await expect(planner).not.toContainText("February 1st");
    await expect(planner).toContainText("Plans the daily routes");
    await expect(planner.locator("dt")).toHaveCount(0);
    await expect(planner.getByRole("list")).toHaveCount(0);
    await expect(planner).not.toContainText("Dispatchers planned every route by hand");

    // The teaser links to the case study's own page; nothing of the case study is inline any more.
    await expect(
      planner.getByRole("link", { name: "Read the case study: Route planner" }),
    ).toHaveAttribute("href", "/case-studies/projects/route-planner");
    await expect(planner).toContainText("Read the case study");
    await expect(planner).not.toContainText("Lead engineer");
    await expect(page.getByRole("button", { name: /case study/u })).toHaveCount(0);
    await expect(page.locator('[data-slot="case-study-account"]')).toHaveCount(0);
    await expect(page.locator('[id^="case-study-"]')).toHaveCount(0);

    // Without a case study: the evidence shows, with no link to a page that does not exist.
    await experienceTrigger(page, "experience-pinecrest-senior-developer").click();
    const exportRow = item(page, "project-records-export");
    await expect(exportRow).toContainText("Jul 2022 – Mar 2023");
    await expect(exportRow).toContainText("Exports were assembled by hand");
    await expect(exportRow.locator("dt")).toHaveText(["Problem", "Solution", "Result"]);
    await expect(exportRow.getByRole("list", { name: "Records export technologies" })).toHaveText(
      "PHP",
    );
    await expect(exportRow.getByRole("link")).toHaveCount(0);
    await expect(exportRow.getByRole("button")).toHaveCount(0);

    // An experience without projects shows no projects list.
    await expect(
      item(page, "experience-morrow-studio-consultant").getByRole("list", { name: "Projects" }),
    ).toHaveCount(0);
  });

  test("sends an old link to a case study on the experience page to the case study's page", async ({
    page,
  }) => {
    await page.goto(website.url);
    await page.goto(`${website.url}/experience#case-study-clinic-scheduling`);
    await expect(page).toHaveURL(`${website.url}/case-studies/projects/clinic-scheduling`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Clinic scheduling");
    // The old address was replaced, not added: back leads to where the reader came from.
    await page.goBack();
    await expect(page).toHaveURL(`${website.url}/`);

    await page.goto(`${website.url}/experience#exploration-tool-scopes--case-study`);
    await expect(page).toHaveURL(`${website.url}/case-studies/explorations/tool-scopes`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tool scopes");
  });

  test("opens a project inside a closed experience on a direct load", async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 900 });
    await page.goto(`${website.url}/experience#project-clinic-scheduling`);
    await expect(experienceTrigger(page, "experience-pinecrest-senior-developer")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await expectOpenedAt(page, "project-clinic-scheduling");
    // Nothing unrelated opened.
    await expect(experienceTrigger(page, "experience-pinecrest-developer")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    // Hydration kept it open and in place.
    await hydrated(page);
    await expectOpenedAt(page, "project-clinic-scheduling");

    // The target is in the tab order's flow: the next Tab reaches its own case study link.
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("link", { name: "Read the case study: Clinic scheduling" }),
    ).toBeFocused();

    await page.goto(`${website.url}/experience#project-records-export`);
    await expectOpenedAt(page, "project-records-export");
  });

  test("follows a homepage teaser to the case study's page by client navigation", async ({
    page,
  }) => {
    await page.goto(website.url);
    await hydrated(page);
    // Mark the document: a client navigation keeps it, a full load would not.
    await page.evaluate(() => {
      (window as unknown as { marker: boolean }).marker = true;
    });
    await page.getByRole("link", { name: "Explore case study: Chunk comparison" }).click();
    await expect(page).toHaveURL(`${website.url}/case-studies/explorations/chunk-comparison`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Chunk comparison");
    expect(await page.evaluate(() => (window as unknown as { marker?: boolean }).marker)).toBe(
      true,
    );

    // Back to the homepage, then forward again.
    await page.goBack();
    await expect(page.getByRole("region", { name: "Selected work" })).toBeVisible();
    await page.goForward();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Chunk comparison");
  });

  test("follows a homepage teaser without a case study to the exact item", async ({ page }) => {
    await page.goto(website.url);
    await hydrated(page);
    await page.getByRole("link", { name: "View the exploration: Answer checker" }).click();
    await expect(page).toHaveURL(/\/experience#exploration-answer-checker$/u);
    await expectOpenedAt(page, "exploration-answer-checker");
  });

  test("opens what a hash change names, and again on back and forward", async ({ page }) => {
    await page.goto(`${website.url}/experience`);
    await hydrated(page);
    await page.evaluate(() => {
      window.location.hash = "project-ledger-importer";
    });
    await expect(experienceTrigger(page, "experience-open-ledger-kit-maintainer")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await expectOpenedAt(page, "project-ledger-importer");

    await page.evaluate(() => {
      window.location.hash = "project-clinic-scheduling";
    });
    await expectOpenedAt(page, "project-clinic-scheduling");

    // Close what the hash opened, then go back and forward: the history entry opens it again.
    await experienceTrigger(page, "experience-open-ledger-kit-maintainer").click();
    await page.goBack();
    await expect(page).toHaveURL(/#project-ledger-importer$/u);
    await expectOpenedAt(page, "project-ledger-importer");
    await page.goForward();
    await expect(page).toHaveURL(/#project-clinic-scheduling$/u);
    await expectOpenedAt(page, "project-clinic-scheduling");
  });

  test("leaves the page usable and opens nothing for an unknown anchor", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`${website.url}/experience#case-study-records-export`);
    await hydrated(page);
    for (const anchor of [
      "experience-open-ledger-kit-maintainer",
      "experience-harbor-clinic-booking",
      "experience-pinecrest-senior-developer",
      "experience-pinecrest-developer",
    ]) {
      await expect(experienceTrigger(page, anchor)).toHaveAttribute("aria-expanded", "false");
    }
    // Records export has no case study, so the old anchor has nowhere to send the reader.
    await expect(page).toHaveURL(`${website.url}/experience#case-study-records-export`);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);

    // Still usable: an experience opens on click.
    await experienceTrigger(page, "experience-pinecrest-developer").click();
    await expect(experienceTrigger(page, "experience-pinecrest-developer")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await page.goto(`${website.url}/experience#project-removed-long-ago`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Experience");
    expect(errors).toEqual([]);
  });

  test("scrolls smoothly to an item a link on the page names, with its address, history and focus", async ({
    page,
  }) => {
    await page.goto(`${website.url}/experience`);
    await hydrated(page);
    const before = await page.evaluate(() => window.history.length);
    const positions = await followInPageLink(page, "project-clinic-scheduling");
    await expect(page).toHaveURL(/\/experience#project-clinic-scheduling$/u);
    await expectOpenedAt(page, "project-clinic-scheduling");
    // On its way: the frames show positions between the start and the target.
    const final = Math.max(...positions);
    expect(positions.filter((top) => top > 0 && top < final).length).toBeGreaterThan(1);
    // A new history entry, as the browser adds for a link: back leaves the item's address.
    expect(await page.evaluate(() => window.history.length)).toBe(before + 1);
    await page.goBack();
    await expect(page).toHaveURL(`${website.url}/experience`);
    await page.goForward();
    await expectOpenedAt(page, "project-clinic-scheduling");
  });

  test("jumps at once to an item a link on the page names when reduced motion is requested", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`${website.url}/experience`);
    await hydrated(page);
    const positions = await followInPageLink(page, "project-ledger-importer");
    await expect(page).toHaveURL(/\/experience#project-ledger-importer$/u);
    await expectOpenedAt(page, "project-ledger-importer");
    // From the start straight to the target, nothing in between.
    expect(new Set(positions).size).toBeLessThanOrEqual(2);
  });

  test("leaves the skip link to the browser on the experience page", async ({ page }) => {
    await page.goto(`${website.url}/experience`);
    await hydrated(page);
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(`${website.url}/experience#main-content`);
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement?.closest("main") !== null)).toBe(true);
  });

  test("jumps at once to the target when reduced motion is requested", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`${website.url}/experience`);
    await hydrated(page);
    await page.evaluate(() => {
      window.location.hash = "project-clinic-scheduling";
    });
    // No smooth scrolling: the very next frames already show the target at its place.
    await expectOpenedAt(page, "project-clinic-scheduling");
    expect(
      await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior),
    ).toBe("auto");
  });

  for (const scheme of schemes) {
    for (const width of widths) {
      test(`fits ${String(width)} px in ${scheme} mode without violations`, async ({
        page,
      }, testInfo) => {
        await page.emulateMedia({ colorScheme: scheme });
        await page.setViewportSize({ width, height: 900 });

        await page.goto(website.url);
        await expect(page.getByRole("region", { name: "Selected work" })).toBeVisible();
        await page.mouse.move(0, 0);
        await expectNoHorizontalScroll(page);
        await expectAccessible(page);
        await expectTouchTargets(page);
        await page.screenshot({
          path: testInfo.outputPath(`selected-work-${String(width)}-${scheme}.png`),
          fullPage: true,
        });

        await page.goto(`${website.url}/experience#project-clinic-scheduling`);
        await expectOpenedAt(page, "project-clinic-scheduling");
        // Out of the focus state, so the picture shows the page at rest.
        await page.evaluate(() => {
          (document.activeElement as HTMLElement | null)?.blur();
        });
        await page.mouse.move(0, 0);
        await expectNoHorizontalScroll(page);
        await expectAccessible(page);
        await expectTouchTargets(page);
        await page.screenshot({
          path: testInfo.outputPath(`experience-project-${String(width)}-${scheme}.png`),
        });
        await page.screenshot({
          path: testInfo.outputPath(`experience-project-full-${String(width)}-${scheme}.png`),
          fullPage: true,
        });
      });
    }
  }
});

test.describe("homepage without selected work", () => {
  test("leaves the block out rather than showing filler", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("region", { name: "Selected work" })).toHaveCount(0);
    await expect(page.getByText("Selected work")).toHaveCount(0);
  });
});
