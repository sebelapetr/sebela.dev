import { inflateSync } from "node:zlib";

import { describe, expect, it } from "vitest";

import { colorTokens } from "@sebela/ui/lib/tokens";

import { PUBLIC_CACHE_CONTROL } from "./cache-control";
import { siteIconLinks, siteIconResponse, webManifest, type SiteIconFile } from "./site-icon";

// The site icon: one monochrome mark (a square tile in the foreground colour with an "S" in the
// background colour) served as the browser's /favicon.ico, an SVG that follows the browser's
// colour scheme, the Apple touch icon and the web app manifest's icons.

interface Raster {
  readonly width: number;
  readonly height: number;
  /** The colour at (x, y) as `#rrggbb`; every pixel of the mark is opaque. */
  readonly pixel: (x: number, y: number) => string;
}

/** Decodes the 8-bit RGBA, non-interlaced PNG the icon routes send (unfiltered rows only). */
function decodePng(bytes: Uint8Array): Raster {
  const data = Buffer.from(bytes);
  expect([...data.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  let offset = 8;
  let width = 0;
  let height = 0;
  const idat: Buffer[] = [];
  while (offset < data.length) {
    const length = data.readUInt32BE(offset);
    const type = data.toString("latin1", offset + 4, offset + 8);
    const body = data.subarray(offset + 8, offset + 8 + length);
    if (type === "IHDR") {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      // Bit depth 8, colour type 6 (RGBA), no interlacing.
      expect([body[8], body[9], body[12]]).toEqual([8, 6, 0]);
    } else if (type === "IDAT") {
      idat.push(body);
    }
    offset += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * 4 + 1;
  expect(raw.length).toBe(stride * height);
  // Every row is unfiltered (filter type 0) and every pixel opaque.
  const rows = Array.from({ length: height }, (_, y) => raw.subarray(y * stride, (y + 1) * stride));
  expect(rows.every((row) => row[0] === 0)).toBe(true);
  expect(
    rows.every((row) => row.every((value, at) => at % 4 !== 0 || at === 0 || value === 255)),
  ).toBe(true);
  const hex = (value: number) => value.toString(16).padStart(2, "0");
  return {
    width,
    height,
    pixel: (x, y) => {
      const at = y * stride + 1 + x * 4;
      return `#${hex(raw[at] ?? 0)}${hex(raw[at + 1] ?? 0)}${hex(raw[at + 2] ?? 0)}`;
    },
  };
}

async function bodyOf(response: Response): Promise<Uint8Array> {
  return new Uint8Array(await response.arrayBuffer());
}

const TILE = colorTokens.light.foreground;
const GLYPH = colorTokens.light.background;

/** The 16 × 16 mark at 1 px per cell: `#` is the "S" (2 px strokes), `.` the tile. */
const MARK_16 = [
  "................",
  "................",
  "................",
  ".....#######....",
  ".....#######....",
  "....##..........",
  "....##..........",
  ".....######.....",
  ".....######.....",
  "..........##....",
  "..........##....",
  "....#######.....",
  "....#######.....",
  "................",
  "................",
  "................",
];

function picture(raster: Raster): string[] {
  return Array.from({ length: raster.height }, (_, y) =>
    Array.from({ length: raster.width }, (_, x) => (raster.pixel(x, y) === GLYPH ? "#" : ".")).join(
      "",
    ),
  );
}

describe("siteIconResponse", () => {
  it.each<[SiteIconFile, string]>([
    ["favicon.ico", "image/x-icon"],
    ["icon.svg", "image/svg+xml"],
    ["apple-touch-icon.png", "image/png"],
    ["icon-192.png", "image/png"],
    ["icon-512.png", "image/png"],
  ])("answers %s with 200, its image type and the public cache rule", (file, type) => {
    const response = siteIconResponse(file);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe(type);
    expect(response.headers.get("Cache-Control")).toBe(PUBLIC_CACHE_CONTROL);
  });

  it("draws the 180 px Apple touch icon and the 192 and 512 px manifest icons at their sizes", async () => {
    for (const [file, size] of [
      ["apple-touch-icon.png", 180],
      ["icon-192.png", 192],
      ["icon-512.png", 512],
    ] as const) {
      const raster = decodePng(await bodyOf(siteIconResponse(file)));
      expect({ file, width: raster.width, height: raster.height }).toEqual({
        file,
        width: size,
        height: size,
      });
      // Full bleed: the tile reaches every corner, so a home screen's rounding cuts no white.
      for (const [x, y] of [
        [0, 0],
        [size - 1, 0],
        [0, size - 1],
        [size - 1, size - 1],
      ] as const) {
        expect(raster.pixel(x, y)).toBe(TILE);
      }
      // The middle stroke of the "S" sits in the centre.
      expect(raster.pixel(size / 2, size / 2)).toBe(GLYPH);
    }
  });

  it("keeps the mark centred at every size: the S looks the same turned half a circle", async () => {
    for (const file of ["apple-touch-icon.png", "icon-192.png", "icon-512.png"] as const) {
      const raster = decodePng(await bodyOf(siteIconResponse(file)));
      const rows = picture(raster);
      const turned = rows.map((row) => Array.from(row).reverse().join("")).reverse();
      expect({ file, same: turned.join("\n") === rows.join("\n") }).toEqual({ file, same: true });
    }
  });

  it("packs 16, 32 and 48 px PNG images into /favicon.ico, the 16 px one pixel-exact", async () => {
    const ico = Buffer.from(await bodyOf(siteIconResponse("favicon.ico")));
    // ICONDIR: reserved 0, type 1 (icon), three images.
    expect([ico.readUInt16LE(0), ico.readUInt16LE(2), ico.readUInt16LE(4)]).toEqual([0, 1, 3]);
    const images = [0, 1, 2].map((index) => {
      const entry = 6 + index * 16;
      const size = ico.readUInt8(entry);
      const length = ico.readUInt32LE(entry + 8);
      const offset = ico.readUInt32LE(entry + 12);
      return { size, png: decodePng(ico.subarray(offset, offset + length)) };
    });
    expect(images.map(({ size, png }) => [size, png.width, png.height])).toEqual([
      [16, 16, 16],
      [32, 32, 32],
      [48, 48, 48],
    ]);
    const [small, medium] = images;
    expect(small && picture(small.png)).toEqual(MARK_16);
    // Twice the size is the same mark with every cell doubled, never blurred.
    expect(medium && picture(medium.png)).toEqual(
      MARK_16.flatMap((row) => {
        const doubled = row.replace(/./gu, (cell) => cell + cell);
        return [doubled, doubled];
      }),
    );
  });

  it("draws the SVG on the same 16 px grid and swaps its colours in a dark browser", async () => {
    const svg = new TextDecoder().decode(await bodyOf(siteIconResponse("icon.svg")));
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 16 16"/u);
    expect(svg).toContain('shape-rendering="crispEdges"');
    expect(svg).toContain(`.tile{fill:${colorTokens.light.foreground}}`);
    expect(svg).toContain(`.glyph{fill:${colorTokens.light.background}}`);
    expect(svg).toContain(
      `@media (prefers-color-scheme:dark){.tile{fill:${colorTokens.dark.foreground}}.glyph{fill:${colorTokens.dark.background}}}`,
    );
    // No text: the mark is drawn, so it never depends on a font.
    expect(svg).not.toContain("<text");
  });
});

describe("siteIconLinks", () => {
  it("names the ICO, the SVG and the Apple touch icon for every page's head", () => {
    expect(siteIconLinks).toEqual({
      icon: [
        { url: "/favicon.ico", sizes: "32x32" },
        { url: "/icon.svg", type: "image/svg+xml" },
      ],
      apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
    });
  });
});

describe("webManifest", () => {
  it("names the site by its host and lists the 192 and 512 px icons and the SVG", () => {
    expect(webManifest("https://example.test")).toEqual({
      name: "example.test",
      short_name: "example.test",
      start_url: "/",
      display: "browser",
      background_color: colorTokens.light.background,
      theme_color: colorTokens.light.background,
      icons: [
        { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
        { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      ],
    });
  });
});
