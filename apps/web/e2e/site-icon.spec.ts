import { expect, test, type Page } from "@playwright/test";

import { startApi, startWebsite, type Started } from "./stack";

// The site icon (docs/design.md, Site icon): every file a browser, a bookmark or a home screen asks
// for answers with an image, every page's head names them, and the mark stays legible at 16 px in
// a light and a dark browser. The canonical origin is a placeholder no test resolves.
const SITE = "https://site.example.test";
const rule = "public, max-age=0, s-maxage=60, stale-while-revalidate=60, stale-if-error=86400";

/** The colour of one pixel of an image drawn at `size` px, as `#rrggbb`, in the page's scheme. */
async function pixelOf(page: Page, src: string, size: number, x: number, y: number) {
  return page.evaluate(
    async ({ src, size, x, y }) => {
      const image = new Image(size, size);
      image.src = src;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext("2d");
      if (context === null) throw new Error("No 2D canvas");
      context.drawImage(image, 0, 0, size, size);
      const [red = 0, green = 0, blue = 0] = context.getImageData(x, y, 1, 1).data;
      return `#${[red, green, blue].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
    },
    { src, size, x, y },
  );
}

test.describe("the site icon", () => {
  let api: Started;
  let website: Started;

  test.beforeAll(async () => {
    api = await startApi("with-experience");
    website = await startWebsite(api.url, { siteOrigin: SITE });
  });

  test.afterAll(async () => {
    await website.stop();
    await api.stop();
  });

  test("every icon file answers with its image under the public cache rule", async ({
    request,
  }) => {
    for (const [path, type] of [
      ["/favicon.ico", "image/x-icon"],
      ["/icon.svg", "image/svg+xml"],
      ["/apple-touch-icon.png", "image/png"],
      ["/icon-192.png", "image/png"],
      ["/icon-512.png", "image/png"],
    ] as const) {
      const response = await request.get(`${website.url}${path}`);
      expect({ path, status: response.status() }).toEqual({ path, status: 200 });
      expect({ path, type: response.headers()["content-type"] }).toEqual({ path, type });
      expect({ path, rule: response.headers()["cache-control"] }).toEqual({ path, rule });
      expect((await response.body()).length, path).toBeGreaterThan(0);
    }
  });

  test("the web app manifest names the site by its host and lists icons that load", async ({
    request,
  }) => {
    const response = await request.get(`${website.url}/manifest.webmanifest`);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toBe("application/manifest+json");
    expect(response.headers()["cache-control"]).toBe(rule);
    const manifest = (await response.json()) as {
      name: string;
      icons: { src: string; sizes: string }[];
    };
    expect(manifest.name).toBe("site.example.test");
    expect(manifest.icons.map(({ sizes }) => sizes)).toEqual(["192x192", "512x512", "any"]);
    for (const { src } of manifest.icons) {
      expect((await request.get(`${website.url}${src}`)).status(), src).toBe(200);
    }
  });

  test("every page's head names the icon, the Apple touch icon and the manifest", async ({
    page,
  }) => {
    for (const path of ["/", "/experience", "/ai-roadmap", "/does-not-exist"]) {
      await page.goto(`${website.url}${path}`);
      const head = page.locator("head");
      await expect(head.locator('link[rel="icon"][href="/favicon.ico"]'), path).toHaveAttribute(
        "sizes",
        "32x32",
      );
      await expect(head.locator('link[rel="icon"][href="/icon.svg"]'), path).toHaveAttribute(
        "type",
        "image/svg+xml",
      );
      await expect(
        head.locator('link[rel="apple-touch-icon"][href="/apple-touch-icon.png"]'),
        path,
      ).toHaveAttribute("sizes", "180x180");
      await expect(head.locator('link[rel="manifest"]'), path).toHaveAttribute(
        "href",
        "/manifest.webmanifest",
      );
    }
  });

  test("the mark stays legible at 16 px: the SVG swaps its colours in a dark browser", async ({
    page,
  }) => {
    await page.goto(`${website.url}/`);
    for (const [scheme, tile, glyph] of [
      ["light", "#0a0a0a", "#ffffff"],
      ["dark", "#ededed", "#000000"],
    ] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      // The corner is the tile, the middle of the S's centre stroke is the glyph.
      expect(await pixelOf(page, "/icon.svg", 16, 0, 0), scheme).toBe(tile);
      expect(await pixelOf(page, "/icon.svg", 16, 8, 8), scheme).toBe(glyph);
      // The ICO is the same mark in the light colours, legible on either chrome. An <img> decodes
      // its largest (48 px) image, so it is sampled at that size, not scaled down.
      expect(await pixelOf(page, "/favicon.ico", 48, 0, 0), scheme).toBe("#0a0a0a");
      expect(await pixelOf(page, "/favicon.ico", 48, 24, 24), scheme).toBe("#ffffff");
    }
  });

  test("screenshots of the icon at 16, 32 and 180 px on light and dark chrome", async ({
    page,
  }, testInfo) => {
    await page.goto(`${website.url}/`);
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      const chrome = scheme === "light" ? "#f1f3f4" : "#202124";
      await page.setContent(
        `<body style="margin:0;padding:16px;background:${chrome};display:flex;gap:24px;align-items:center">` +
          ["16", "32", "180"]
            .map(
              (size) =>
                `<img src="${website.url}/icon.svg" width="${size}" height="${size}" alt="">` +
                `<img src="${website.url}/favicon.ico" width="${size}" height="${size}" alt="">`,
            )
            .join("") +
          `<img src="${website.url}/apple-touch-icon.png" width="180" height="180" alt=""></body>`,
      );
      await page.waitForFunction(() =>
        Array.from(document.images).every((image) => image.complete && image.naturalWidth > 0),
      );
      await page.screenshot({ path: testInfo.outputPath(`site-icon-${scheme}.png`) });
    }
  });
});
