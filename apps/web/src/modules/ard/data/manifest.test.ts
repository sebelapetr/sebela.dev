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

describe("ardManifest", () => {
  it("uses the pinned ARD 1.0 schema, unchanged", () => {
    expect(createHash("sha256").update(schemaText).digest("hex")).toBe(SCHEMA_SHA256);
  });

  it.each(ORIGINS)("is a valid ARD manifest on %s", (origin) => {
    const manifest = ardManifest(origin);
    const validateManifest = validator("ArdManifest");
    expect(validateManifest(manifest), JSON.stringify(validateManifest.errors)).toBe(true);
    const validateEntry = validator("ArdEntry");
    for (const entry of manifest.entries) {
      expect(validateEntry(entry), JSON.stringify(validateEntry.errors)).toBe(true);
    }
  });

  it("declares ARD 1.0", () => {
    expect(ardManifest("https://site.example.test").specVersion).toBe("1.0");
  });

  it.each(ORIGINS)("points only at absolute addresses on %s", (origin) => {
    for (const entry of ardManifest(origin).entries) {
      const url = new URL(entry.url);
      expect(url.href).toBe(entry.url);
      expect(url.origin).toBe(origin);
    }
  });

  it("lists the website, llms.txt and the sitemap with their media types", () => {
    expect(
      ardManifest("https://site.example.test").entries.map(({ url, type }) => ({ url, type })),
    ).toEqual([
      { url: "https://site.example.test/", type: "text/html" },
      { url: "https://site.example.test/llms.txt", type: "text/plain" },
      { url: "https://site.example.test/sitemap.xml", type: "application/xml" },
    ]);
  });

  it("names the entries urn:air:<host>:<name>", () => {
    expect(ardManifest("https://sebela.dev").entries.map((entry) => entry.identifier)).toEqual([
      "urn:air:sebela.dev:website",
      "urn:air:sebela.dev:llms-txt",
      "urn:air:sebela.dev:sitemap",
    ]);
  });

  it.each(ORIGINS)("gives every entry on %s what discovery needs", (origin) => {
    const entries = ardManifest(origin).entries;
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
  });
});

// The entries as they were when ENTRIES_UPDATED_AT was last set, on a fixed origin and without
// their updatedAt: changing an entry changes this hash, and the test below then fails until the date
// is moved on together with it.
const ENTRIES_SHA256 = "7be16ff4b0931628b4be52b2f05dfe824ded9619aa84a9eb1a2a20d14f7cbf5d";
const ENTRIES_UPDATED_AT = "2026-12-18T00:00:00Z";

function entriesHash(): string {
  const entries = ardManifest("https://site.example.test").entries.map((entry) => ({
    ...entry,
    updatedAt: undefined,
  }));
  return createHash("sha256").update(JSON.stringify(entries)).digest("hex");
}

describe("the entries' updatedAt", () => {
  it("moves on whenever an entry changes (bump the date in manifest.ts, then both values here)", () => {
    const updatedAt = new Set(
      ardManifest("https://site.example.test").entries.map((e) => e.updatedAt),
    );
    expect({ updatedAt: [...updatedAt], entries: entriesHash() }).toEqual({
      updatedAt: [ENTRIES_UPDATED_AT],
      entries: ENTRIES_SHA256,
    });
  });
});

describe("ardDocument", () => {
  it("serialises the manifest the same way on every call", () => {
    const document = ardDocument("https://site.example.test");
    expect(ardDocument("https://site.example.test")).toBe(document);
    expect(JSON.parse(document)).toEqual(ardManifest("https://site.example.test"));
    expect(document.endsWith("}\n")).toBe(true);
  });
});
