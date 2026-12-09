// The site icon: one monochrome mark, a square tile in the foreground colour with a blocky "S" in
// the background colour, drawn on a 16 × 16 grid with 2-cell strokes so it stays sharp at 16 px.
// Served as /favicon.ico (16, 32 and 48 px), as an SVG that swaps to the dark theme's colours in a
// dark browser, as the 180 px Apple touch icon and as the manifest's 192 and 512 px icons. Every
// raster scales the grid by whole pixels and centres it, so no edge is ever blurred.
import { colorTokens } from "@sebela/ui/lib/tokens";

import { PUBLIC_CACHE_CONTROL } from "./cache-control";
import { encodeIco, encodePng, type PixelImage } from "./png";

/** A file the site icon is served as, under the site's root. */
export type SiteIconFile =
  "favicon.ico" | "icon.svg" | "apple-touch-icon.png" | "icon-192.png" | "icon-512.png";

const GRID = 16;

/** The "S" as rectangles [x, y, width, height] on the grid; it looks the same turned 180°. */
const GLYPH_RECTS: readonly (readonly [number, number, number, number])[] = [
  [5, 3, 7, 2],
  [4, 5, 2, 2],
  [5, 7, 6, 2],
  [10, 9, 2, 2],
  [4, 11, 7, 2],
];

function inGlyph(cellX: number, cellY: number): boolean {
  return GLYPH_RECTS.some(
    ([x, y, width, height]) => cellX >= x && cellX < x + width && cellY >= y && cellY < y + height,
  );
}

/** The mark at `size` px in the light theme's colours: whole-pixel cells, centred, full bleed. */
function markImage(size: number): PixelImage {
  const scale = Math.floor(size / GRID);
  const offset = Math.floor((size - GRID * scale) / 2);
  const { foreground: tile, background: glyph } = colorTokens.light;
  return {
    size,
    colourAt: (x, y) => {
      const cellX = Math.floor((x - offset) / scale);
      const cellY = Math.floor((y - offset) / scale);
      return x >= offset && y >= offset && inGlyph(cellX, cellY) ? glyph : tile;
    },
  };
}

function svg(): string {
  const rects = GLYPH_RECTS.map(
    ([x, y, width, height]) =>
      `<rect x="${String(x)}" y="${String(y)}" width="${String(width)}" height="${String(height)}"/>`,
  ).join("");
  const { light, dark } = colorTokens;
  const grid = String(GRID);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${grid} ${grid}" shape-rendering="crispEdges">` +
    `<style>.tile{fill:${light.foreground}}.glyph{fill:${light.background}}` +
    `@media (prefers-color-scheme:dark){.tile{fill:${dark.foreground}}.glyph{fill:${dark.background}}}</style>` +
    `<rect class="tile" width="${grid}" height="${grid}"/>` +
    `<g class="glyph">${rects}</g>` +
    `</svg>\n`
  );
}

interface IconBody {
  readonly bytes: Uint8Array;
  readonly contentType: string;
}

function render(file: SiteIconFile): IconBody {
  switch (file) {
    case "favicon.ico":
      return {
        bytes: encodeIco([16, 32, 48].map((size) => ({ size, png: encodePng(markImage(size)) }))),
        contentType: "image/x-icon",
      };
    case "icon.svg":
      return { bytes: new TextEncoder().encode(svg()), contentType: "image/svg+xml" };
    case "apple-touch-icon.png":
      return { bytes: encodePng(markImage(180)), contentType: "image/png" };
    case "icon-192.png":
      return { bytes: encodePng(markImage(192)), contentType: "image/png" };
    case "icon-512.png":
      return { bytes: encodePng(markImage(512)), contentType: "image/png" };
  }
}

/** Each file is drawn once per process: the mark never changes while the site runs. */
const rendered = new Map<SiteIconFile, IconBody>();

/** The site icon file under the public cache rule; it reads no content, so it never fails. */
export function siteIconResponse(file: SiteIconFile): Response {
  let body = rendered.get(file);
  if (body === undefined) {
    body = render(file);
    rendered.set(file, body);
  }
  return new Response(body.bytes.slice(), {
    status: 200,
    headers: { "Content-Type": body.contentType, "Cache-Control": PUBLIC_CACHE_CONTROL },
  });
}

/** The icon links of every page's head, in Next.js metadata form. */
export const siteIconLinks = {
  icon: [
    { url: "/favicon.ico", sizes: "32x32" },
    { url: "/icon.svg", type: "image/svg+xml" },
  ],
  apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
};

/** The web app manifest on the canonical origin: the site's host as its name and the icons. */
export function webManifest(origin: string) {
  const name = new URL(origin).host;
  return {
    name,
    short_name: name,
    start_url: "/",
    display: "browser",
    background_color: colorTokens.light.background,
    theme_color: colorTokens.light.background,
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
