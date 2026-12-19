// The site's Agentic Resource Discovery manifest (ARD 1.0, `application/ai-catalog+json`): what an
// agent can read on the site, as entries that search can find. It is built from the canonical
// origin alone, so it never depends on the API and every copy of it is the same document.

/** One entry of the manifest, as `ArdEntry` of the pinned schema describes it. */
export interface ArdEntry {
  /** `urn:air:<publisher>:<name>`; the publisher is the origin's host name. */
  readonly identifier: string;
  readonly displayName: string;
  readonly description: string;
  /** The media type of what `url` answers with. */
  readonly type: string;
  /** An absolute address on the canonical origin. */
  readonly url: string;
  /** Two to five questions the entry answers, which a search for resources matches against. */
  readonly representativeQueries: readonly string[];
  /** RFC 3339. */
  readonly updatedAt: string;
}

/** The manifest, as `ArdManifest` of the pinned schema describes it. */
export interface ArdManifest {
  readonly specVersion: string;
  readonly entries: readonly ArdEntry[];
}

/** The ARD version the manifest conforms to (the vendored schema in `schema/`). */
const SPEC_VERSION = "1.0";

/**
 * When the entries below last changed. Change it with any entry's definition: a fixed value keeps
 * the two well-known copies and every response identical, and the site's content changing does
 * not change what these resources are. manifest.test.ts pins a hash of the entries beside this
 * date, so an entry that changes without it fails the test.
 */
const ENTRIES_UPDATED_AT = "2026-12-18T00:00:00Z";

/** An entry before it is placed on an origin. */
interface EntryDefinition {
  /** The entry's name within the publisher, the last part of its identifier. */
  readonly name: string;
  /** Follows the host name, e.g. "sebela.dev website". */
  readonly label: string;
  readonly description: string;
  readonly type: string;
  /** The path of the resource on the origin. */
  readonly path: string;
  readonly representativeQueries: readonly string[];
}

/**
 * The entries, in the order they are listed. Each is a document the website serves at a fixed
 * path; the media type is the one it is served as.
 *
 * Extension point: phase 8's public MCP server adds its server card here (type
 * `application/mcp-server-card+json`) once it is deployed, not before.
 *
 * The entries are fixed: the manifest lists llms.txt and the sitemap even while they answer 404
 * (the profile is not published) or 503 (it cannot be read), because the manifest reads nothing
 * from the API and says what the site serves, not what it holds at the moment.
 */
const ENTRIES: readonly EntryDefinition[] = [
  {
    name: "website",
    label: "website",
    description:
      "Professional website of a software engineer: profile, experience, services, case studies, " +
      "the CV and the AI Engineering Roadmap with its study diary and bookshelf.",
    type: "text/html",
    path: "/",
    representativeQueries: [
      "find a software engineer's professional profile and experience",
      "which services does this engineer offer",
      "case studies of delivered software projects",
      "AI Engineering Roadmap with a study diary and bookshelf",
    ],
  },
  {
    name: "llms-txt",
    label: "llms.txt",
    description:
      "Plain-text summary of the website for language models, with links to its pages, " +
      "following the llms.txt convention.",
    type: "text/plain",
    path: "/llms.txt",
    representativeQueries: [
      "plain-text summary of this engineer's website for language models",
      "llms.txt with links to the profile, case studies and roadmap pages",
    ],
  },
  {
    name: "sitemap",
    label: "sitemap",
    description: "XML sitemap of every public page of the website.",
    type: "application/xml",
    path: "/sitemap.xml",
    representativeQueries: [
      "list of every public page of this website",
      "sitemap of the profile, case study and roadmap pages",
    ],
  },
];

/** The manifest of the site on `origin` (a URL origin without a trailing slash). */
export function ardManifest(origin: string, mcpEndpoint: string | null): ArdManifest {
  if (mcpEndpoint !== null) throw new Error("The MCP entry is not implemented yet");
  const host = new URL(origin).hostname;
  return {
    specVersion: SPEC_VERSION,
    entries: ENTRIES.map((entry) => ({
      identifier: `urn:air:${host}:${entry.name}`,
      displayName: `${host} ${entry.label}`,
      description: entry.description,
      type: entry.type,
      url: new URL(entry.path, origin).href,
      representativeQueries: entry.representativeQueries,
      updatedAt: ENTRIES_UPDATED_AT,
    })),
  };
}
