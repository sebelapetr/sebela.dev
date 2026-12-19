import { describe, expect, it } from "vitest";

import { indexedPaths, robotsTxt, sitemapXml } from "./indexing";

const ORIGIN = "https://site.example.test";

function locations(xml: string): string[] {
  return [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((match) => match[1] ?? "");
}

describe("indexedPaths", () => {
  it("are the real, stable pages of the profile", () => {
    expect(indexedPaths).toEqual(["/", "/experience", "/services", "/cv", "/mcp"]);
  });

  it("never include the chat, its conversations or the PDF download", () => {
    for (const path of indexedPaths) {
      expect(path).not.toMatch(/^\/(?:ask|cv\/pdf)/);
      expect(path).not.toContain("?");
    }
  });
});

describe("sitemapXml", () => {
  it("lists every indexed page on the configured origin", () => {
    const xml = sitemapXml(ORIGIN);
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n')).toBe(true);
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(locations(xml)).toEqual([
      "https://site.example.test/",
      "https://site.example.test/experience",
      "https://site.example.test/services",
      "https://site.example.test/cv",
      "https://site.example.test/mcp",
    ]);
  });

  it("lists the further pages it is given after the indexed pages, in their order", () => {
    expect(
      locations(sitemapXml(ORIGIN, ["/ai-roadmap", "/ai-roadmap/odd%2Fslug"])).slice(5),
    ).toEqual([
      "https://site.example.test/ai-roadmap",
      "https://site.example.test/ai-roadmap/odd%2Fslug",
    ]);
  });

  it("follows another configured origin", () => {
    expect(locations(sitemapXml("http://other.example.test"))[0]).toBe(
      "http://other.example.test/",
    );
  });

  it("dates an entry by its last change, normalised, and leaves a path without one undated", () => {
    const xml = sitemapXml(ORIGIN, [
      "/ai-roadmap",
      { path: "/colophon", lastModified: "2026-11-02T09:30:00.000Z" },
      { path: "/imprint", lastModified: "2026-11-03T10:00:00+01:00" },
    ]);
    expect(xml).toContain("  <url><loc>https://site.example.test/ai-roadmap</loc></url>\n");
    expect(xml).toContain(
      "  <url><loc>https://site.example.test/colophon</loc><lastmod>2026-11-02T09:30:00.000Z</lastmod></url>\n",
    );
    expect(xml).toContain(
      "<loc>https://site.example.test/imprint</loc><lastmod>2026-11-03T09:00:00.000Z</lastmod>",
    );
  });

  it("never dates the indexed pages, which no single record vouches for", () => {
    const xml = sitemapXml(ORIGIN, [{ path: "/colophon", lastModified: "2026-11-02T09:30:00Z" }]);
    expect(xml.match(/<lastmod>/g)).toHaveLength(1);
  });

  it("leaves out a last change that is not a date rather than emitting it", () => {
    const xml = sitemapXml(ORIGIN, [{ path: "/colophon", lastModified: "not a date" }]);
    expect(locations(xml)).toContain("https://site.example.test/colophon");
    expect(xml).not.toContain("<lastmod>");
  });

  it("escapes an origin's XML characters", () => {
    const xml = sitemapXml("https://a&b.example.test");
    expect(xml).toContain("<loc>https://a&amp;b.example.test/</loc>");
    expect(xml).not.toContain("a&b");
  });
});

describe("robotsTxt", () => {
  it("lets every crawler read the site and points at the sitemap and the ARD manifest on the configured origin", () => {
    expect(robotsTxt(ORIGIN)).toBe(
      [
        "# Search engines, AI training crawlers and AI agents acting for a person may all read",
        "# every page. Pages that are not for search say noindex themselves, so nothing is blocked.",
        "User-agent: *",
        "Content-Signal: search=yes, ai-input=yes, ai-train=yes",
        "Allow: /",
        "",
        "Sitemap: https://site.example.test/sitemap.xml",
        "Agentmap: https://site.example.test/.well-known/ard.json",
        "",
      ].join("\n"),
    );
  });

  it("blocks no path for any crawler, so each page's own noindex stays readable", () => {
    expect(robotsTxt(ORIGIN)).not.toMatch(/^Disallow:\s*\S/m);
    expect(robotsTxt(ORIGIN).match(/^User-agent:/gm)).toEqual(["User-agent:"]);
  });

  it("follows another configured origin", () => {
    expect(robotsTxt("http://other.example.test")).toContain(
      "Sitemap: http://other.example.test/sitemap.xml\n" +
        "Agentmap: http://other.example.test/.well-known/ard.json\n",
    );
  });
});
