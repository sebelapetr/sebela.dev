// What crawlers are told: the sitemap lists the profile's real, stable pages on the configured
// origin, then the further pages the caller gathered (a content page with the date of its last
// change), and robots.txt lets every crawler read the site and points at the sitemap and the ARD
// manifest (src/modules/ard). The crawler
// policy (decision 0036) allows search engines, AI training crawlers and AI agents acting for a
// person alike. The chat (and its conversations) and the CV PDF's download and failure pages are
// never listed. The chat and the failure page say `noindex` themselves, which crawlers can only
// read when robots.txt does not block them; the PDF download carries no robots header.
import { routes } from "../../_shared";

/** The pages search engines may index, in the sitemap's order. */
export const indexedPaths: readonly string[] = [
  routes.home,
  routes.experience,
  routes.services,
  routes.cv,
  routes.mcp,
];

const XML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;",
};

function escapeXml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => XML_ESCAPES[char] ?? char);
}

/** A page of the sitemap that one record stands for, dated by that record's last change. */
export interface DatedPath {
  readonly path: string;
  /** An instant, such as the API's `updatedAt`. */
  readonly lastModified: string;
}

/** The `<lastmod>` element of an instant, normalised to UTC; none for a value that is no date. */
function lastmod(instant: string): string {
  const time = Date.parse(instant);
  return Number.isNaN(time) ? "" : `<lastmod>${new Date(time).toISOString()}</lastmod>`;
}

/**
 * The sitemap of the indexed pages on `origin`, followed by `entries` in their order. Only an entry
 * with its own last change is dated: the other pages are composed from many records whose dates do
 * not say when the page changed, and a crawler trusts no `lastmod` once one proves wrong.
 */
export function sitemapXml(origin: string, entries: readonly (string | DatedPath)[] = []): string {
  const urls = [...indexedPaths, ...entries].map((entry) => {
    const path = typeof entry === "string" ? entry : entry.path;
    const date = typeof entry === "string" ? "" : lastmod(entry.lastModified);
    return `  <url><loc>${escapeXml(`${origin}${path}`)}</loc>${date}</url>`;
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    "</urlset>",
    "",
  ].join("\n");
}

/**
 * robots.txt: every crawler may read the whole site, which the `Content-Signal` line states for
 * search, AI answers and AI training alike; the sitemap and the ARD manifest (`Agentmap:`, which
 * agents read before anything else to find the manifest) are on `origin`.
 */
export function robotsTxt(origin: string): string {
  return [
    "# Search engines, AI training crawlers and AI agents acting for a person may all read",
    "# every page. Pages that are not for search say noindex themselves, so nothing is blocked.",
    "User-agent: *",
    "Content-Signal: search=yes, ai-input=yes, ai-train=yes",
    "Allow: /",
    "",
    `Sitemap: ${origin}/sitemap.xml`,
    `Agentmap: ${origin}/.well-known/ard.json`,
    "",
  ].join("\n");
}
