// Content pages at `/<slug>` on the fictional Quinn Harlow of e2e/fixtures/with-pages/: three pages
// marked for the footer (About this site, Colophon and long-notes, whose title and body are long)
// and one that is not (Accessibility). e2e/fixtures/with-pages-only/ has the same pages and no
// profile; e2e/fixtures/without-photo/ has a profile and no page.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { startProxy, type Proxy } from "./proxy";
import { startApi, startWebsite, type Fixture, type Started } from "./stack";

const SITE = "https://site.example.test";
const notFound = "This page does not exist yet.";
const unavailable = "This page could not be loaded right now.";
const footerLinks = ["Built in public with an agentic engineering workflow", "CV", "Privacy"];
const longTitle =
  "Long notes with a title that keeps going past a phone's width SupercalifragilisticexpialidociousSupercalifragilisticexpialidociousSupercalifragilisticexpialidocious";
/** The footer's page rows of the with-pages fixtures, in the API's order (title, then slug). */
const pageRows = ["About this site", "Colophon", longTitle];
const pageSlugs = ["about-this-site", "accessibility", "colophon", "long-notes"] as const;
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

/** Waits until the page is hydrated: Next's router then marks its history entry. */
async function hydrated(page: Page) {
  await page.waitForFunction(
    () => (window.history.state as { __NA?: boolean } | null)?.__NA === true,
  );
}

/** The accessible names of the footer's links, in order. */
async function footerLinkNames(page: Page): Promise<string[]> {
  const links = page.getByRole("contentinfo").getByRole("link");
  return (await links.allInnerTexts()).map((text) => text.trim());
}

/** Starts an API for the fixture and a website reading it for the enclosing block. */
function serve(fixture: Fixture, options: { siteOrigin?: string } = {}) {
  const started: { api?: Started; website?: Started } = {};
  test.beforeAll(async () => {
    started.api = await startApi(fixture);
    started.website = await startWebsite(started.api.url, options);
  });
  test.afterAll(async () => {
    await started.website?.stop();
    await started.api?.stop();
  });
  return {
    get url() {
      if (started.website === undefined) throw new Error("The website has not started.");
      return started.website.url;
    },
  };
}

