import { describe, expect, it } from "vitest";

import type { CvExploration, Education, Experience, Technology, Topic } from "@sebela/api-client";

import type { CvContent } from "../../profile";

import { toCvDocument } from "./cv-document";

const STAMP = "2026-01-01T00:00:00.000Z";

function experience(slug: string, overrides: Partial<Experience> = {}): Experience {
  return {
    id: "6a1f3c2e-0b4d-4e7a-9c11-2f8d5b6e7a01",
    slug,
    title: "Engineer",
    kind: "main_job",
    startedOn: "2020-01-01",
    endedOn: null,
    summary: "Fictional **work**.",
    responsibilities: ["Kept a fictional service running."],
    inCv: true,
    organization: {
      id: "3c9e1b7a-5d2f-4a6b-8e0c-1f2a3b4c5d60",
      slug: "fictional-org",
      name: "Fictional Org",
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

function technology(slug: string, name: string): Technology {
  return {
    id: "4a5b6c7d-8e9f-4a0b-9c1d-2e3f4a5b6c7d",
    slug,
    name,
    tier: "primary",
    group: "core",
    logoKey: null,
    position: 0,
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

function topic(slug: string, name: string, group: Topic["group"]): Topic {
  return {
    id: "7d8e9f0a-1b2c-4d3e-8f4a-5b6c7d8e9f0a",
    slug,
    name,
    position: 0,
    group,
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

function exploration(slug: string, overrides: Partial<CvExploration> = {}): CvExploration {
  return {
    id: "8b1c2d3e-4f5a-4b6c-8d7e-9f0a1b2c3d4e",
    slug,
    name: `Exploration ${slug}`,
    summary: "A fictional idea.",
    status: "built",
    concepts: ["a concept"],
    startedOn: "2025-02-01",
    endedOn: null,
    technologies: [],
    ...overrides,
  };
}

function education(slug: string, overrides: Partial<Education> = {}): Education {
  return {
    id: "2c3d4e5f-6a7b-4c8d-9e0f-1a2b3c4d5e6f",
    slug,
    kind: "school",
    title: `Fictional ${slug}`,
    institution: "Fictional University",
    startedOn: "2010-09-01",
    endedOn: "2014-06-30",
    description: null,
    position: 0,
    logoId: null,
    logoDarkId: null,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

function content(overrides: Partial<CvContent> = {}): CvContent {
  return {
    name: "Robin Example",
    alternateNames: [],
    headline: "Fictional engineer for tests",
    location: "Fictional City",
    shortBio: "Robin is **made up** for the tests.",
    contact: {
      email: { address: "robin@example.test", href: "mailto:robin@example.test" },
      links: [{ label: "Code", url: "https://code.example.test/robin" }],
    },
    experiences: [],
    technologies: { primary: { core: [], aiEngineeringFocus: [] }, secondary: [] },
    education: [],
    explorations: [],
    engineeringFocus: [],
    aiEngineeringFocus: [],
    cvPdf: { updatedOn: "2026-03-14" },
    photo: null,
    logos: new Map(),
    ...overrides,
  };
}

describe("toCvDocument", () => {
  it("keeps the header, the contacts, the summary and the PDF as they were read", () => {
    const document = toCvDocument(content());

    expect(document.header).toEqual({
      name: "Robin Example",
      headline: "Fictional engineer for tests",
      location: "Fictional City",
      email: { address: "robin@example.test", href: "mailto:robin@example.test" },
      links: [{ label: "Code", url: "https://code.example.test/robin" }],
      photo: null,
    });
    expect(document.summary).toBe("Robin is **made up** for the tests.");
    expect(document.pdf).toEqual({ updatedOn: "2026-03-14" });
  });

  it("shows the person's photo in the header, with its alt text, when the profile module read one", () => {
    const photo = {
      url: "/media/portrait.jpg",
      altText: "Robin Example, smiling, in front of a fictional wall.",
      width: 800,
      height: 1000,
    };

    expect(toCvDocument(content({ photo })).header.photo).toEqual(photo);
  });

  it("has no photo in the header when the person has none or it cannot be shown", () => {
    expect(toCvDocument(content({ photo: null })).header.photo).toBeNull();
  });

  it("lists exactly the experiences the API selected, in the API's order", () => {
    const document = toCvDocument(
      content({
        experiences: [
          experience("current", {
            title: "Staff engineer",
            kind: "side_project",
            technologies: [technology("typescript", "TypeScript"), technology("react", "React")],
          }),
          experience("older", { startedOn: "2016-03-01", endedOn: "2019-12-31" }),
        ],
      }),
    );

    expect(document.experiences).toEqual([
      {
        slug: "current",
        title: "Staff engineer",
        organization: "Fictional Org",
        kindLabel: "Side project",
        period: "January 1st, 2020 – present",
        summary: "Fictional **work**.",
        responsibilities: ["Kept a fictional service running."],
        technologies: ["TypeScript", "React"],
        logo: null,
        logoDark: null,
      },
      {
        slug: "older",
        title: "Engineer",
        organization: "Fictional Org",
        kindLabel: "Full-time job",
        period: "March 1st, 2016 – December 31st, 2019",
        summary: "Fictional **work**.",
        responsibilities: ["Kept a fictional service running."],
        technologies: [],
        logo: null,
        logoDark: null,
      },
    ]);
  });

  it("keeps the independent R&D apart from the experiences, one line each with its status", () => {
    const document = toCvDocument(
      content({
        experiences: [experience("job")],
        explorations: [
          exploration("agent", { status: "built", endedOn: "2025-06-30" }),
          exploration("graph", { status: "tested" }),
          exploration("planner", { status: "designed", startedOn: "2026-01-05" }),
        ],
      }),
    );

    expect(document.experiences.map(({ slug }) => slug)).toEqual(["job"]);
    expect(document.explorations).toEqual([
      {
        slug: "agent",
        name: "Exploration agent",
        status: "built",
        statusLabel: "Built",
        statusMeaning: "Implemented and working",
        period: "February 1st, 2025 – June 30th, 2025",
        summary: "A fictional idea.",
      },
      {
        slug: "graph",
        name: "Exploration graph",
        status: "tested",
        statusLabel: "Tested",
        statusMeaning: "Tried hands-on",
        period: "February 1st, 2025 – present",
        summary: "A fictional idea.",
      },
      {
        slug: "planner",
        name: "Exploration planner",
        status: "designed",
        statusLabel: "Designed",
        statusMeaning: "Unimplemented design, planned or architected only",
        period: "January 5th, 2026 – present",
        summary: "A fictional idea.",
      },
    ]);
  });

  it("groups the skills as Software engineering and AI engineering, each in catalog order", () => {
    const document = toCvDocument(
      content({
        technologies: {
          primary: {
            core: [technology("typescript", "TypeScript"), technology("postgres", "PostgreSQL")],
            aiEngineeringFocus: [technology("evals", "Evals")],
          },
          secondary: [technology("docker", "Docker")],
        },
        engineeringFocus: [
          topic("web-platforms", "Web platforms", "engineering_focus"),
          topic("api-design", "API design", "engineering_focus"),
        ],
        aiEngineeringFocus: [topic("agents", "Agents", "ai_engineering_focus")],
      }),
    );

    expect(document.skills).toEqual([
      {
        key: "software",
        label: "Software engineering",
        focus: ["Web platforms", "API design"],
        stack: ["TypeScript", "PostgreSQL"],
        other: ["Docker"],
      },
      { key: "ai", label: "AI engineering", focus: ["Agents"], stack: ["Evals"], other: [] },
    ]);
  });

  it("leaves out a discipline with neither focus nor technologies", () => {
    const document = toCvDocument(
      content({
        technologies: {
          primary: { core: [], aiEngineeringFocus: [] },
          secondary: [],
        },
        aiEngineeringFocus: [topic("agents", "Agents", "ai_engineering_focus")],
      }),
    );

    expect(document.skills).toEqual([
      { key: "ai", label: "AI engineering", focus: ["Agents"], stack: [], other: [] },
    ]);
  });

  it("keeps Software engineering for its other technologies alone", () => {
    const document = toCvDocument(
      content({
        technologies: {
          primary: { core: [], aiEngineeringFocus: [] },
          secondary: [technology("docker", "Docker")],
        },
      }),
    );

    expect(document.skills.map(({ key }) => key)).toEqual(["software"]);
  });

  it("groups the education in sections, a course never under the certifications", () => {
    const document = toCvDocument(
      content({
        education: [
          education("workshop", { kind: "course", startedOn: null, endedOn: "2021-05-20" }),
          education("degree"),
        ],
      }),
    );

    expect(
      document.education.map(({ heading, rows }) => ({
        heading,
        rows: rows.map(({ slug, period, year }) => ({ slug, period, year })),
      })),
    ).toEqual([
      {
        heading: "Education",
        rows: [{ slug: "degree", period: "September 1st, 2010 – June 30th, 2014", year: "2014" }],
      },
      {
        heading: "Courses",
        rows: [{ slug: "workshop", period: "May 20th, 2021", year: "2021" }],
      },
    ]);
  });

  it("is a usable CV without a PDF", () => {
    const document = toCvDocument(content({ cvPdf: null }));

    expect(document.pdf).toBeNull();
    expect(document.header.name).toBe("Robin Example");
  });
  describe("logos", () => {
    const LOGO_ID = "7d2c4e6f-8a1b-4c3d-9e5f-0a1b2c3d4e5f";
    const DARK_ID = "1e2d3c4b-5a69-4788-8a9b-0c1d2e3f4a5b";
    const logo = { url: "/media/logo.png", altText: "A fictional logo.", width: 96, height: 48 };
    const dark = { url: "/media/dark.png", altText: "On dark.", width: 96, height: 48 };
    const logos = new Map([
      [LOGO_ID, logo],
      [DARK_ID, dark],
    ]);
    const withOrganizationLogos = (
      slug: string,
      logoId: string | null,
      logoDarkId: string | null,
    ) => {
      const base = experience(slug);
      return experience(slug, { organization: { ...base.organization, logoId, logoDarkId } });
    };

    it("gives each experience its organization's logo and dark-theme variant", () => {
      const document = toCvDocument(
        content({
          experiences: [
            withOrganizationLogos("current", LOGO_ID, DARK_ID),
            withOrganizationLogos("plain", null, DARK_ID),
            withOrganizationLogos("unread", "0f0e0d0c-0b0a-4908-8706-050403020100", null),
            withOrganizationLogos("light", LOGO_ID, null),
            withOrganizationLogos("lost", LOGO_ID, "0f0e0d0c-0b0a-4908-8706-050403020100"),
          ],
          logos,
        }),
      );

      expect(
        document.experiences.map(({ slug, logo, logoDark }) => ({ slug, logo, logoDark })),
      ).toEqual([
        // The variant is announced with the logo's alt text, as on /experience.
        { slug: "current", logo, logoDark: { ...dark, altText: logo.altText } },
        // A variant without a logo is not shown.
        { slug: "plain", logo: null, logoDark: null },
        { slug: "unread", logo: null, logoDark: null },
        { slug: "light", logo, logoDark: null },
        // A variant that cannot be shown gives way to the logo.
        { slug: "lost", logo, logoDark: null },
      ]);
    });

    it("gives each education row its logo and dark-theme variant", () => {
      const document = toCvDocument(
        content({
          education: [
            education("degree", { logoId: LOGO_ID, logoDarkId: DARK_ID }),
            education("master", { logoId: DARK_ID, logoDarkId: LOGO_ID }),
            education("plain"),
          ],
          logos,
        }),
      );

      expect(
        document.education.flatMap(({ rows }) =>
          rows.map(({ slug, logo, logoDark }) => ({ slug, logo, logoDark })),
        ),
      ).toEqual([
        { slug: "degree", logo, logoDark: { ...dark, altText: logo.altText } },
        { slug: "master", logo: dark, logoDark: { ...logo, altText: dark.altText } },
        { slug: "plain", logo: null, logoDark: null },
      ]);
    });

    it("shows no logo when none were read, as with the logos switched off", () => {
      const document = toCvDocument(
        content({
          experiences: [withOrganizationLogos("current", LOGO_ID, DARK_ID)],
          education: [education("degree", { logoId: LOGO_ID })],
        }),
      );

      expect(document.experiences[0]?.logo).toBeNull();
      expect(document.experiences[0]?.logoDark).toBeNull();
      expect(document.education[0]?.rows[0]?.logoDark).toBeNull();
      expect(document.education[0]?.rows[0]?.logo).toBeNull();
    });
  });
});
