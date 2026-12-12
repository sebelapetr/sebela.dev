// The person's photo in the CV's header: beside the name, the headline and the contacts on screen
// and in print, sized for paper and within the first printed page; nothing in its place without a
// usable photo. Checked on the fictional demo seed (Alex Novara, a full CV with a photo), on
// e2e/fixtures/without-photo/ (Robin Ash Moor, no photo) and on e2e/fixtures/with-photo/ with the
// photo's stored file gone.
import { readdir, readFile, rename } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

import { fixtureFolder, startApi, startWebsite, type Started, type StartedApi } from "./stack";

const demoSeed = fileURLToPath(new URL("../../../packages/db/seed/demo", import.meta.url));
const demoPhotoAlt = "A placeholder portrait of the fictional Alex Novara.";
const portraitPath = join(fixtureFolder("with-photo"), "files", "portrait.png");

const widths = [360, 768, 1280] as const;
const schemes = ["light", "dark"] as const;
const photoSlot = 'main header [data-slot="cv-photo"]';
/** An A4 page's height at 96 dpi less Chromium's default print margins (about 1 cm each). */
const firstPageHeight = 1123 - 2 * 38;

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

/** Waits until the image's file has loaded completely. */
async function expectLoaded(image: Locator) {
  await expect
    .poll(() =>
      image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0),
    )
    .toBe(true);
}

/** Checks that the image is shown at its file's own aspect ratio, never stretched. */
async function expectOwnAspect(image: Locator) {
  const { rendered, natural } = await image.evaluate((element: HTMLImageElement) => ({
    rendered: element.getBoundingClientRect().height / element.getBoundingClientRect().width,
    natural: element.naturalHeight / element.naturalWidth,
  }));
  expect(rendered).toBeCloseTo(natural, 2);
}

/** The bounding boxes of the header's photo, heading, headline and contacts. */
async function headerBoxes(page: Page) {
  const box = async (locator: Locator) => {
    const found = await locator.boundingBox();
    if (found === null) throw new Error("Not rendered");
    return found;
  };
  const header = page.locator("main header").first();
  return {
    photo: await box(page.locator(photoSlot)),
    name: await box(header.getByRole("heading", { level: 1 })),
    headline: await box(header.locator("p").first()),
    contacts: await box(header.getByRole("list", { name: "Contacts" })),
    header: await box(header),
  };
}

/** Checks that the photo sits to the right of the text, from the top of the header. */
async function expectPhotoBeside(page: Page) {
  const { photo, name, headline, contacts, header } = await headerBoxes(page);
  for (const text of [name, headline, contacts]) {
    expect(photo.x).toBeGreaterThanOrEqual(text.x + text.width);
  }
  expect(Math.round(photo.y)).toBe(Math.round(header.y));
  expect(photo.y + photo.height).toBeLessThanOrEqual(header.y + header.height + 0.5);
}

