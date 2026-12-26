import { describe, expect, it } from "vitest";

import type { Experience, Exploration, Project, Service } from "@sebela/api-client";

import type { HomepageProfile } from "../../profile";
import { llmsTxt } from "./llms-txt";
import type { RoadmapDiscovery } from "./roadmap-discovery";

const ORIGIN = "https://site.example.test";
const STAMP = "2026-01-01T00:00:00.000Z";

function experience(overrides: Partial<Experience> = {}): Experience {
  return {
    id: "6c1d3e5f-7a9b-4c2d-8e0f-1a3b5c7d9e21",
    slug: "fictional-staff-engineer",
    title: "Staff engineer",
    kind: "main_job",
    startedOn: "2022-01-03",
    endedOn: null,
    summary: "Fictional **work** for tests.\n\nA second paragraph.",
    responsibilities: [],
    inCv: true,
    organization: {
      id: "7d2e4f6a-8b0c-4d3e-9f1a-2b4c6d8e0f32",
      slug: "fictional-company",
      name: "Fictional Company",
      website: null,
      description: null,
      logoId: null,
      logoDarkId: null,
      createdAt: STAMP,
      updatedAt: STAMP,
    },
    technologies: [],
    projects: [],
    testimonials: [],
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

function exploration(overrides: Partial<Exploration> = {}): Exploration {
  return {
    id: "0a5b7c9d-1e3f-4a6b-8c4d-5e7f9a1b3c65",
    slug: "fictional-exploration",
    name: "Fictional exploration",
    summary: "A made-up experiment.",
    status: "designed",
    concepts: [],
    startedOn: "2026-02-01",
    endedOn: null,
    selectedForHomepage: false,
    homepagePosition: null,
    coverId: null,
    coverDarkId: null,
    homepageCard: null,
    position: 0,
    technologies: [],
    caseStudy: null,
    topics: [],
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

function project(overrides: Partial<Project> = {}): Project {
  return {
    id: "2e4f6a8c-0b1d-4e3f-8a5c-7e9b1d3f5a70",
    slug: "fictional-route-planner",
    experience: "fictional-staff-engineer",
    name: "Route planner",
    summary: "Plans **fictional** delivery routes.",
    problem: "Drivers planned routes by hand.",
    workDone: "Built a planner.",
    result: "The team plans a day in minutes.",
    startedOn: "2022-05-02",
    endedOn: null,
    links: [],
    selectedForHomepage: false,
    homepagePosition: null,
    position: 0,
    coverId: null,
    coverDarkId: null,
    homepageCard: null,
    technologies: [],
    caseStudy: null,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

function service(overrides: Partial<Service> = {}): Service {
  return {
    id: "1b6c8d0e-2f4a-4b7c-9d5e-6f8a0b2c4d76",
    slug: "fictional-service",
    name: "Fictional service",
    summary: "A made-up service.",
    audience: "Fictional teams.",
    deliverable: "A fictional tool.",
    position: 0,
    evidence: [],
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

function profile(overrides: Partial<HomepageProfile> = {}): HomepageProfile {
  return {
    name: "Robin Example",
    headline: "Fictional engineer for tests",
    shortBio: "Robin is **made up** for the tests.",
    photo: null,
    contact: {
      email: { address: "robin@example.test", href: "mailto:robin@example.test" },
      links: [{ label: "Code", url: "https://code.example.test/robin" }],
    },
    careerStartedOn: null,
    experienceSummary: null,
    assistantEvidence: null,
    focusAreas: [],
    alternateNames: [],
    searchTitle: null,
    searchDescription: null,
    experiences: [experience()],
    projects: [],
    technologies: [],
    engineeringFocus: [],
    aiEngineeringFocus: [],
    currentFocus: [],
    explorations: [exploration()],
    currentLearning: [],
    services: [service()],
    cvPdf: { updatedOn: "2026-03-01" },
    covers: { projects: new Map(), explorations: new Map() },
    selectedTestimonial: null,
    ...overrides,
  };
}

const ROADMAP: RoadmapDiscovery = {
  areas: [
    {
      slug: "signal-area",
      name: "Signal area",
      description: "Learns **signals**.\n\nMore later.",
      modules: [
        { slug: "signal-basics", name: "Signal basics", description: null },
        { slug: "odd/slug", name: "Odd", description: "An odd one." },
      ],
    },
    { slug: "quiet-area", name: "Quiet area", description: null, modules: [] },
  ],
  diaryDates: ["2026-03-02"],
  books: [
    { slug: "quiet-orbit", title: "The Quiet Orbit", author: "Ada Example" },
    { slug: "notes", title: "Untitled Notes", author: null },
  ],
};

const NO_ROADMAP: RoadmapDiscovery = { areas: [], diaryDates: [], books: [] };

/** The profile's llms.txt with a roadmap that has no areas, days or books. */
function llms(origin: string, homepage: HomepageProfile): string {
  return llmsTxt(origin, homepage, NO_ROADMAP);
}

describe("llmsTxt", () => {
  it("writes the profile in the llms.txt layout on the configured origin", () => {
    expect(llmsTxt(ORIGIN, profile(), ROADMAP)).toBe(
      [
        "# Robin Example",
        "",
        "> Fictional engineer for tests",
        "",
        "Robin is made up for the tests.",
        "",
        "## Pages",
        "",
        "- [Home](https://site.example.test/): Profile, selected work, current focus and contact",
        "- [Experience](https://site.example.test/experience): Career timeline, projects, technologies and independent R&D",
        "- [Services](https://site.example.test/services): Services on offer and how a collaboration runs",
        "- [CV](https://site.example.test/cv): The CV as a web page",
        "- [CV (PDF)](https://site.example.test/cv/pdf): The current CV as a PDF, uploaded on March 1st, 2026",
        "- [MCP server](https://site.example.test/mcp): How to connect an AI client to the public, read-only MCP server",
        "",
        "## Experience",
        "",
        "- [Staff engineer, Fictional Company](https://site.example.test/experience#experience-fictional-staff-engineer): January 3rd, 2022 – present. Fictional work for tests.",
        "",
        "## Services",
        "",
        "- [Fictional service](https://site.example.test/services#service-fictional-service): A made-up service.",
        "",
        "## Independent R&D",
        "",
        "- [Fictional exploration](https://site.example.test/experience#exploration-fictional-exploration): Designed (unimplemented design, planned or architected only). A made-up experiment.",
        "",
        "## AI Engineering Roadmap",
        "",
        "- [AI Engineering Roadmap](https://site.example.test/ai-roadmap): Learning areas and modules with their resources, progress and estimates",
        "- [Learning Diary](https://site.example.test/ai-roadmap/diary): Study time, sessions and notes, day by day",
        "- [Learning Statistics](https://site.example.test/ai-roadmap/diary/stats): Study time by area, module and period",
        "- [Events](https://site.example.test/ai-roadmap/events): Events attended, with takeaways",
        "- [Bookshelf](https://site.example.test/ai-roadmap/bookshelf): Books read, being read and to read",
        "- [How to Read Effectively](https://site.example.test/ai-roadmap/how-to-read-effectively): How to remember what you read",
        "",
        "## Learning areas",
        "",
        "- [Signal area](https://site.example.test/ai-roadmap/signal-area): Learns signals.",
        "  - [Signal basics](https://site.example.test/ai-roadmap/signal-area/signal-basics)",
        "  - [Odd](https://site.example.test/ai-roadmap/signal-area/odd%2Fslug): An odd one.",
        "- [Quiet area](https://site.example.test/ai-roadmap/quiet-area)",
        "",
        "## Bookshelf",
        "",
        "- [The Quiet Orbit by Ada Example](https://site.example.test/ai-roadmap/bookshelf/quiet-orbit)",
        "- [Untitled Notes](https://site.example.test/ai-roadmap/bookshelf/notes)",
        "",
        "## Contact",
        "",
        "- Email: robin@example.test",
        "- [Code](https://code.example.test/robin)",
        "",
      ].join("\n"),
    );
  });

  it("follows another configured origin", () => {
    const text = llms("http://other.example.test", profile());
    expect(text).toContain("- [Home](http://other.example.test/)");
    expect(text).not.toContain("site.example.test");
  });

  it("leaves out sections and the PDF the profile does not have", () => {
    const text = llms(
      ORIGIN,
      profile({
        experiences: [],
        services: [],
        explorations: [],
        cvPdf: null,
        contact: { email: null, links: [] },
      }),
    );
    expect(text).not.toMatch(/## (?:Experience|Services|Independent R&D|Contact)/);
    expect(text).not.toContain("/cv/pdf");
    expect(text).toContain("## Pages");
  });

  it("never lists the chat or its conversations", () => {
    const text = llmsTxt(ORIGIN, profile(), ROADMAP);
    expect(text).not.toMatch(/\/ask|\?c=/);
  });

  it("lists the roadmap's own pages without areas or books, and no empty section", () => {
    const text = llms(ORIGIN, profile());
    expect(text).toContain("## AI Engineering Roadmap\n");
    expect(text).toContain(
      "- [How to Read Effectively](https://site.example.test/ai-roadmap/how-to-read-effectively)",
    );
    expect(text).not.toMatch(/## (?:Learning areas|Bookshelf)/);
  });

  it("keeps a roadmap name from breaking the Markdown structure", () => {
    const text = llmsTxt(ORIGIN, profile(), {
      ...NO_ROADMAP,
      areas: [
        {
          slug: "area",
          name: "Area](https://evil.example.test)\n## Injected",
          description: "Text\n- not a list item",
          modules: [{ slug: "module", name: "[Module]", description: null }],
        },
      ],
      books: [{ slug: "book", title: "Book\n# Title", author: "A]uthor" }],
    });
    expect(text).not.toMatch(/^## Injected/m);
    expect(text).not.toMatch(/^# Title/m);
    expect(text).not.toMatch(/[^\\]\]\(https:\/\/evil/);
    expect(text).toContain(": Text not a list item\n");
    expect(text).toContain("  - [\\[Module\\]](");
    expect(text).toContain("[Book # Title by A\\]uthor](");
  });

  it("keeps unsafe text from breaking the Markdown structure", () => {
    const text = llms(
      ORIGIN,
      profile({
        name: "Robin\n## Injected",
        headline: "Line one\n\n# Line two",
        experiences: [
          experience({
            title: "Lead](https://evil.example.test) [x",
            summary: "Text\n- not a list item",
          }),
        ],
        services: [service({ name: "A \\ B [C]" })],
      }),
    );
    expect(text).toContain("# Robin ## Injected\n");
    expect(text).toContain("> Line one # Line two\n");
    expect(text).not.toMatch(/^## Injected/m);
    expect(text).toContain("[Lead\\](https://evil.example.test) \\[x, Fictional Company](");
    expect(text).toContain(": January 3rd, 2022 – present. Text not a list item\n");
    expect(text).toContain("[A \\\\ B \\[C\\]](");
    expect(text).not.toMatch(/[^\\]\]\(https:\/\/evil/);
  });

  it("lists every case study's own page after the independent R&D, never stronger than its status", () => {
    const caseStudy = {
      id: "4d5e6f7a-8b9c-4d0e-9f2a-3b4c5d6e7f80",
      role: "Lead engineer",
      blocks: [{ type: "markdown" as const, props: { text: "A fictional story." } }],
      createdAt: STAMP,
      updatedAt: STAMP,
    };
    const text = llms(
      ORIGIN,
      profile({
        projects: [
          project({ caseStudy: { ...caseStudy, project: "fictional-route-planner" } }),
          project({ slug: "no-story", name: "No story" }),
        ],
        explorations: [
          exploration({ caseStudy: { ...caseStudy, exploration: "fictional-exploration" } }),
        ],
      }),
    );
    expect(text).toContain(
      [
        "## Case studies",
        "",
        "- [Route planner](https://site.example.test/case-studies/projects/fictional-route-planner): Project. Plans fictional delivery routes.",
        "- [Fictional exploration](https://site.example.test/case-studies/explorations/fictional-exploration): Exploration, designed (unimplemented design, planned or architected only). A made-up experiment.",
        "",
      ].join("\n"),
    );
    expect(text.indexOf("## Independent R&D")).toBeLessThan(text.indexOf("## Case studies"));
    expect(text).not.toContain("no-story");
  });

  it("leaves out the case studies section without case studies", () => {
    expect(llms(ORIGIN, profile())).not.toContain("## Case studies");
  });

  it("keeps a contact link's address from closing the link", () => {
    const text = llms(
      ORIGIN,
      profile({
        contact: {
          email: null,
          links: [{ label: "Notes", url: "https://notes.example.test/a b)(c" }],
        },
      }),
    );
    expect(text).toContain("- [Notes](https://notes.example.test/a%20b%29%28c)\n");
  });

  it("leaves out a contact link that is not a web address", () => {
    const text = llms(
      ORIGIN,
      profile({
        contact: { email: null, links: [{ label: "Script", url: "javascript:alert(1)" }] },
      }),
    );
    expect(text).not.toContain("javascript:");
    expect(text).not.toContain("## Contact");
  });
});
