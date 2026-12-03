// A case study's gallery block against a real API with the with-experience fixture. A seed cannot
// name uploaded images, so the clinic scheduling case study gets two galleries over the
// authenticated API before the website starts: the fixture's organization logos stand in for
// screenshots, the Open Ledger Kit logo with its dark variant.
import { randomBytes } from "node:crypto";
import { mkdir, readFile, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

import { startApi, startWebsite, type Started } from "./stack";

const SITE = "https://site.example.test";
const scratch = fileURLToPath(new URL("../../../.tmp/", import.meta.url));
const CLINIC = "/case-studies/projects/clinic-scheduling";
const GRID = "Booking screens";
const ROW = "Clinic calendars";

const captions = ["The fictional sign-in.", "The fictional ledger, dark in the dark theme."];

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

function gallery(page: Page, name: string): Locator {
  return page.locator('[data-slot="case-study-gallery-block"]').filter({
    has: page.getByRole("heading", { name, exact: true }),
  });
}

function thumbnails(page: Page, name: string): Locator {
  return gallery(page, name).locator('[data-slot="case-study-gallery-thumbnail"]');
}

/** The tops of a gallery's thumbnails, rounded, so items on one row share a top. */
async function rowsOf(list: Locator): Promise<number> {
  const tops = await list
    .locator(":scope > li")
    .evaluateAll((items) => items.map((item) => Math.round(item.getBoundingClientRect().top)));
  return new Set(tops).size;
}

test.describe("a case study's gallery", () => {
  let api: Started;
  let website: Started;
  let keyFile: string;

  test.beforeAll(async () => {
    await mkdir(scratch, { recursive: true });
    keyFile = `${scratch}e2e-api-key-${randomBytes(6).toString("hex")}`;
    api = await startApi("with-experience", { keyFile });
    const key = (await readFile(keyFile, "utf8")).trim();
    const logos: Record<string, { logoId: string; logoDarkId: string | null }> = {};
    for (const slug of ["fernway-logistics", "open-ledger-kit", "pinecrest-health"]) {
      const response = await fetch(`${api.url}/v1/organizations/${slug}`);
      expect(response.ok).toBe(true);
      logos[slug] = (await response.json()) as { logoId: string; logoDarkId: string | null };
    }
    const fernway = logos["fernway-logistics"];
    const ledger = logos["open-ledger-kit"];
    const pinecrest = logos["pinecrest-health"];
    if (fernway === undefined || ledger === undefined || pinecrest === undefined) {
      throw new Error("the fixture's logos are missing");
    }
    expect(ledger.logoDarkId).not.toBeNull();
    const response = await fetch(`${api.url}/v1/projects/clinic-scheduling/case-study`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        blocks: [
          {
            type: "markdown",
            props: { text: "## Context\n\nThree **fictional** clinics shared one calendar." },
          },
          {
            type: "gallery",
            props: {
              heading: GRID,
              intro: "The fictional booking flow, screen by screen.",
              items: [
                { imageId: fernway.logoId, alt: "The fictional sign-in", caption: captions[0] },
                {
                  imageId: ledger.logoId,
                  imageDarkId: ledger.logoDarkId,
                  alt: "The fictional ledger",
                  caption: captions[1],
                },
                { imageId: pinecrest.logoId, alt: "The fictional clinic list" },
                { imageId: fernway.logoId, alt: "The fictional confirmation" },
              ],
            },
          },
          {
            type: "gallery",
            props: {
              heading: ROW,
              layout: "row",
              items: [
                { imageId: pinecrest.logoId, alt: "The fictional north clinic's calendar" },
                { imageId: fernway.logoId, alt: "The fictional south clinic's calendar" },
                { imageId: ledger.logoId, alt: "The fictional east clinic's calendar" },
              ],
            },
          },
        ],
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

  for (const scheme of ["light", "dark"] as const) {
    test(`lays the thumbnails out at every width without horizontal scroll (${scheme})`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: scheme });
      const grid = gallery(page, GRID).locator('[data-slot="case-study-gallery"]');
      const row = gallery(page, ROW).locator('[data-slot="case-study-gallery"]');
      const dialog = page.getByRole("dialog", { name: GRID });
      const shot = (name: string) => test.info().outputPath(`case-study-gallery-${name}.png`);
      for (const [width, gridRows, rowRows] of [
        [360, 4, 1],
        [768, 2, 1],
        [1280, 2, 1],
      ] as const) {
        await page.setViewportSize({ width, height: 900 });
        if (width === 360) await page.goto(`${website.url}${CLINIC}`);
        await expect(thumbnails(page, GRID)).toHaveCount(4);
        await expectNoHorizontalScroll(page);
        // One column on a phone; two columns for four thumbnails, three for three, from md.
        expect(await rowsOf(grid)).toBe(gridRows);
        expect(await rowsOf(row)).toBe(rowRows);
        // A row scrolls sideways on a phone and fits from md.
        const sideways = await row.evaluate((list) => list.scrollWidth > list.clientWidth);
        expect(sideways).toBe(width === 360);
        if (width !== 768) await expectAccessible(page);
        await page.screenshot({ path: shot(`${String(width)}-${scheme}`), fullPage: true });

        await thumbnails(page, GRID).nth(1).click();
        await expect(dialog).toBeVisible();
        await expectNoHorizontalScroll(page);
        if (width === 360) await expectAccessible(page);
        await page.screenshot({ path: shot(`dialog-${String(width)}-${scheme}`) });
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();

        await page.emulateMedia({ media: "print" });
        await page.screenshot({ path: shot(`print-${String(width)}-${scheme}`), fullPage: true });
        await page.emulateMedia({ media: "screen" });
      }
      await expect(gallery(page, GRID).getByText(captions[0] ?? "")).toBeVisible();
      await expect(
        gallery(page, GRID).getByRole("img", { name: "The fictional ledger" }),
      ).toBeVisible();
    });
  }

  test("asks for no large image before a thumbnail is opened", async ({ page }) => {
    await page.goto(`${website.url}${CLINIC}`);
    await expect(thumbnails(page, GRID)).toHaveCount(4);
    await expect(page.locator('[data-slot^="case-study-gallery-large"]')).toHaveCount(0);
  });

  test("opens an image large, moves with the arrow keys and closes with Escape", async ({
    page,
  }) => {
    await page.goto(`${website.url}${CLINIC}`);
    const dialog = page.getByRole("dialog", { name: GRID });
    await expect(dialog).toBeHidden();
    const first = thumbnails(page, GRID).first();
    await expect(first).toHaveAccessibleName("Enlarge: The fictional sign-in");
    await first.click();

    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Close" })).toBeFocused();
    await expect(dialog).toContainText("Image 1 of 4");
    const large = dialog.locator('[data-slot="case-study-gallery-large"]');
    await expect(large).toHaveAttribute("alt", "The fictional sign-in");
    await expect(dialog.getByText(captions[0] ?? "")).toBeVisible();
    // The whole image, never cropped and never larger than the screen.
    const fit = await large.evaluate((element) => {
      const image = element as HTMLImageElement;
      const box = image.getBoundingClientRect();
      return {
        fill: getComputedStyle(image).objectFit,
        inside: box.right <= window.innerWidth && box.bottom <= window.innerHeight,
      };
    });
    expect(fit).toEqual({ fill: "fill", inside: true });
    await expectAccessible(page);

    await page.keyboard.press("ArrowRight");
    await expect(dialog).toContainText("Image 2 of 4");
    await expect(large).toHaveAttribute("alt", "The fictional ledger");
    await expect(dialog.getByText(captions[1] ?? "")).toBeVisible();
    // Previous from the first image wraps around to the last.
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await expect(dialog).toContainText("Image 4 of 4");
    await expect(large).toHaveAttribute("alt", "The fictional confirmation");
    await dialog.getByRole("button", { name: "Next image" }).click();
    await expect(dialog).toContainText("Image 1 of 4");
    await dialog.getByRole("button", { name: "Previous image" }).click();
    await expect(dialog).toContainText("Image 4 of 4");

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    // Focus returns to the thumbnail of the image last shown.
    await expect(thumbnails(page, GRID).nth(3)).toBeFocused();
    await expect(page.locator('[data-slot^="case-study-gallery-large"]')).toHaveCount(0);
  });

  test("closes with the close button and with a click outside the image", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto(`${website.url}${CLINIC}`);
    const dialog = page.getByRole("dialog", { name: GRID });
    const second = thumbnails(page, GRID).nth(1);

    await second.click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(dialog).toBeHidden();
    await expect(second).toBeFocused();

    await second.click();
    await expect(dialog).toBeVisible();
    // A click on the image itself keeps the dialog open.
    await dialog.locator('[data-slot="case-study-gallery-large"]').click();
    await expect(dialog).toBeVisible();
    // The space between Previous and Next is part of the controls and keeps the dialog open.
    const controls = dialog.getByRole("button", { name: "Next image" }).locator("..");
    await controls.click();
    await expect(dialog).toBeVisible();
    // The square logo leaves empty space above and below it on a phone.
    const stage = dialog.locator("[data-gallery-outside]").first();
    await stage.click({ position: { x: 4, y: 4 } });
    await expect(dialog).toBeHidden();
    await expect(second).toBeFocused();
  });

  test("adds no history entry: after the dialog, one back leaves the case study", async ({
    page,
  }) => {
    await page.goto(`${website.url}/experience`);
    await page.goto(`${website.url}${CLINIC}`);
    const before = await page.evaluate(() => history.length);
    const dialog = page.getByRole("dialog", { name: GRID });
    await thumbnails(page, GRID).first().click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await expect(dialog).toContainText("Image 2 of 4");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await thumbnails(page, GRID).nth(1).click();
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(dialog).toBeHidden();
    expect(await page.evaluate(() => history.length)).toBe(before);
    expect(page.url()).toBe(`${website.url}${CLINIC}`);

    await page.goBack();
    await expect(page).toHaveURL(`${website.url}/experience`);
  });

  test("shows the dark variant in the dark theme, thumbnail and large", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto(`${website.url}${CLINIC}`);
    // The dark variant is its own image, not the light one again.
    const ledger = gallery(page, GRID).locator('img[alt="The fictional ledger"]');
    await expect(ledger).toHaveCount(2);
    const [lightThumbnail, darkThumbnail] = [ledger.first(), ledger.last()];
    await expect(lightThumbnail).toBeHidden();
    await expect(darkThumbnail).toBeVisible();
    expect(await darkThumbnail.getAttribute("src")).not.toBe(
      await lightThumbnail.getAttribute("src"),
    );

    await thumbnails(page, GRID).nth(1).click();
    const dialog = page.getByRole("dialog", { name: GRID });
    const light = dialog.locator('[data-slot="case-study-gallery-large"]');
    const dark = dialog.locator('[data-slot="case-study-gallery-large-dark"]');
    await expect(dark).toBeVisible();
    await expect(light).toBeHidden();
    expect(await dark.getAttribute("src")).not.toBe(await light.getAttribute("src"));
    // Served at the high quality, so a screenshot's text stays sharp.
    const src = await dark.getAttribute("src");
    expect(new URL(src ?? "", website.url).searchParams.get("q")).toBe("90");
  });

  test("prints the thumbnails and captions, never the dialog", async ({ page }) => {
    await page.goto(`${website.url}${CLINIC}`);
    await thumbnails(page, GRID).first().click();
    const dialog = page.getByRole("dialog", { name: GRID });
    await expect(dialog).toBeVisible();

    await page.emulateMedia({ media: "print" });
    await expect(dialog).toBeHidden();
    for (const name of [GRID, ROW]) {
      const images = gallery(page, name).getByRole("img");
      for (const image of await images.all()) {
        if ((await image.getAttribute("class"))?.includes("dark:block") === true) continue;
        await expect(image).toBeVisible();
      }
    }
    const list = gallery(page, GRID).locator('[data-slot="case-study-gallery"]');
    for (const caption of captions) {
      await expect(list.getByText(caption)).toBeVisible();
    }
  });
});
