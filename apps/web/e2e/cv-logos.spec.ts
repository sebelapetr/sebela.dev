// The CV's optional logos, switched by the person's `cvShowLogos`. Off (the default), the CV shows
// no logo and reads no media; on, each experience's organization logo and each education record's
// logo shows small at the end of its title line: on screen the dark theme shows the dark-theme
// variant where the record has one, the light theme the logo; print always shows the logo, in both
// colour schemes, and the printed CV keeps its height and its page count. Checked on the fictional
// e2e/fixtures/with-experience/ (Casey Morrow) and on the fictional demo seed. Each block switches
// the logos on with a write between two websites it starts in turn, so a page never comes from a
// cache filled before the write.
import { randomBytes } from "node:crypto";
import { mkdir, readFile, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { startApi, startWebsite, type Started } from "./stack";

const scratch = fileURLToPath(new URL("../../../.tmp/", import.meta.url));
const demoSeed = fileURLToPath(new URL("../../../packages/db/seed/demo", import.meta.url));

// The fixture's CV rows in their lists' order, and what each has: no logo (Morrow Studio, Harbor
// Clinic, the course), a logo only, or a logo with a dark-theme variant (Example University's
// crest, the milestone). Open Ledger Kit's logo has a variant too; its experience is not on the CV
// until the last test puts it there.
type RowLogo = "none" | "logo" | "variant";
const fixtureRows: Record<string, readonly RowLogo[]> = {
  Experience: ["logo", "none", "none", "logo", "logo"],
  Education: ["variant"],
  Certifications: ["logo"],
  Courses: ["none"],
  Milestones: ["variant"],
};

const widths = [360, 768, 1280] as const;
const schemes = ["light", "dark"] as const;
const logoSlots = '[data-slot^="cv-logo"]';
const lightSlot = '[data-slot="cv-logo"]';
const darkSlot = '[data-slot="cv-logo-dark"]';

test.describe.configure({ mode: "serial" });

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

/** A CV row list's direct rows. */
function rows(page: Page, name: string) {
  return page.getByRole("list", { name, exact: true }).locator(":scope > li");
}

/**
 * Checks that every logo loads eagerly and completely without being scrolled into view, so a
 * browser's print of the page never misses one below the fold.
 */
async function expectLogosLoaded(page: Page) {
  for (const logo of await page.locator(logoSlots).all()) {
    await expect(logo).toHaveAttribute("loading", "eager");
    await expect
      .poll(() =>
        logo.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth),
      )
      .toBeGreaterThan(0);
  }
}

