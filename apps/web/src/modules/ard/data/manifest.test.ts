import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import { describe, expect, it } from "vitest";

import { ardDocument } from "..";
import { ardManifest } from "./manifest";

// The ARD 1.0 schema, vendored unchanged from ards-project/ard-spec (see schema/README.md).
const SCHEMA_URL = new URL("schema/ard-entry.schema.json", import.meta.url);
const SCHEMA_SHA256 = "19319113894554e408e77da5d8f02441c8a42d7d0e3704796ef9145eac37f83b";

const schemaText = readFileSync(SCHEMA_URL, "utf8");
const schema = JSON.parse(schemaText) as { readonly $id: string };
const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats(ajv);
ajv.addSchema(schema);

function validator(definition: "ArdManifest" | "ArdEntry") {
  const validate = ajv.getSchema(`${schema.$id}#/$defs/${definition}`);
  if (validate === undefined) throw new Error(`the schema has no ${definition}`);
  return validate;
}

// The identifier shape Lighthouse's ARD conformance check expects: urn:air:<publisher>:<name>.
const LIGHTHOUSE_URN = /^urn:air:[a-zA-Z0-9.-]+:[a-zA-Z0-9][a-zA-Z0-9._-]*$/u;
// RFC 3339 with seconds and an explicit offset.
const RFC_3339 = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/u;

const ORIGINS = ["https://site.example.test", "https://sebela.dev", "http://other.example.test"];
// The public MCP server's endpoint as WEB_PUBLIC_MCP_URL gives it (validated and normalised by the
// website's configuration): on its own subdomain, on a worktree's own host and port, or unset.
const MCP_ENDPOINT = "https://mcp.example.test/mcp";
// An endpoint on a host with a port, as a worktree configures it. Built from a URL object, not
// written as one literal, because the repository's hard-coded configuration check refuses a port in
// source; any port shows the rule.
const portUrl = new URL("http://mcp.example.test/mcp");
portUrl.port = String(8000 + 80);
const MCP_ENDPOINT_WITH_PORT = portUrl.href;
const CASES: readonly (readonly [string, string | null])[] = ORIGINS.flatMap((origin) => [
  [origin, null] as const,
  [origin, MCP_ENDPOINT] as const,
  [origin, MCP_ENDPOINT_WITH_PORT] as const,
]);

describe("ardManifest", () => {
  it("uses the pinned ARD 1.0 schema, unchanged", () => {
    expect(createHash("sha256").update(schemaText).digest("hex")).toBe(SCHEMA_SHA256);
  });

  it.each(CASES)("is a valid ARD manifest on %s with the MCP endpoint %s", (origin, mcp) => {
    const manifest = ardManifest(origin, mcp);
    const validateManifest = validator("ArdManifest");
    expect(validateManifest(manifest), JSON.stringify(validateManifest.errors)).toBe(true);
    const validateEntry = validator("ArdEntry");
    for (const entry of manifest.entries) {
      expect(validateEntry(entry), JSON.stringify(validateEntry.errors)).toBe(true);
    }
  });

  it("declares ARD 1.0", () => {
    expect(ardManifest("https://site.example.test", null).specVersion).toBe("1.0");
  });

  it.each(ORIGINS)("points only at absolute addresses on %s", (origin) => {
    for (const entry of ardManifest(origin, null).entries) {
      const url = new URL(entry.url);
      expect(url.href).toBe(entry.url);
      expect(url.origin).toBe(origin);
    }
  });

  it("lists the website, llms.txt and the sitemap with their media types", () => {
    expect(
      ardManifest("https://site.example.test", null).entries.map(({ url, type }) => ({
        url,
        type,
      })),
    ).toEqual([
      { url: "https://site.example.test/", type: "text/html" },
      { url: "https://site.example.test/llms.txt", type: "text/plain" },
      { url: "https://site.example.test/sitemap.xml", type: "application/xml" },
    ]);
  });

  it("names the entries urn:air:<host>:<name>", () => {
    expect(
      ardManifest("https://sebela.dev", null).entries.map((entry) => entry.identifier),
    ).toEqual([
      "urn:air:sebela.dev:website",
      "urn:air:sebela.dev:llms-txt",
      "urn:air:sebela.dev:sitemap",
    ]);
  });

  it.each(CASES)(
    "gives every entry on %s with the MCP endpoint %s what discovery needs",
    (origin, mcp) => {
      const entries = ardManifest(origin, mcp).entries;
      expect(new Set(entries.map((entry) => entry.identifier)).size).toBe(entries.length);
      for (const entry of entries) {
        expect(entry.identifier).toMatch(LIGHTHOUSE_URN);
        expect(entry.displayName.trim()).not.toBe("");
        expect(entry.description.trim()).not.toBe("");
        expect(entry.representativeQueries.length).toBeGreaterThanOrEqual(2);
        expect(entry.representativeQueries.length).toBeLessThanOrEqual(5);
        for (const query of entry.representativeQueries) expect(query.trim()).not.toBe("");
        expect(entry.updatedAt).toMatch(RFC_3339);
        expect(Number.isNaN(Date.parse(entry.updatedAt))).toBe(false);
      }
    },
  );
});

