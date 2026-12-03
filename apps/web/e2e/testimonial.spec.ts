// The testimonial selected for the homepage, and a translated quote's "Show original" toggle on
// the homepage and on /experience, against a real API with the with-experience fixture. Its
// testimonials are English and none is selected, so each stack selects one over the authenticated
// API before its website starts: Riley Sample's (with a photo) becomes a fictional Czech original
// with an approved English translation, or Avery Example's (no photo) is selected untranslated.
import { randomBytes } from "node:crypto";
import { mkdir, readFile, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { startApi, startWebsite, type Started } from "./stack";

const scratch = fileURLToPath(new URL("../../../.tmp/", import.meta.url));
const widths = [360, 768, 1280] as const;
const schemes = ["light", "dark"] as const;

const ORIGINAL = "Casey udělal dispečerské nástroje tak tiché, že o nich už nikdo nemluví.";
const TRANSLATION =
  "Casey made the dispatch tools quiet enough that nobody talks about them any more.";
const RILEY_ALT = "An illustrated placeholder avatar of the fictional Riley Sample.";

interface Stack {
  readonly api: Started;
  readonly website: Started;
  readonly keyFile: string;
}

/** Starts an API, writes the testimonial changes, then starts the website on the stored content. */
async function startStack(
  changes: Readonly<Record<string, Readonly<Record<string, unknown>>>>,
): Promise<Stack> {
  await mkdir(scratch, { recursive: true });
  const keyFile = `${scratch}e2e-api-key-${randomBytes(6).toString("hex")}`;
  const api = await startApi("with-experience", { keyFile });
  const key = (await readFile(keyFile, "utf8")).trim();
  for (const [slug, body] of Object.entries(changes)) {
    const response = await fetch(`${api.url}/v1/testimonials/${slug}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    expect(response.ok, `${slug} is stored (${String(response.status)})`).toBe(true);
  }
  // Started after the writes, so its content cache holds them from the first read.
  const website = await startWebsite(api.url);
  return { api, website, keyFile };
}

async function stopStack(stack: Stack) {
  await stack.website.stop();
  await stack.api.stop();
  await rm(stack.keyFile, { force: true });
}

/** The homepage's sections in order, named by their heading's id or their own label. */
async function sectionOrder(page: Page) {
  return page
    .locator("main > section")
    .evaluateAll((sections) =>
      sections.map(
        (element) => element.getAttribute("aria-labelledby") ?? element.getAttribute("aria-label"),
      ),
    );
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

/** Waits until the page is hydrated: Next's router then marks its history entry. */
async function hydrated(page: Page) {
  await page.waitForFunction(
    () => (window.history.state as { __NA?: boolean } | null)?.__NA === true,
  );
}

function testimonialRegion(page: Page) {
  return page.getByRole("region", { name: "Testimonial", exact: true });
}

test.describe("a translated testimonial selected for the homepage", () => {
  let stack: Stack;

  test.beforeAll(async () => {
    stack = await startStack({
      "fernway-head-of-operations": {
        quote: ORIGINAL,
        quoteLanguage: "cs",
        translation: TRANSLATION,
        selectedForHomepage: true,
      },
    });
  });

  test.afterAll(async () => {
    await stopStack(stack);
  });

  test("sits between Experience and Now, without a heading of its own", async ({ page }) => {
    await page.goto(stack.website.url);
    expect(await sectionOrder(page)).toEqual([
      "hero-heading",
      "what-i-do-heading",
      "selected-work-heading",
      "experience-snapshot-heading",
      "Testimonial",
      "now-heading",
      "services-summary-heading",
      "contact-heading",
    ]);
    await expect(testimonialRegion(page).getByRole("heading")).toHaveCount(0);
    await expect(page.getByRole("blockquote")).toHaveCount(1);
  });

  test("shows the approved translation with the author and where it was translated from", async ({
    page,
  }) => {
    await page.goto(stack.website.url);
    const region = testimonialRegion(page);
    const quote = region.getByRole("blockquote");
    await expect(quote).toHaveText(TRANSLATION);
    await expect(quote).toHaveAttribute("lang", "en");
    await expect(region.getByRole("img", { name: RILEY_ALT })).toBeVisible();
    const caption = region.locator("figcaption");
    await expect(caption).toContainText("Riley Sample — Head of operations, Fernway Logistics");
    await expect(caption).toContainText("Client since 2023");
    await expect(caption).toContainText("Translated from Czech");
    // The original is there for the toggle, but not shown or read until asked for.
    await expect(region.getByText(ORIGINAL)).toBeHidden();
  });

  test("reveals the original in its own language by keyboard, and hides it again", async ({
    page,
  }) => {
    await page.goto(stack.website.url);
    await hydrated(page);
    const region = testimonialRegion(page);
    const toggle = region.getByRole("button", { name: "Show original" });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");

    await toggle.focus();
    await page.keyboard.press("Enter");
    const hide = region.getByRole("button", { name: "Hide original" });
    await expect(hide).toHaveAttribute("aria-expanded", "true");
    await expect(hide).toBeFocused();
    const original = region.getByText(ORIGINAL);
    await expect(original).toBeVisible();
    // The language sits on the original's own container, which the button controls.
    const controlled = await hide.getAttribute("aria-controls");
    expect(controlled).not.toBeNull();
    const container = page.locator(`[id="${controlled ?? ""}"]`);
    await expect(container).toHaveAttribute("lang", "cs");
    await expect(container).toContainText(ORIGINAL);
    // The translation stays the quote.
    await expect(region.getByRole("blockquote")).toHaveText(TRANSLATION);

    await page.keyboard.press("Space");
    await expect(region.getByRole("button", { name: "Show original" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    await expect(original).toBeHidden();
  });

  test("offers the same toggle on the experience page, only on the translated testimonial", async ({
    page,
  }) => {
    await page.goto(`${stack.website.url}/experience`);
    await hydrated(page);
    const fernway = page.locator("#experience-fernway-lead-engineer");
    await expect(fernway.getByRole("blockquote")).toContainText(TRANSLATION);
    await expect(fernway.getByRole("blockquote")).toHaveAttribute("lang", "en");
    await expect(fernway).toContainText("Translated from Czech");
    await expect(fernway.getByText(ORIGINAL)).toBeHidden();

    const toggle = fernway.getByRole("button", { name: "Show original" });
    await toggle.focus();
    await page.keyboard.press("Enter");
    await expect(fernway.getByRole("button", { name: "Hide original" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await expect(fernway.locator('[lang="cs"]')).toHaveText(ORIGINAL);

    // The English testimonial (in a past experience, closed) has nothing to reveal.
    const pinecrest = page.locator("#experience-pinecrest-senior-developer");
    await expect(pinecrest.getByRole("blockquote", { includeHidden: true })).toHaveAttribute(
      "lang",
      "en",
    );
    await expect(
      pinecrest.getByRole("button", { name: /original/, includeHidden: true }),
    ).toHaveCount(0);
    await expect(pinecrest).not.toContainText("Translated from");
  });

  for (const width of widths) {
    for (const scheme of schemes) {
      test(`fits and stays accessible at ${String(width)} px in ${scheme} mode, closed and open`, async ({
        page,
      }, testInfo) => {
        await page.emulateMedia({ colorScheme: scheme });
        await page.setViewportSize({ width, height: 900 });
        await page.goto(stack.website.url);
        await hydrated(page);
        const region = testimonialRegion(page);
        await region.scrollIntoViewIfNeeded();
        await expectNoHorizontalScroll(page);
        // The toggle sits in running text, yet keeps a 44 px target (docs/design.md, Components).
        const toggle = region.getByRole("button", { name: "Show original" });
        expect((await toggle.boundingBox())?.height).toBeGreaterThanOrEqual(44);
        // The quote keeps its measure; the caption starts under the quote's text, past the rule.
        const quoteBox = await region.getByRole("blockquote").boundingBox();
        expect(quoteBox?.width).toBeLessThanOrEqual(44 * 16);
        await region.screenshot({
          path: testInfo.outputPath(`testimonial-home-${String(width)}-${scheme}.png`),
        });

        await toggle.click();
        await expect(region.getByText(ORIGINAL)).toBeVisible();
        await expectNoHorizontalScroll(page);
        await expectAccessible(page);
        await region.screenshot({
          path: testInfo.outputPath(`testimonial-home-open-${String(width)}-${scheme}.png`),
        });

        await page.goto(`${stack.website.url}/experience`);
        await hydrated(page);
        const fernway = page.locator("#experience-fernway-lead-engineer").locator("figure");
        await fernway.getByRole("button", { name: "Show original" }).click();
        await expect(fernway.getByText(ORIGINAL)).toBeVisible();
        await expectNoHorizontalScroll(page);
        await expectAccessible(page);
        await fernway.screenshot({
          path: testInfo.outputPath(`testimonial-experience-open-${String(width)}-${scheme}.png`),
        });
      });
    }
  }
});

test.describe("an untranslated testimonial selected for the homepage", () => {
  let stack: Stack;

  test.beforeAll(async () => {
    stack = await startStack({ "pinecrest-product-owner": { selectedForHomepage: true } });
  });

  test.afterAll(async () => {
    await stopStack(stack);
  });

  test("shows the quote in its own language, with no photo and nothing to reveal", async ({
    page,
  }) => {
    await page.goto(stack.website.url);
    const region = testimonialRegion(page);
    const quote = region.getByRole("blockquote");
    await expect(quote).toHaveText(
      "The new portal shipped centre by centre, and not one of them asked to go back.",
    );
    await expect(quote).toHaveAttribute("lang", "en");
    const caption = region.locator("figcaption");
    await expect(caption).toContainText("Avery Example — Product owner, Pinecrest Health");
    await expect(caption).toHaveText(/Client since 2020$/);
    await expect(region.getByRole("img")).toHaveCount(0);
    await expect(region.getByRole("button")).toHaveCount(0);
  });
});

test.describe("a homepage without a selected testimonial", () => {
  test("has no testimonial block", async ({ page }) => {
    // The default fixture (with-photo) has no testimonials.
    await page.goto("/");
    await expect(testimonialRegion(page)).toHaveCount(0);
    await expect(page.getByRole("blockquote")).toHaveCount(0);
  });
});