/** The printed CV: every row's height, and the A4 PDF's page count. */
async function printed(page: Page, url: string, path: string) {
  await page.emulateMedia({ media: "screen", colorScheme: "light" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${url}/cv`);
  await expectLogosLoaded(page);
  await page.emulateMedia({ media: "print" });
  const heights = await page
    .locator("main ol > li")
    .evaluateAll((items) => items.map((item) => Math.round(item.getBoundingClientRect().height)));
  const pdf = await page.pdf({ path, format: "A4" });
  const pages = pdf.toString("latin1").match(/\/Type\s*\/Page(?!s)/gu)?.length ?? 0;
  expect(pages).toBeGreaterThan(0);
  return { heights, pages };
}

/** An API on `seedFolder` (the fixture's by default) whose person the test can write. */
function serveSwitchable(seedFolder?: string) {
  const state: {
    api?: Started;
    key?: string;
    keyFile?: string;
    website?: Started | undefined;
  } = {};
  test.beforeAll(async () => {
    await mkdir(scratch, { recursive: true });
    state.keyFile = `${scratch}e2e-api-key-${randomBytes(6).toString("hex")}`;
    state.api = await startApi("with-experience", {
      keyFile: state.keyFile,
      ...(seedFolder === undefined ? {} : { seedFolder }),
    });
    state.key = (await readFile(state.keyFile, "utf8")).trim();
    state.website = await startWebsite(state.api.url);
  });
  test.afterAll(async () => {
    await state.website?.stop();
    await state.api?.stop();
    if (state.keyFile !== undefined) await rm(state.keyFile, { force: true });
  });
  return {
    get url() {
      if (state.website === undefined) throw new Error("The website has not started");
      return state.website.url;
    },
    /** Writes the switch, then serves a new website, so no page comes from the old one's cache. */
    async switchLogos(on: boolean) {
      await this.write("/v1/person", { cvShowLogos: on });
    },
    /** Writes `body` to `path`, then serves a new website, so no page comes from an old cache. */
    async write(path: string, body: Record<string, unknown>) {
      if (state.api === undefined || state.key === undefined) throw new Error("No API");
      const response = await fetch(`${state.api.url}${path}`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${state.key}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      expect(response.status, `PATCH ${path}`).toBe(200);
      await state.website?.stop();
      state.website = undefined;
      state.website = await startWebsite(state.api.url);
    },
  };
}

test.describe("CV logos on the fictional fixture", () => {
  const site = serveSwitchable();
  let off: { heights: number[]; pages: number } | undefined;

  test("with the switch off, shows no logo and reads no media", async ({ page }, testInfo) => {
    const media: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/_next/image")) media.push(request.url());
    });
    for (const scheme of schemes) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(`${site.url}/cv`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Casey Morrow");
      await expect(page.locator("main img")).toHaveCount(0);
    }
    expect(media).toEqual([]);
    off = await printed(page, site.url, testInfo.outputPath("cv-logos-off.pdf"));
  });

  test("with the switch on, shows each logo small at the end of its title line, in the theme's variant", async ({
    page,
  }) => {
    await site.switchLogos(true);
    // Where each row's visible logo sits, per scheme: switching the theme moves nothing.
    const boxes = new Map<string, Map<string, unknown>>();
    for (const scheme of schemes) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(`${site.url}/cv`);
      const placed = new Map<string, unknown>();
      boxes.set(scheme, placed);
      for (const [name, expected] of Object.entries(fixtureRows)) {
        const items = rows(page, name);
        await expect(items).toHaveCount(expected.length);
        for (const [index, has] of expected.entries()) {
          const row = items.nth(index);
          const label = `${name} ${String(index)} (${scheme})`;
          // Both variants are rendered where there is one; CSS shows the theme's.
          await expect(row.locator(lightSlot), label).toHaveCount(has === "none" ? 0 : 1);
          await expect(row.locator(darkSlot), label).toHaveCount(has === "variant" ? 1 : 0);
          // Decorative beside the name it shows: never announced.
          await expect(row.getByRole("img")).toHaveCount(0);
          if (has === "none") continue;
          const shown = scheme === "dark" && has === "variant" ? darkSlot : lightSlot;
          const logo = row.locator(shown);
          await expect(row.locator(logoSlots).filter({ visible: true }), label).toHaveCount(1);
          await expect(logo, label).toBeVisible();
          await expect(logo).toHaveAttribute("alt", "");
          // Small, on the title's first line and after it.
          const [logoBox, titleBox] = await Promise.all([
            logo.boundingBox(),
            row.getByRole("heading", { level: 3 }).boundingBox(),
          ]);
          expect(logoBox?.height).toBe(16);
          expect(logoBox?.y ?? 0).toBeGreaterThanOrEqual(titleBox?.y ?? 0);
          expect((logoBox?.y ?? 0) + (logoBox?.height ?? 0)).toBeLessThanOrEqual(
            (titleBox?.y ?? 0) + 28,
          );
          expect(logoBox?.x ?? 0).toBeGreaterThan(titleBox?.x ?? 0);
          placed.set(`${name} ${String(index)}`, { box: logoBox, title: titleBox });
        }
      }
      await expectLogosLoaded(page);
    }
    // The variant fills the logo's own box, so the dark theme moves nothing.
    expect(boxes.get("dark")).toEqual(boxes.get("light"));
    // The dark variant is another file than the logo.
    await page.emulateMedia({ colorScheme: "dark" });
    const variantRow = rows(page, "Education").nth(0);
    expect(await variantRow.locator(darkSlot).getAttribute("src")).not.toBe(
      await variantRow.locator(lightSlot).getAttribute("src"),
    );
    // The titles read as before.
    await expect(rows(page, "Experience").getByRole("heading", { level: 3 }).first()).toHaveText(
      "Lead engineer · Fernway Logistics",
    );
  });

  for (const scheme of schemes) {
    test(`in print media in the ${scheme} scheme, shows each row's logo, never a dark variant`, async ({
      page,
    }) => {
      await page.emulateMedia({ media: "screen", colorScheme: scheme });
      await page.goto(`${site.url}/cv`);
      await expectLogosLoaded(page);
      await page.emulateMedia({ media: "print", colorScheme: scheme });
      for (const [name, expected] of Object.entries(fixtureRows)) {
        const items = rows(page, name);
        for (const [index, has] of expected.entries()) {
          const row = items.nth(index);
          const label = `${name} ${String(index)}`;
          await expect(row.locator(logoSlots).filter({ visible: true }), label).toHaveCount(
            has === "none" ? 0 : 1,
          );
          if (has === "none") continue;
          await expect(row.locator(lightSlot), label).toBeVisible();
          expect((await row.locator(lightSlot).boundingBox())?.height).toBe(16);
        }
      }
      await expect(page.locator(darkSlot).filter({ visible: true })).toHaveCount(0);
    });
  }

  test("prints the logos without adding height or pages", async ({ page }, testInfo) => {
    const on = await printed(page, site.url, testInfo.outputPath("cv-logos-on.pdf"));
    await expect(page.locator(logoSlots).filter({ visible: true })).toHaveCount(6);
    await expect(page.locator(darkSlot).filter({ visible: true })).toHaveCount(0);
    expect(on).toEqual(off);
  });

  for (const scheme of schemes) {
    for (const width of widths) {
      test(`with the switch on, fits ${String(width)} px in ${scheme} mode without violations`, async ({
        page,
      }, testInfo) => {
        await page.emulateMedia({ colorScheme: scheme });
        await page.setViewportSize({ width, height: 900 });
        await page.goto(`${site.url}/cv`);
        await expectLogosLoaded(page);
        await page.evaluate(() => {
          window.scrollTo(0, 0);
        });
        await page.mouse.move(0, 0);
        await expectNoHorizontalScroll(page);
        await expectAccessible(page);
        await page.screenshot({
          path: testInfo.outputPath(`cv-logos-${String(width)}-${scheme}.png`),
          fullPage: true,
        });
      });
    }
  }

  test("shows an experience's dark-theme variant in the dark theme, the logo in light and print", async ({
    page,
  }) => {
    // Open Ledger Kit's logo has a dark-theme variant; its experience joins the CV for this test.
    await site.write("/v1/experiences/open-ledger-kit-maintainer", { inCv: true });
    const row = rows(page, "Experience").filter({ hasText: "Open Ledger Kit" });
    for (const scheme of schemes) {
      await page.emulateMedia({ media: "screen", colorScheme: scheme });
      await page.goto(`${site.url}/cv`);
      await expectLogosLoaded(page);
      const shown = row.locator(scheme === "dark" ? darkSlot : lightSlot);
      await expect(row.locator(logoSlots).filter({ visible: true })).toHaveCount(1);
      await expect(shown).toBeVisible();
      expect((await shown.boundingBox())?.height).toBe(16);
      await page.emulateMedia({ media: "print", colorScheme: scheme });
      await expect(row.locator(logoSlots).filter({ visible: true })).toHaveCount(1);
      await expect(row.locator(lightSlot)).toBeVisible();
    }
  });
});

test.describe("CV logos on the demo seed", () => {
  const site = serveSwitchable(demoSeed);

  test("keeps the printed CV's page count with the logos on", async ({ page }, testInfo) => {
    const off = await printed(page, site.url, testInfo.outputPath("demo-cv-logos-off.pdf"));
    await expect(page.locator(logoSlots)).toHaveCount(0);
    await page.screenshot({
      path: testInfo.outputPath("demo-cv-print-off.png"),
      fullPage: true,
    });

    await site.switchLogos(true);
    const on = await printed(page, site.url, testInfo.outputPath("demo-cv-logos-on.pdf"));
    await expect(page.locator(logoSlots).filter({ visible: true }).first()).toBeVisible();
    // Print shows the logo itself, never a dark variant.
    await expect(page.locator(darkSlot).filter({ visible: true })).toHaveCount(0);
    await page.screenshot({
      path: testInfo.outputPath("demo-cv-print-on.png"),
      fullPage: true,
    });
    testInfo.annotations.push({
      type: "pages",
      description: `off ${String(off.pages)}, on ${String(on.pages)}`,
    });
    expect(on).toEqual(off);
  });
});
