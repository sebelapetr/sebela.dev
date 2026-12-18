import { describe, expect, it } from "vitest";

import { pageMetadata } from "./page-metadata";

const ORIGIN = "https://site.example.test";
const FACTS = { name: "Robin Example", headline: "Fictional engineer for tests" };

describe("pageMetadata", () => {
  it("titles the homepage with the name and headline", () => {
    expect(pageMetadata(ORIGIN, "home", FACTS).title).toBe(
      "Robin Example · Fictional engineer for tests",
    );
  });

  it("keeps every title within 60 characters, shortening the headline and never the name", () => {
    const headline = "Fictional engineer who builds calm software for logistics and health care";
    const home = pageMetadata(ORIGIN, "home", { ...FACTS, headline });
    expect(home.title).toBe("Robin Example · Fictional engineer who builds calm software…");
    for (const page of ["home", "experience", "services", "cv"] as const) {
      const title = pageMetadata(ORIGIN, page, { ...FACTS, headline }).title as string;
      expect(Array.from(title).length).toBeLessThanOrEqual(60);
      expect(title).toContain("Robin Example");
    }
  });

  it.each([
    ["experience", "Experience · Robin Example"],
    ["services", "Services · Robin Example"],
    ["cv", "CV · Robin Example"],
  ] as const)("titles the %s page with its name and the person's", (page, title) => {
    expect(pageMetadata(ORIGIN, page, FACTS).title).toBe(title);
  });

  it("describes a page with its summary as plain text", () => {
    const metadata = pageMetadata(ORIGIN, "home", {
      ...FACTS,
      summary: "Robin is **made up** for [the tests](https://example.test).\n\nMore later.",
    });
    expect(metadata.description).toBe("Robin is made up for the tests.");
  });

  it("falls back to the headline without a summary or with an empty one", () => {
    expect(pageMetadata(ORIGIN, "services", { ...FACTS, summary: null }).description).toBe(
      FACTS.headline,
    );
    expect(pageMetadata(ORIGIN, "services", { ...FACTS, summary: " ** ** " }).description).toBe(
      FACTS.headline,
    );
  });

  it("keeps a long description short enough for a search result", () => {
    const summary = Array.from({ length: 80 }, (_, i) => `word${String(i)}`).join(" ");
    const description = pageMetadata(ORIGIN, "home", { ...FACTS, summary }).description ?? "";
    expect(description.length).toBeLessThanOrEqual(160);
    expect(description.endsWith("…")).toBe(true);
  });

  it.each([
    ["home", "https://site.example.test/"],
    ["experience", "https://site.example.test/experience"],
    ["services", "https://site.example.test/services"],
    ["cv", "https://site.example.test/cv"],
  ] as const)("gives the %s page its canonical address on the configured origin", (page, url) => {
    const metadata = pageMetadata(ORIGIN, page, FACTS);
    expect(metadata.alternates?.canonical).toBe(url);
    expect(metadata.openGraph).toMatchObject({ url });
  });

  it("follows another configured origin, never a fixed host", () => {
    const metadata = pageMetadata("http://other.example.test", "cv", FACTS);
    expect(metadata.alternates?.canonical).toBe("http://other.example.test/cv");
  });

  it("gives Open Graph the same title and description and the person as the site's name", () => {
    expect(pageMetadata(ORIGIN, "experience", FACTS).openGraph).toEqual({
      type: "website",
      url: "https://site.example.test/experience",
      title: "Experience · Robin Example",
      description: FACTS.headline,
      siteName: "Robin Example",
      images: [
        {
          url: "https://site.example.test/og/experience",
          width: 1200,
          height: 630,
          type: "image/png",
          alt: "Experience · Robin Example",
        },
      ],
    });
  });

  it.each([
    ["home", "https://site.example.test/og/home"],
    ["experience", "https://site.example.test/og/experience"],
    ["services", "https://site.example.test/og/services"],
    ["cv", "https://site.example.test/og/cv"],
  ] as const)("gives the %s page its own preview image on the configured origin", (page, url) => {
    const metadata = pageMetadata(ORIGIN, page, FACTS);
    expect(metadata.openGraph?.images).toEqual([expect.objectContaining({ url })]);
  });

  it("offers the preview image as a large card to every reader of Twitter cards", () => {
    expect(pageMetadata(ORIGIN, "cv", FACTS).twitter).toEqual({
      card: "summary_large_image",
      title: "CV · Robin Example",
      description: FACTS.headline,
      images: ["https://site.example.test/og/cv"],
    });
  });

  describe("the homepage's own search title and description", () => {
    const SEARCH = {
      ...FACTS,
      summary: "Robin is **made up** for the tests.",
      searchTitle: "Robin Example (Exemple) – Fictional software engineer",
      searchDescription:
        "Robin Example builds fictional software and evaluated AI features for the tests.",
    };

    it("titles and describes the homepage with them, in its Open Graph and Twitter tags too", () => {
      const metadata = pageMetadata(ORIGIN, "home", SEARCH);
      expect(metadata.title).toBe(SEARCH.searchTitle);
      expect(metadata.description).toBe(SEARCH.searchDescription);
      expect(metadata.openGraph).toMatchObject({
        title: SEARCH.searchTitle,
        description: SEARCH.searchDescription,
        images: [expect.objectContaining({ alt: SEARCH.searchTitle })],
      });
      expect(metadata.twitter).toMatchObject({
        title: SEARCH.searchTitle,
        description: SEARCH.searchDescription,
      });
    });

    it("uses each one alone, keeping the other's fallback", () => {
      const titled = pageMetadata(ORIGIN, "home", { ...SEARCH, searchDescription: null });
      expect(titled.title).toBe(SEARCH.searchTitle);
      expect(titled.description).toBe("Robin is made up for the tests.");
      const described = pageMetadata(ORIGIN, "home", { ...SEARCH, searchTitle: null });
      expect(described.title).toBe("Robin Example · Fictional engineer for tests");
      expect(described.description).toBe(SEARCH.searchDescription);
    });

    it("leaves the homepage's metadata unchanged without them", () => {
      const without = pageMetadata(ORIGIN, "home", { ...FACTS, summary: SEARCH.summary });
      expect(
        pageMetadata(ORIGIN, "home", { ...SEARCH, searchTitle: null, searchDescription: null }),
      ).toEqual(without);
      expect(
        pageMetadata(ORIGIN, "home", { ...SEARCH, searchTitle: " ", searchDescription: "" }),
      ).toEqual(without);
    });

    it("keeps them within the lengths a search result shows whole", () => {
      const metadata = pageMetadata(ORIGIN, "home", {
        ...SEARCH,
        searchTitle: "Robin Example – Fictional engineer who builds calm software for tests",
        searchDescription: `${"Fictional words for a search result, ".repeat(4)}${"x".repeat(11)}.`,
      });
      expect(metadata.title).toBe("Robin Example – Fictional engineer who builds calm software…");
      expect(Array.from(metadata.title as string).length).toBeLessThanOrEqual(60);
      expect(metadata.description).toHaveLength(160);
      expect(metadata.description).toMatch(/x\.$/);
    });

    it("shows them as plain text, Markdown marks included, with whitespace collapsed", () => {
      const metadata = pageMetadata(ORIGIN, "home", {
        ...SEARCH,
        searchTitle: "  **Robin**  Example \t [tests](x) ",
        searchDescription: " Builds *fictional*   [software](https://example.test)\t_here_. ",
      });
      expect(metadata.title).toBe("**Robin** Example [tests](x)");
      expect(metadata.description).toBe(
        "Builds *fictional* [software](https://example.test) _here_.",
      );
    });

    it.each(["experience", "services", "cv"] as const)("never changes the %s page", (page) => {
      expect(pageMetadata(ORIGIN, page, SEARCH)).toEqual(
        pageMetadata(ORIGIN, page, { ...FACTS, summary: SEARCH.summary }),
      );
    });
  });

  it("keeps markup in the facts as plain characters for Next to escape", () => {
    const metadata = pageMetadata(ORIGIN, "home", {
      name: "</title><script>alert(1)</script>",
      headline: "A & B",
    });
    expect(metadata.title).toBe("</title><script>alert(1)</script> · A & B");
  });
});