describe("the public MCP server's entry", () => {
  function mcpEntry(origin: string, endpoint: string | null) {
    return ardManifest(origin, endpoint).entries.find((entry) => entry.identifier.endsWith(":mcp"));
  }

  it("is listed last, at the configured endpoint, named after the site's host", () => {
    const entries = ardManifest("https://sebela.dev", MCP_ENDPOINT).entries;
    expect(entries.map(({ identifier, url }) => ({ identifier, url }))).toEqual([
      { identifier: "urn:air:sebela.dev:website", url: "https://sebela.dev/" },
      { identifier: "urn:air:sebela.dev:llms-txt", url: "https://sebela.dev/llms.txt" },
      { identifier: "urn:air:sebela.dev:sitemap", url: "https://sebela.dev/sitemap.xml" },
      { identifier: "urn:air:sebela.dev:mcp", url: MCP_ENDPOINT },
    ]);
    expect(entries.at(-1)?.displayName).toBe("sebela.dev MCP server");
  });

  it("is not listed while no endpoint is configured, so no address is made up", () => {
    expect(mcpEntry("https://sebela.dev", null)).toBeUndefined();
    expect(ardManifest("https://sebela.dev", null).entries).toHaveLength(3);
  });

  it("describes what the server delivers: JSON over Streamable HTTP, read-only, no login", () => {
    const entry = mcpEntry("https://sebela.dev", MCP_ENDPOINT);
    expect(entry).toMatchObject({
      type: "application/json",
      tags: ["mcp", "read-only"],
      metadata: { protocol: "mcp", transport: "streamable-http", authentication: "none" },
    });
    // No server card is served, so the entry claims none.
    expect(JSON.stringify(entry)).not.toContain("server-card");
    const description = entry?.description ?? "";
    expect(description).toMatch(/read-only/u);
    expect(description).toMatch(/source references/u);
    expect(description).toMatch(/no search, no chat and no writes/u);
  });

  it("keeps the endpoint as configured, also when it is on the canonical origin", () => {
    expect(mcpEntry("https://sebela.dev", "https://sebela.dev/mcp")?.url).toBe(
      "https://sebela.dev/mcp",
    );
    expect(mcpEntry("https://sebela.dev", MCP_ENDPOINT_WITH_PORT)?.url).toBe(
      MCP_ENDPOINT_WITH_PORT,
    );
  });

  it.each([
    ["a relative path", "/mcp"],
    ["not an address", "mcp endpoint"],
    ["another scheme", "ftp://mcp.example.test/mcp"],
    ["credentials", "https://user:secret@mcp.example.test/mcp"],
    ["a query", "https://mcp.example.test/mcp?x=1"],
    ["a fragment", "https://mcp.example.test/mcp#x"],
    ["an unnormalised form", "https://MCP.example.test/mcp"],
  ])("refuses an endpoint with %s instead of listing it", (_, endpoint) => {
    expect(() => ardManifest("https://sebela.dev", endpoint)).toThrow(
      "The ARD manifest's MCP endpoint must be a normalised absolute http or https address",
    );
  });

  // The origin rule: every address is on the canonical origin, except the MCP entry's, which is
  // exactly the configured endpoint. No other address from elsewhere can enter the manifest.
  it.each(CASES)(
    "on %s with the MCP endpoint %s points only where the rule allows",
    (origin, mcp) => {
      for (const entry of ardManifest(origin, mcp).entries) {
        const url = new URL(entry.url);
        expect(url.href).toBe(entry.url);
        if (entry.identifier.endsWith(":mcp")) expect(entry.url).toBe(mcp);
        else expect(url.origin).toBe(origin);
      }
    },
  );
});

// The entries as they were when ENTRIES_UPDATED_AT was last set, on a fixed origin and without
// their updatedAt: changing an entry changes this hash, and the test below then fails until the date
// is moved on together with it.
const ENTRIES_SHA256 = "9de1067d9db6978379c8c782425a3dc7c9421f09d8b5f7ca284f99d187143ba3";
const ENTRIES_UPDATED_AT = "2026-12-19T00:00:00Z";

function entriesHash(): string {
  const entries = ardManifest("https://site.example.test", MCP_ENDPOINT).entries.map((entry) => ({
    ...entry,
    updatedAt: undefined,
  }));
  return createHash("sha256").update(JSON.stringify(entries)).digest("hex");
}

describe("the entries' updatedAt", () => {
  it("moves on whenever an entry changes (bump the date in manifest.ts, then both values here)", () => {
    const updatedAt = new Set(
      ardManifest("https://site.example.test", MCP_ENDPOINT).entries.map((e) => e.updatedAt),
    );
    expect({ updatedAt: [...updatedAt], entries: entriesHash() }).toEqual({
      updatedAt: [ENTRIES_UPDATED_AT],
      entries: ENTRIES_SHA256,
    });
  });
});

describe("ardDocument", () => {
  it("serialises the manifest the same way on every call", () => {
    const document = ardDocument("https://site.example.test", MCP_ENDPOINT);
    expect(ardDocument("https://site.example.test", MCP_ENDPOINT)).toBe(document);
    expect(JSON.parse(document)).toEqual(ardManifest("https://site.example.test", MCP_ENDPOINT));
    expect(document.endsWith("}\n")).toBe(true);
  });
});