test.describe("CV photo on the demo seed", () => {
  let api: StartedApi;
  let website: Started;

  test.beforeAll(async () => {
    api = await startApi("with-experience", { seedFolder: demoSeed });
    website = await startWebsite(api.url);
  });

  test.afterAll(async () => {
    await website.stop();
    await api.stop();
  });

  test("shows the photo with its alt text, preloaded, beside the name, headline and contacts", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`${website.url}/cv`);

    const photo = page.locator(photoSlot);
    await expect(photo).toHaveCount(1);
    await expect(page.getByRole("img", { name: demoPhotoAlt })).toBeVisible();
    await expect(page.locator('link[rel="preload"][as="image"]')).toHaveCount(1);
    await expectLoaded(photo);
    await expectPhotoBeside(page);
    await expectOwnAspect(photo);
  });

  for (const scheme of schemes) {
    for (const width of widths) {
      test(`fits ${String(width)} px in ${scheme} mode with the photo beside the header`, async ({
        page,
      }, testInfo) => {
        await page.emulateMedia({ colorScheme: scheme });
        await page.setViewportSize({ width, height: 900 });
        await page.goto(`${website.url}/cv`);
        await page.mouse.move(0, 0);
        await expectLoaded(page.locator(photoSlot));
        await expectPhotoBeside(page);
        await expectNoHorizontalScroll(page);
        await expectAccessible(page);
        await page
          .locator("main header")
          .first()
          .screenshot({
            path: testInfo.outputPath(`cv-photo-header-${String(width)}-${scheme}.png`),
          });
        await page.screenshot({
          path: testInfo.outputPath(`cv-photo-${String(width)}-${scheme}.png`),
        });
      });
    }
  }

  for (const scheme of schemes) {
    test(`prints the photo sized for paper on the first page in the ${scheme} scheme`, async ({
      page,
    }, testInfo) => {
      await page.emulateMedia({ media: "screen", colorScheme: scheme });
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(`${website.url}/cv`);
      await expectLoaded(page.locator(photoSlot));
      await page.emulateMedia({ media: "print", colorScheme: scheme });

      await expect(page.getByRole("img", { name: demoPhotoAlt })).toBeVisible();
      const { photo, header } = await headerBoxes(page);
      // 124 px (about 33 mm) wide on paper, at the photo's own aspect ratio.
      expect(Math.round(photo.width)).toBe(124);
      await expectOwnAspect(page.locator(photoSlot));
      await expectPhotoBeside(page);
      expect(header.y + header.height).toBeLessThan(firstPageHeight);

      await page.screenshot({
        path: testInfo.outputPath(`cv-photo-print-${scheme}.png`),
        fullPage: true,
      });
      await page.pdf({ path: testInfo.outputPath(`cv-photo-print-${scheme}.pdf`), format: "A4" });
    });
  }
});

test.describe("CV without a photo", () => {
  let api: StartedApi;
  let website: Started;

  test.beforeAll(async () => {
    api = await startApi("without-photo");
    website = await startWebsite(api.url);
  });

  test.afterAll(async () => {
    await website.stop();
    await api.stop();
  });

  test("shows nothing in the photo's place", async ({ page }, testInfo) => {
    for (const media of ["screen", "print"] as const) {
      await page.emulateMedia({ media });
      await page.goto(`${website.url}/cv`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Robin Ash Moor");
      await expect(page.locator("main header img")).toHaveCount(0);
      await expect(page.locator("main header [aria-hidden]")).toHaveCount(0);
    }
    await page.emulateMedia({ media: "screen" });
    await page
      .locator("main header")
      .first()
      .screenshot({
        path: testInfo.outputPath("cv-without-photo-header.png"),
      });
  });
});

test.describe("CV photo whose file is gone", () => {
  let api: StartedApi;
  let website: Started;
  let stored: string[] = [];

  test.beforeAll(async () => {
    // A new API stores the portrait under a new key, so no optimized copy of it exists yet.
    api = await startApi("with-photo");
    website = await startWebsite(api.url);
    const expected = await readFile(portraitPath);
    for (const entry of await readdir(api.storage, { withFileTypes: true, recursive: true })) {
      if (!entry.isFile()) continue;
      const path = join(entry.parentPath, entry.name);
      if ((await readFile(path)).equals(expected)) stored.push(path);
    }
    expect(stored.length).toBeGreaterThan(0);
    for (const path of stored) await rename(path, `${path}.away`);
  });

  test.afterAll(async () => {
    for (const path of stored) await rename(`${path}.away`, path);
    stored = [];
    await website.stop();
    await api.stop();
  });

  test("leaves nothing in the photo's place, never a broken image", async ({ page }) => {
    // The server renders the photo (its media is still usable); only its file fails to load.
    const response = await page.goto(`${website.url}/cv`);
    expect(await response?.text()).toContain('data-slot="cv-photo"');
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Jordan Vale");
    await expect(page.locator("main header img")).toHaveCount(0);
    await expectNoHorizontalScroll(page);
  });
});
