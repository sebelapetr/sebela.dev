// The site's Agentic Resource Discovery manifest (ARD 1.0, `application/ai-catalog+json`): what an
// agent can read on the site, as entries that search can find. It is built from the canonical
// origin and the public MCP server's configured endpoint alone, so it never depends on the API and
// every copy of it is the same document.

/** One entry of the manifest, as `ArdEntry` of the pinned schema describes it. */
export interface ArdEntry {
  /** `urn:air:<publisher>:<name>`; the publisher is the origin's host name. */
  readonly identifier: string;
  readonly displayName: string;
  readonly description: string;
  /** The media type of what `url` answers with. */
  readonly type: string;
  /**
   * An absolute address on the canonical origin; the MCP server's entry alone has the configured
   * endpoint, which may be on another origin.
   */
  readonly url: string;
  /** Two to five questions the entry answers, which a search for resources matches against. */
  readonly representativeQueries: readonly string[];
  /** Keywords for filtering; only where they add what `type` cannot say (the MCP server). */
  readonly tags?: readonly string[];
  /** Plain key-value facts for filtering; only where `type` cannot say them (the MCP server). */
  readonly metadata?: Readonly<Record<string, string>>;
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
const ENTRIES_UPDATED_AT = "2026-12-19T00:00:00Z";

/** An entry before it is placed on an origin. */
interface EntryDefinition {
  /** The entry's name within the publisher, the last part of its identifier. */
  readonly name: string;
  /** Follows the host name, e.g. "sebela.dev website". */
  readonly label: string;
  readonly description: string;
  readonly type: string;
  readonly representativeQueries: readonly string[];
  readonly tags?: readonly string[];
  readonly metadata?: Readonly<Record<string, string>>;
}

/** An entry of a document the website serves on its own origin. */
interface SiteEntryDefinition extends EntryDefinition {
  /** The path of the resource on the origin. */
  readonly path: string;
}

/**
 * The site's own entries, in the order they are listed. Each is a document the website serves at a
 * fixed path; the media type is the one it is served as.
 *
 * The entries are fixed: the manifest lists llms.txt and the sitemap even while they answer 404
 * (the profile is not published) or 503 (it cannot be read), because the manifest reads nothing
 * from the API and says what the site serves, not what it holds at the moment.
 */
const SITE_ENTRIES: readonly SiteEntryDefinition[] = [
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

/**
 * The public MCP server (apps/mcp-public), listed after the site's entries and only while its
 * endpoint is configured. The entry points at the endpoint itself: the server serves no MCP server
 * card, so the entry does not claim one (`application/mcp-server-card+json` is the card's type, not
 * the endpoint's). Its type is what the endpoint answers with, JSON-RPC as JSON (the server never
 * opens an event stream); the tags and metadata say it is MCP over Streamable HTTP without a login.
 * The description names only what the server delivers.
 */
const MCP_ENTRY: EntryDefinition = {
  name: "mcp",
  label: "MCP server",
  description:
    "Public, read-only Model Context Protocol server with structured reads of the professional " +
    "profile and portfolio: experience, projects, services, case studies, education, the AI " +
    "Engineering Roadmap with its study diary, books and events, and technologies. Every record " +
    "carries its source references and its address on the website. Streamable HTTP with JSON " +
    "responses, no authentication; no search, no chat and no writes.",
  type: "application/json",
  representativeQueries: [
    "MCP server with a software engineer's professional profile and experience",
    "read an engineer's projects, services and case studies over MCP",
    "public read-only MCP server for an AI Engineering Roadmap and study diary",
  ],
  tags: ["mcp", "read-only"],
  metadata: { protocol: "mcp", transport: "streamable-http", authentication: "none" },
};

/**
 * The MCP endpoint as configured, which must already be in normal form (the website's
 * configuration parses it): an absolute http or https address without credentials, a query or a
 * fragment. Anything else is refused rather than listed, so no other address can enter the
 * manifest through it. Keep these rules in step with `readPublicMcpUrl` in `src/config.ts`.
 */
function checkedMcpEndpoint(endpoint: string): string {
  const url = URL.canParse(endpoint) ? new URL(endpoint) : null;
  if (
    url === null ||
    (url.protocol !== "http:" && url.protocol !== "https:") ||
    url.username !== "" ||
    url.password !== "" ||
    url.search !== "" ||
    url.hash !== "" ||
    /[?#]/u.test(endpoint) ||
    url.href !== endpoint
  ) {
    throw new Error(
      "The ARD manifest's MCP endpoint must be a normalised absolute http or https address " +
        "without credentials, query or fragment",
    );
  }
  return url.href;
}

/**
 * The manifest of the site on `origin` (a URL origin without a trailing slash), with the public
 * MCP server's entry at `mcpEndpoint` when one is configured (null: no entry, never a guessed
 * address).
 *
 * The origin rule: every entry's address is on `origin`, except the MCP server's, which is exactly
 * `mcpEndpoint` (on its own origin in production, or on `origin` itself). Throws for an endpoint
 * that is not a normalised absolute http or https address.
 */
export function ardManifest(origin: string, mcpEndpoint: string | null): ArdManifest {
  const host = new URL(origin).hostname;
  const placed = (entry: EntryDefinition, url: string): ArdEntry => ({
    identifier: `urn:air:${host}:${entry.name}`,
    displayName: `${host} ${entry.label}`,
    description: entry.description,
    type: entry.type,
    url,
    representativeQueries: entry.representativeQueries,
    ...(entry.tags === undefined ? {} : { tags: entry.tags }),
    ...(entry.metadata === undefined ? {} : { metadata: entry.metadata }),
    updatedAt: ENTRIES_UPDATED_AT,
  });
  const entries = SITE_ENTRIES.map((entry) => placed(entry, new URL(entry.path, origin).href));
  return {
    specVersion: SPEC_VERSION,
    entries:
      mcpEndpoint === null
        ? entries
        : [...entries, placed(MCP_ENTRY, checkedMcpEndpoint(mcpEndpoint))],
  };
}
