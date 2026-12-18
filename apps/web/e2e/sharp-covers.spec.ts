import { randomBytes } from "node:crypto";
import { mkdir, readFile, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { crc32, deflateSync } from "node:zlib";

import { expect, test, type Locator } from "@playwright/test";

import { figure } from "./case-study-blocks";
import { startApi, startWebsite, type Started } from "./stack";

// Covers and figures on 2x and 3x displays, on a desktop and on a phone: the reading assistant
// from the fictional demo seed gets wide generated covers (a light and a dark one, 2880 px, as
// covers are stored) and a figure made of them, so the optimizer has enough pixels to serve the
// rendered width times the display's density. A homepage cover is 520 CSS px wide on a desktop and
// the full width on a phone; a case-study cover or figure is at most 960 (the page frame's
// content), so a 3x desktop needs 2880 device pixels. The browser picks by that width, not the largest file. Covers and figures
// use the higher quality (90); every other image keeps the standard one (75), and no image is
// enlarged beyond its stored width.
const demoSeed = fileURLToPath(new URL("../../../packages/db/seed/demo", import.meta.url));
const scratch = fileURLToPath(new URL("../../../.tmp/", import.meta.url));
const COVER_WIDTH = 2880;
const COVER_HEIGHT = 1800;
const schemes = ["light", "dark"] as const;
const densities = [2, 3] as const;
const screens = [
  { name: "a desktop", viewport: { width: 1280, height: 900 } },
  { name: "a phone", viewport: { width: 390, height: 844 } },
] as const;

/** A PNG chunk: length, type, data and the CRC of type and data. */
function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typed = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typed));
  return Buffer.concat([length, typed, crc]);
}

