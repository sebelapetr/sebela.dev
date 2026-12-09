// The site icon (stub: the implementation follows the failing tests).

/** A file the site icon is served as. */
export type SiteIconFile =
  "favicon.ico" | "icon.svg" | "apple-touch-icon.png" | "icon-192.png" | "icon-512.png";

/** The icon links of every page's head. */
export const siteIconLinks = {};

/** The site icon file's answer. */
export function siteIconResponse(file: SiteIconFile): Response {
  return new Response(file, { status: 501 });
}

/** The web app manifest. */
export function webManifest(origin: string): Record<string, unknown> {
  return { origin };
}
