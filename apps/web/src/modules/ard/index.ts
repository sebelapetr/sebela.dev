// The ard module: the site's Agentic Resource Discovery manifest (ARD 1.0) — the document served at
// /.well-known/ard.json and /.well-known/ai-catalog.json that lists what an agent can read on the
// site (the website, llms.txt, the sitemap and, while its endpoint is configured, the public MCP
// server), and the two ways a page points at it: the `<head>` links and the HTTP `Link` header.
// Built from the canonical origin and the MCP endpoint alone, without the API, and importing
// nothing server-only, so `next.config.ts` can use the header too. The seo module serves the
// document (`ardResponse`) and reads the endpoint from the configuration.

import { ardManifest } from "./data/manifest";

/** The manifest's media type (ARD §5.1). */
export const ARD_MEDIA_TYPE = "application/ai-catalog+json";

/**
 * The relation names a page points at the manifest with, each with its own well-known address
 * (both serve the same document): `ai-catalog`, which the ARD specification suggests to new
 * publishers, and `ard`.
 */
const ARD_LINKS = [
  { rel: "ai-catalog", href: "/.well-known/ai-catalog.json" },
  { rel: "ard", href: "/.well-known/ard.json" },
] as const;

/** The `<head>` links of every page that point at the manifest, one per relation name. */
export const ardHeadLinks = ARD_LINKS.map(({ rel, href }) => ({ rel, type: ARD_MEDIA_TYPE, href }));

/**
 * The HTTP `Link` header value that points at the manifest under both relation names. Relative, as
 * RFC 8288 allows: a client resolves it against the address it asked for, so it holds on every
 * origin.
 */
export const ARD_LINK_HEADER = ARD_LINKS.map(
  ({ rel, href }) => `<${href}>; rel="${rel}"; type="${ARD_MEDIA_TYPE}"`,
).join(", ");

/**
 * The manifest of the site on `origin`, with the public MCP server's entry at `mcpEndpoint` when it
 * is not null, serialised the same way on every call, so both well-known addresses answer with
 * byte-identical documents. Every address is on `origin` except the MCP entry's, which is exactly
 * `mcpEndpoint`; throws for an endpoint that is not a normalised absolute http or https address.
 */
export function ardDocument(origin: string, mcpEndpoint: string | null): string {
  return `${JSON.stringify(ardManifest(origin, mcpEndpoint), null, 2)}\n`;
}
