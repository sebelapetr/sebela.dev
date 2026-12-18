// The ard module: the site's Agentic Resource Discovery manifest (ARD 1.0) — the document served at
// /.well-known/ard.json and /.well-known/ai-catalog.json that lists what an agent can read on the
// site (the website, llms.txt and the sitemap), and the two ways a page points at it: the `<head>`
// link and the HTTP `Link` header. Built from the canonical origin alone, without the API, and
// importing nothing server-only, so `next.config.ts` can use the header too. The seo module serves
// the document (`ardResponse`).

import { ardManifest } from "./data/manifest";

/** The manifest's media type (ARD §5.1). */
export const ARD_MEDIA_TYPE = "application/ai-catalog+json";

/** Where the manifest is served; /.well-known/ai-catalog.json serves the same document. */
const ARD_PATH = "/.well-known/ard.json";

/** The `<head>` link of every page that points at the manifest (`<link rel="ard">`). */
export const ardHeadLink = { rel: "ard", type: ARD_MEDIA_TYPE, href: ARD_PATH } as const;

/**
 * The HTTP `Link` header value that points at the manifest. Relative, as RFC 8288 allows: a client
 * resolves it against the address it asked for, so it holds on every origin.
 */
export const ARD_LINK_HEADER = `<${ARD_PATH}>; rel="ard"; type="${ARD_MEDIA_TYPE}"`;

/**
 * The manifest of the site on `origin`, serialised the same way on every call, so both well-known
 * addresses answer with byte-identical documents.
 */
export function ardDocument(origin: string): string {
  return `${JSON.stringify(ardManifest(origin), null, 2)}\n`;
}
