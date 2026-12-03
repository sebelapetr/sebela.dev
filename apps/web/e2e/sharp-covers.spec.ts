import { randomBytes } from "node:crypto";
import { mkdir, readFile, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { crc32, deflateSync } from "node:zlib";

import { expect, test, type Locator } from "@playwright/test";

import { startApi, startWebsite, type Started } from "./stack";

// Covers on a 2x display: the reading assistant from the fictional demo seed gets wide generated
// covers (a light and a dark one, 2400 px), so the optimizer has enough pixels to serve twice the
// rendered width. A homepage cover is 520 CSS px wide and a case-study cover 768, so a 2x display
// needs at least 1040 and 1536 device pixels. Covers and figures use the higher quality (90);
// every other image keeps the standard one (75), and no image is enlarged beyond its stored width.
const demoSeed = fileURLToPath(new URL("../../../packages/db/seed/demo", import.meta.url));
const scratch = fileURLToPath(new URL("../../../.tmp/", import.meta.url));
const COVER_WIDTH = 2400;
const COVER_HEIGHT = 1500;
const schemes = ["light", "dark"] as const;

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
}

/**
 * The optimizer's width and quality the browser chose for `image`, and the pixel width of the file
 * it received (`naturalWidth` is in CSS pixels on a 2x display, so the file is decoded instead).
 */
async function served(image: Locator): Promise<Served> {
  await expect
    .poll(() => image.evaluate((element) => (element as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);
  const { currentSrc, pixels, storedWidth } = await image.evaluate(async (element) => {
    const img = element as HTMLImageElement;
    const response = await fetch(img.currentSrc);
    const bitmap = await createImageBitmap(await response.blob());
    return {
      currentSrc: img.currentSrc,
      pixels: bitmap.width,
      storedWidth: Number(img.getAttribute("width")),
    };
  });
  const query = new URL(currentSrc).searchParams;
  return {
    width: Number(query.get("w")),
    quality: Number(query.get("q")),
    pixels,
    storedWidth,
  };
}

test.describe("covers on a 2x display", () => {
  let api: Started;
  let website: Started;
  let keyFile: string;

  test.use({ deviceScaleFactor: 2, viewport: { width: 1280, height: 900 } });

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
    const response = await fetch(`${api.url}/v1/projects/reading-assistant`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ coverId, coverDarkId }),
    });
    expect(response.ok, `the covers are attached (${String(response.status)})`).toBe(true);
    // Started after the write, so its content cache holds the new covers from the first read.
    website = await startWebsite(api.url);
  });

  test.afterAll(async () => {
    await website.stop();
    await api.stop();
    await rm(keyFile, { force: true });
  });

  for (const scheme of schemes) {
    test(`serves homepage covers twice their width at the high quality in ${scheme} mode`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(website.url);
      const work = page.getByRole("region", { name: "Selected work" });
      const assistant = work
        .locator('[data-slot="selected-work-item"]')
        .filter({ has: page.getByRole("heading", { level: 3, name: "Reading assistant" }) });
      const cover = await served(
        assistant.locator('[data-slot="selected-work-cover"] img').filter({ visible: true }),
      );
      expect(cover.width).toBeGreaterThanOrEqual(1040);
      expect(cover.pixels).toBeGreaterThanOrEqual(1040);
      expect(cover.quality).toBe(90);

      // A small stored cover is asked for wide too, but never enlarged beyond its own pixels.
      const workbench = work
        .locator('[data-slot="selected-work-item"]')
        .filter({ has: page.getByRole("heading", { level: 3, name: "Editorial workbench" }) });
      const small = await served(
        workbench.locator('[data-slot="selected-work-cover"] img').filter({ visible: true }),
      );
      expect(small.quality).toBe(90);
      expect(small.pixels).toBe(small.storedWidth);
      expect(small.pixels).toBeLessThan(small.width);

      // Other images keep the standard quality.
      const portrait = await served(page.getByRole("img", { name: /placeholder portrait/u }));
      expect(portrait.quality).toBe(75);
    });

    test(`serves the case-study cover twice its width at the high quality in ${scheme} mode`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(`${website.url}/case-studies/projects/reading-assistant`);
      const cover = await served(
        page.locator('[data-slot="case-study-cover"] img').filter({ visible: true }),
      );
      expect(cover.width).toBeGreaterThanOrEqual(1536);
      expect(cover.pixels).toBeGreaterThanOrEqual(1536);
      expect(cover.quality).toBe(90);
    });
  }
});