test.describe("a content page marked for the footer", () => {
  const website = serve("with-pages", { siteOrigin: SITE });

  test("shows its title, last update and safe Markdown body", async ({ page }) => {
    const response = await page.goto(`${website.url}/colophon`);
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(/^Colophon/u);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(["Colophon"]);
    const main = page.getByRole("main");
    await expect(main.getByText(/^Last updated /u)).toBeVisible();
    await expect(main.locator("time")).toHaveAttribute("datetime", /^\d{4}-\d{2}-\d{2}$/u);
    // The body's own `#` heading sits below the page's h1, and `###` follows it one level lower.
    await expect(main.getByRole("heading", { level: 2 })).toHaveText(["How the site is made"]);
    await expect(main.getByRole("heading", { level: 3 })).toHaveText(["Tools"]);
    await expect(main.locator("strong")).toHaveText(["fictional"]);
    await expect(main.locator("em")).toHaveText(["pages like this one"]);
    await expect(main.locator("ol > li")).toHaveText(["A framework", "A database"]);
    await expect(main.locator("blockquote")).toHaveText("A quoted line about the craft.");
    await expect(main.locator("code")).toHaveText(["code"]);
    await expect(main.locator("hr")).toHaveCount(1);
    await expect(main.getByRole("link", { name: "quinn@harlow.example.test" })).toHaveAttribute(
      "href",
      "mailto:quinn@harlow.example.test",
    );
    await expect(main.getByRole("link", { name: "statistics" })).toHaveAttribute(
      "href",
      "/ai-roadmap/statistics",
    );
    await expect(main.getByRole("link", { name: "example handbook" })).toHaveAttribute(
      "href",
      "https://handbook.example.test/start",
    );
    // Unsafe targets stay text, raw HTML and images never reach the page.
    await expect(main.getByText("unsafe link")).toBeVisible();
    await expect(main.getByRole("link", { name: "unsafe link" })).toHaveCount(0);
    await expect(main.getByRole("link", { name: "data link" })).toHaveCount(0);
    await expect(main.locator("script, img, iframe, b")).toHaveCount(0);
    expect(await page.evaluate(() => "__contentPageScript" in window)).toBe(false);
  });

  test("has its description and canonical address, no structured data or own preview", async ({
    page,
  }) => {
    await page.goto(`${website.url}/colophon`);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      "This is the colophon of a fictional test site. Questions go to quinn@harlow.example.test.",
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${SITE}/colophon`);
    await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0);
    const previews = await page
      .locator('meta[property="og:image"]')
      .evaluateAll((metas) => metas.map((meta) => meta.getAttribute("content") ?? ""));
    for (const preview of previews) expect(preview).not.toContain("colophon");
  });

  test("the footer lists the marked pages by title in the API's order, no header link", async ({
    page,
  }) => {
    for (const path of ["/", "/colophon", "/privacy"]) {
      await page.goto(`${website.url}${path}`);
      expect(await footerLinkNames(page)).toEqual([...footerLinks, ...pageRows]);
      const footer = page.getByRole("contentinfo");
      await expect(footer.getByRole("link", { name: "Colophon" })).toHaveAttribute(
        "href",
        "/colophon",
      );
      await expect(footer.getByRole("link", { name: "About this site" })).toHaveAttribute(
        "href",
        "/about-this-site",
      );
      await expect(page.getByRole("banner").getByRole("link", { name: "Colophon" })).toHaveCount(0);
    }
    await hydrated(page);
    await page.getByRole("contentinfo").getByRole("link", { name: "About this site" }).click();
    await expect(page).toHaveURL(`${website.url}/about-this-site`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("About this site");
  });

  test("a page not marked for the footer is served without a row", async ({ page }) => {
    const response = await page.goto(`${website.url}/accessibility`);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Accessibility");
    expect(await footerLinkNames(page)).not.toContain("Accessibility");
  });

  test("an unknown slug and an address that is not a slug are not found", async ({ page }) => {
    for (const path of ["/no-such-page", "/Not_A_Slug"]) {
      const response = await page.goto(`${website.url}${path}`);
      expect(response?.status()).toBe(404);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(notFound);
      // The not-found page's footer keeps the page rows.
      expect(await footerLinkNames(page)).toEqual([...footerLinks, ...pageRows]);
    }
  });

  test("the sitemap lists the pages after the site's own, each dated by its last change", async ({
    request,
  }) => {
    const response = await request.get(`${website.url}/sitemap.xml`);
    expect(response.status()).toBe(200);
    const xml = await response.text();
    const locations = [...xml.matchAll(/<loc>([^<]*)<\/loc>/gu)].map((match) => match[1]);
    expect(locations.slice(-pageSlugs.length)).toEqual(pageSlugs.map((slug) => `${SITE}/${slug}`));
    expect(locations.slice(0, 4)).toEqual([
      `${SITE}/`,
      `${SITE}/experience`,
      `${SITE}/services`,
      `${SITE}/cv`,
    ]);
    // A content page is one record, so its last change dates it; the site's own pages, composed
    // from many records, carry no date.
    for (const slug of pageSlugs) {
      expect(xml).toMatch(
        new RegExp(
          `<url><loc>${SITE}/${slug}</loc><lastmod>\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\.\\d{3}Z</lastmod></url>`,
          "u",
        ),
      );
    }
    expect(xml).toContain(`<url><loc>${SITE}/</loc></url>`);
  });

  test("llms.txt lists no content page", async ({ request }) => {
    const response = await request.get(`${website.url}/llms.txt`);
    expect(response.status()).toBe(200);
    const text = await response.text();
    expect(text).toContain("Quinn Harlow");
    for (const slug of pageSlugs) expect(text).not.toContain(`/${slug}`);
    expect(text).not.toContain("Colophon");
  });

  test("the keyboard reaches the body's links, then the footer's rows", async ({ page }) => {
    await page.goto(`${website.url}/colophon`);
    await hydrated(page);
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
    await page.keyboard.press("Enter");
    const stops: string[] = [];
    for (let stop = 0; stop < 12; stop += 1) {
      await page.keyboard.press("Tab");
      const focused = await page.evaluate(() => {
        const element = document.activeElement;
        if (element === null || element === document.body) return null;
        if (element.closest("main, footer") === null) return null;
        const style = getComputedStyle(element);
        return {
          name: (element as HTMLElement).innerText.trim(),
          visible: element.checkVisibility(),
          ring: style.boxShadow !== "none" || style.outlineStyle !== "none",
          underlined: style.textDecorationLine.includes("underline"),
        };
      });
      if (focused === null) break;
      expect(focused.visible).toBe(true);
      expect(focused.ring || focused.underlined).toBe(true);
      stops.push(focused.name);
    }
    expect(stops).toEqual([
      "quinn@harlow.example.test",
      "statistics",
      "example handbook",
      ...footerLinks,
      ...pageRows,
    ]);
  });

  for (const scheme of schemes) {
    test(`fits every width in ${scheme} mode without violations`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(`${website.url}/colophon`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Colophon");
      await expectAccessible(page);
      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        await expectNoHorizontalScroll(page);
        await page.screenshot({
          path: test.info().outputPath(`colophon-${String(width)}-${scheme}.png`),
          fullPage: true,
        });
      }
    });
  }
});

test.describe("a content page with a long title and body", () => {
  const website = serve("with-pages");

  for (const scheme of schemes) {
    test(`wraps at every width in ${scheme} mode without violations`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(`${website.url}/long-notes`);
      await expect(page.getByRole("heading", { level: 1 })).toContainText("Long notes");
      await expectAccessible(page);
      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        await expectNoHorizontalScroll(page);
        // The long title's footer row wraps inside the viewport, its arrow included.
        const row = page.getByRole("contentinfo").getByRole("link", { name: longTitle });
        const box = await row.boundingBox();
        expect(box).not.toBeNull();
        expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width);
        const arrow = await row.locator("svg").boundingBox();
        expect((arrow?.x ?? 0) + (arrow?.width ?? 0)).toBeLessThanOrEqual(width);
        await page.screenshot({
          path: test.info().outputPath(`long-notes-${String(width)}-${scheme}.png`),
          fullPage: true,
        });
      }
    });
  }
});

test.describe("content pages without a published profile", () => {
  const website = serve("with-pages-only");

  test("a page is served, its footer has the rows and no name", async ({ page }) => {
    const response = await page.goto(`${website.url}/colophon`);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Colophon");
    expect(await footerLinkNames(page)).toEqual([...footerLinks, ...pageRows]);
    // The homepage still needs the profile.
    expect((await page.goto(`${website.url}/`))?.status()).toBe(404);
  });
});

test.describe("a site without content pages", () => {
  const website = serve("without-photo");

  test("the footer has no page row and /colophon is not found", async ({ page }) => {
    await page.goto(`${website.url}/`);
    expect(await footerLinkNames(page)).toEqual(footerLinks);
    const response = await page.goto(`${website.url}/colophon`);
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(notFound);
    expect(await footerLinkNames(page)).toEqual(footerLinks);
  });
});

test.describe("content pages while the API fails and comes back", () => {
  test.describe.configure({ mode: "serial" });

  let api: Started;
  let proxy: Proxy;
  let website: Started;

  test.beforeAll(async () => {
    api = await startApi("with-pages");
    proxy = await startProxy(api.url);
    // Down before the website starts: its readiness check answers with the not-found page, whose
    // footer would otherwise cache the page list.
    proxy.mode = "down";
    website = await startWebsite(proxy.url);
  });

  test.afterAll(async () => {
    await website.stop();
    await proxy.close();
    await api.stop();
  });

  test("an unreadable page list leaves the footer's other links on a working page", async ({
    page,
  }) => {
    const response = await page.goto(`${website.url}/missing/page`);
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(notFound);
    expect(await footerLinkNames(page)).toEqual(footerLinks);
  });

  test("a page says it is unavailable and shows once the API answers", async ({ page }) => {
    const response = await page.goto(`${website.url}/colophon`);
    expect(response?.status()).toBe(500);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(unavailable);
    await expect(page).toHaveTitle("Content unavailable");
    await hydrated(page);
    proxy.mode = "up";
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Colophon");
  });
});