/** A fictional RGB PNG of thin stripes, whose detail only survives at full width. */
function stripedPng(width: number, height: number, ink: number, paper: number): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  const row = Buffer.alloc(1 + width * 3);
  for (let x = 0; x < width; x += 1) row.fill(x % 4 < 2 ? ink : paper, 1 + x * 3, 4 + x * 3);
  const pixels = Buffer.concat(Array.from({ length: height }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(pixels)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

async function upload(apiUrl: string, key: string, png: Buffer, name: string): Promise<string> {
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(png)], { type: "image/png" }), name);
  form.append("altText", "A striped fictional cover.");
  const response = await fetch(`${apiUrl}/v1/media`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}` },
    body: form,
  });
  expect(response.status, `the cover ${name} is stored`).toBe(201);
  return ((await response.json()) as { id: string }).id;
}

interface Served {
  /** The width the browser asked the optimizer for (`w`). */
  readonly width: number;
  readonly quality: number;
  /** The pixel width of the file the optimizer sent. */
  readonly pixels: number;
  /** The stored image's own width, as the page names it. */
  readonly storedWidth: number;
  /** The width the image is rendered at, in CSS pixels. */
  readonly rendered: number;
}

/**
 * The optimizer's width and quality the browser chose for `image`, and the pixel width of the file
 * it received (`naturalWidth` is in CSS pixels on a 2x display, so the file is decoded instead).
 */
async function served(image: Locator): Promise<Served> {
  await expect
    .poll(() => image.evaluate((element) => (element as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);
  const { currentSrc, pixels, storedWidth, rendered } = await image.evaluate(async (element) => {
    const img = element as HTMLImageElement;
    const response = await fetch(img.currentSrc);
    const bitmap = await createImageBitmap(await response.blob());
    return {
      currentSrc: img.currentSrc,
      pixels: bitmap.width,
      storedWidth: Number(img.getAttribute("width")),
      rendered: img.getBoundingClientRect().width,
    };
  });
  const query = new URL(currentSrc).searchParams;
  return {
    width: Number(query.get("w")),
    quality: Number(query.get("q")),
    pixels,
    storedWidth,
    rendered,
  };
}

/**
 * The browser asked for at least the rendered width times the display's density, at the high
 * quality, and got that many pixels; and it picked by that width, not the largest file offered.
 */
function expectSharp(image: Served, density: number): void {
  const needed = Math.ceil(image.rendered * density);
  expect(image.width).toBeGreaterThanOrEqual(needed);
  expect(image.width).toBeLessThan(needed * 1.5);
  expect(image.pixels).toBeGreaterThanOrEqual(needed);
  expect(image.quality).toBe(90);
}

test.describe("covers and figures on dense displays", () => {
  let api: Started;
  let website: Started;
  let keyFile: string;

  test.beforeAll(async () => {
    await mkdir(scratch, { recursive: true });
    keyFile = `${scratch}e2e-api-key-${randomBytes(6).toString("hex")}`;
    api = await startApi("with-experience", { seedFolder: demoSeed, keyFile });
    const key = (await readFile(keyFile, "utf8")).trim();
    const coverId = await upload(
      api.url,
      key,
      stripedPng(COVER_WIDTH, COVER_HEIGHT, 0x20, 0xf0),
      "cover.png",
    );
    const coverDarkId = await upload(
      api.url,
      key,
      stripedPng(COVER_WIDTH, COVER_HEIGHT, 0xf0, 0x20),
      "cover-dark.png",
    );
    const headers = { Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
    const covers = await fetch(`${api.url}/v1/projects/reading-assistant`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ coverId, coverDarkId }),
    });
    expect(covers.ok, `the covers are attached (${String(covers.status)})`).toBe(true);
    const blocks = await fetch(`${api.url}/v1/projects/reading-assistant/case-study`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({
        blocks: [
          { type: "figure", props: { imageId: coverId, imageDarkId: coverDarkId, ...figure } },
        ],
      }),
    });
    expect(blocks.ok, `the figure is stored (${String(blocks.status)})`).toBe(true);
    // Started after the writes, so its content cache holds the new images from the first read.
    website = await startWebsite(api.url);
  });

  test.afterAll(async () => {
    await website.stop();
    await api.stop();
    await rm(keyFile, { force: true });
  });

  for (const screen of screens) {
    for (const density of densities) {
      test.describe(`on ${screen.name} at ${String(density)}x`, () => {
        test.use({ deviceScaleFactor: density, viewport: screen.viewport });

        for (const scheme of schemes) {
          test(`serves homepage covers sharp in ${scheme} mode`, async ({ page }) => {
            await page.emulateMedia({ colorScheme: scheme });
            await page.goto(website.url);
            const work = page.getByRole("region", { name: "Selected work" });
            const item = (name: string) =>
              work
                .locator('[data-slot="selected-work-item"]')
                .filter({ has: page.getByRole("heading", { level: 3, name }) })
                .locator('[data-slot="selected-work-cover"] img')
                .filter({ visible: true });
            expectSharp(await served(item("Reading assistant")), density);

            // A small stored cover is asked for wide too, but never enlarged beyond its pixels.
            const small = await served(item("Editorial workbench"));
            expect(small.quality).toBe(90);
            expect(small.pixels).toBe(Math.min(small.width, small.storedWidth));

            // The portrait is served at the high quality too; other images keep the standard one.
            const portrait = await served(page.getByRole("img", { name: /placeholder portrait/u }));
            expect(portrait.quality).toBe(90);
            const others = await page
              .locator('main img[src*="/_next/image"]')
              .evaluateAll((images) =>
                images
                  .filter(
                    (image) =>
                      !image.closest('[data-slot="selected-work-cover"]') &&
                      !(image.getAttribute("alt") ?? "").includes("placeholder portrait"),
                  )
                  .map((image) => new URL((image as HTMLImageElement).src).searchParams.get("q")),
              );
            for (const quality of others) expect(quality).toBe("75");
          });

          test(`serves the case-study cover and figure sharp in ${scheme} mode`, async ({
            page,
          }) => {
            await page.emulateMedia({ colorScheme: scheme });
            await page.goto(`${website.url}/case-studies/projects/reading-assistant`);
            expectSharp(
              await served(
                page.locator('[data-slot="case-study-cover"] img').filter({ visible: true }),
              ),
              density,
            );
            const shown = page
              .locator('[data-slot="case-study-figure"], [data-slot="case-study-figure-dark"]')
              .filter({ visible: true });
            await shown.scrollIntoViewIfNeeded();
            expectSharp(await served(shown), density);
          });
        }
      });
    }
  }
});
