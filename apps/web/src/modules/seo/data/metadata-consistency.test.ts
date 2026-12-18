// Every indexed route's head and structured data agree: the title and description are the same in
// the HTML, Open Graph and Twitter tags and the page's JSON-LD node (or the head's is a shortened
// form of the JSON-LD's), the canonical address is absolute on the configured origin without a
// query or fragment, and every reference to the person is the one `/#person` node. Content pages
// have no structured data and no Open Graph or Twitter tags of their own, so only their head and
// canonical address are checked. The routes are checked to build their head from these functions.
import { readFileSync } from "node:fs";

import type { Metadata } from "next";
import { describe, expect, it } from "vitest";

import { caseStudyPageMetadata, caseStudyStructuredData } from "./case-study-page";
import { contentPageMetadata } from "./content-pages";
import { homepageFacts, pageMetadata } from "./page-metadata";
import { roadmapPageMetadata, roadmapStructuredData, type RoadmapPageFacts } from "./roadmap-page";
import {
  cvStructuredData,
  experienceStructuredData,
  profileStructuredData,
  servicesStructuredData,
  type StructuredProfile,
} from "./structured-data";

const ORIGIN = "https://site.example.test";
const NAME = "Robin Example";
const HEADLINE = "Fictional engineer who builds calm software for logistics and health care";
const BIO =
  "Robin is **made up** for the tests, a fictional engineer who has built calm, careful software " +
  "for logistics, health care and public services, and who now evaluates fictional AI features.";

const ROLE = {
  slug: "signal-works",
  title: "Lead engineer",
  kind: "main_job",
  endedOn: null,
  summary: "Leads a fictional team.",
  organization: { name: "Signal Works", website: "https://signal.example.test/" },
} as const;

const PROFILE: StructuredProfile = {
  name: NAME,
  headline: HEADLINE,
  shortBio: BIO,
  photo: null,
  contact: { email: null, links: [] },
  experiences: [ROLE],
  technologies: [{ name: "TypeScript" }],
  alternateNames: ["Robin Exämple"],
  searchTitle: null,
  searchDescription: null,
};

const OVERVIEW = { name: "AI Engineering Roadmap", href: "/ai-roadmap" };
const AREA = { name: "Signal area", href: "/ai-roadmap/signal-area" };
const DIARY = { name: "Learning Diary", href: "/ai-roadmap/diary" };
const SHELF = { name: "Bookshelf", href: "/ai-roadmap/bookshelf" };
const LONG_SUMMARY = `A fictional summary, ${"with words that run on and on, ".repeat(8)}to the end.`;

const ROADMAP_PAGES: readonly RoadmapPageFacts[] = [
  { name: NAME, kind: "overview", breadcrumbs: [OVERVIEW], summary: LONG_SUMMARY, areas: [AREA] },
  { name: NAME, kind: "area", estimatedMinutes: 60, breadcrumbs: [OVERVIEW, AREA], summary: null },
  {
    name: NAME,
    kind: "module",
    estimatedMinutes: 0,
    breadcrumbs: [OVERVIEW, AREA, { name: "Signal basics", href: "/ai-roadmap/signal-area/b" }],
    summary: LONG_SUMMARY,
  },
  { name: NAME, kind: "diary", breadcrumbs: [OVERVIEW, DIARY], summary: null, days: [] },
  {
    name: NAME,
    kind: "diary-day",
    date: "2026-01-02",
    breadcrumbs: [
      OVERVIEW,
      DIARY,
      { name: "2 January 2026", href: "/ai-roadmap/diary/2026-01-02" },
    ],
    summary: LONG_SUMMARY,
  },
  {
    name: NAME,
    kind: "statistics",
    breadcrumbs: [OVERVIEW, { name: "Statistics", href: "/ai-roadmap/statistics" }],
    summary: null,
  },
  {
    name: NAME,
    kind: "events",
    breadcrumbs: [OVERVIEW, { name: "Events", href: "/ai-roadmap/events" }],
    summary: null,
    events: [],
  },
  { name: NAME, kind: "bookshelf", breadcrumbs: [OVERVIEW, SHELF], summary: null, books: [] },
  {
    name: NAME,
    kind: "book",
    breadcrumbs: [OVERVIEW, SHELF, { name: "A Made-up Book", href: "/ai-roadmap/bookshelf/book" }],
    summary: LONG_SUMMARY,
    book: {
      title: "A Made-up Book",
      author: "Sam Writer",
      isbn: null,
      pages: null,
      year: null,
      image: null,
    },
  },
  {
    name: NAME,
    kind: "reading-guide",
    breadcrumbs: [OVERVIEW, { name: "Reading guide", href: "/ai-roadmap/reading-guide" }],
    summary: LONG_SUMMARY,
    basedOn: { name: "A fictional source", url: "https://source.example.test/" },
  },
];

type Node = Record<string, unknown>;

/** The same text, or `head` is `full` shortened at a word with an ellipsis. */
function agrees(head: string, full: string): boolean {
  if (head === full) return true;
  return head.endsWith("…") && full.startsWith(head.slice(0, -1).trimEnd());
}

/** Every object in the value, however deeply nested. */
function objects(value: unknown): Node[] {
  if (Array.isArray(value)) return value.flatMap(objects);
  if (value === null || typeof value !== "object") return [];
  const node = value as Node;
  return [node, ...Object.values(node).flatMap(objects)];
}

function expectAgreement(metadata: Metadata, data: object): void {
  const title = metadata.title as string;
  const description = metadata.description ?? "";
  const canonical = metadata.alternates?.canonical as string;
  expect(metadata.openGraph).toMatchObject({ title, description, url: canonical });
  expect(metadata.twitter).toMatchObject({ title, description });

  const url = new URL(canonical);
  expect(url.origin).toBe(ORIGIN);
  expect(url.href).toBe(canonical);
  expect(url.search).toBe("");
  expect(url.hash).toBe("");

  const graph = (data as { "@graph": Node[] })["@graph"];
  const page = graph.find(
    (node) =>
      ["WebPage", "ProfilePage"].includes(node["@type"] as string) && node["url"] === canonical,
  );
  if (page === undefined) throw new Error(`No page node at ${canonical}`);
  expect(agrees(title, page["name"] as string), `${title} / ${String(page["name"])}`).toBe(true);
  expect(
    agrees(description, page["description"] as string),
    `${description} / ${String(page["description"])}`,
  ).toBe(true);

  const persons = objects(data).filter(
    (node) => node["@type"] === "Person" && node["name"] === NAME,
  );
  for (const person of persons) expect(person["@id"]).toBe(`${ORIGIN}/#person`);
}

describe("each route's metadata and structured data", () => {
  it.each([
    ["without its search fields", PROFILE],
    [
      "with its search fields",
      {
        ...PROFILE,
        searchTitle: "Robin Example (Exämple) – Fictional software engineer",
        searchDescription: "Robin Example builds fictional software and evaluated AI features.",
      },
    ],
  ])("agree on the homepage %s", (_, profile) => {
    expectAgreement(
      pageMetadata(ORIGIN, "home", homepageFacts(profile)),
      profileStructuredData(ORIGIN, profile),
    );
  });

  it("agree on the experience page", () => {
    const content = { name: NAME, headline: HEADLINE, experiences: [ROLE], technologies: [] };
    expectAgreement(
      pageMetadata(ORIGIN, "experience", content),
      experienceStructuredData(ORIGIN, content),
    );
  });

  it("agree on the services page", () => {
    const content = { name: NAME, headline: HEADLINE, intro: LONG_SUMMARY, services: [] };
    expectAgreement(
      pageMetadata(ORIGIN, "services", { ...content, summary: content.intro }),
      servicesStructuredData(ORIGIN, content),
    );
  });

  it("agree on the CV", () => {
    const content = {
      name: NAME,
      alternateNames: [],
      headline: HEADLINE,
      shortBio: BIO,
      contact: PROFILE.contact,
      experiences: [ROLE],
      technologies: { primary: { core: [], aiEngineeringFocus: [] }, secondary: [] },
    };
    expectAgreement(
      pageMetadata(ORIGIN, "cv", { ...content, summary: content.shortBio }),
      cvStructuredData(ORIGIN, content),
    );
  });

  it("agree on a case study", () => {
    const facts = {
      name: NAME,
      kind: "project",
      title: "A fictional project",
      href: "/case-studies/projects/fictional",
      summary: LONG_SUMMARY,
    } as const;
    expectAgreement(caseStudyPageMetadata(ORIGIN, facts), caseStudyStructuredData(ORIGIN, facts));
  });

  it("agree on an exploration case study", () => {
    const facts = {
      name: NAME,
      kind: "exploration",
      title: "A fictional exploration",
      href: "/case-studies/explorations/fictional",
      summary: LONG_SUMMARY,
    } as const;
    expectAgreement(caseStudyPageMetadata(ORIGIN, facts), caseStudyStructuredData(ORIGIN, facts));
  });

  it.each([
    ["with a description", "A fictional page.\n\nMore of it."],
    ["without a description", "# Only a heading"],
  ])("give a content page %s a head on its canonical address", (_, body) => {
    const metadata = contentPageMetadata(ORIGIN, { slug: "fictional-page", title: "Notes", body });

    expect(metadata.title).toBe("Notes");
    expect(metadata.alternates?.canonical).toBe(`${ORIGIN}/fictional-page`);
    // No preview tags of its own that could disagree with the head.
    expect(metadata.openGraph).toBeUndefined();
    expect(metadata.twitter).toBeUndefined();
  });

  it.each(ROADMAP_PAGES.map((facts) => [facts.kind, facts] as const))(
    "agree on the roadmap's %s page",
    (_, facts) => {
      expectAgreement(roadmapPageMetadata(ORIGIN, facts), roadmapStructuredData(ORIGIN, facts));
    },
  );
});

describe("the routes' metadata", () => {
  const APP = new URL("../../../app/", import.meta.url);
  const source = (file: string) => readFileSync(new URL(file, APP), "utf8");

  it("builds the homepage's head from the profile with homepageMetadata", () => {
    const page = source("page.tsx");

    expect(page).toMatch(/import \{[^}]*\bhomepageMetadata\b[^}]*\} from "\.\.\/modules\/seo";/);
    expect(page).toMatch(
      /export async function generateMetadata\(\)[^{]*\{[^}]*return homepageMetadata\(profile\);/,
    );
  });

  it("builds a content page's head with contentPageMetadata", () => {
    const page = source("[slug]/page.tsx");

    expect(page).toMatch(
      /import \{[^}]*\bcontentPageMetadata\b[^}]*\} from "\.\.\/\.\.\/modules\/seo";/,
    );
    expect(page).toContain("contentPageMetadata(result.page)");
  });
});
