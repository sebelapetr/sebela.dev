import { describe, expect, it } from "vitest";

import type { CaseStudy, Experience, Project, Testimonial } from "@sebela/api-client";

import { toTimelineEntries } from "./timeline";

const STAMP = "2026-01-01T00:00:00.000Z";

/** A fictional experience as the public route returns it. */
function experience(overrides: Partial<Experience> = {}): Experience {
  return {
    id: "6a1f3c2e-0b4d-4e7a-9c11-2f8d5b6e7a01",
    slug: "fictional-staff-engineer",
    title: "Staff engineer",
    kind: "main_job",
    startedOn: "2022-04-01",
    endedOn: null,
    summary: "Leads a **fictional** platform team.",
    responsibilities: ["Own the architecture", "Mentor the team"],
    inCv: true,
    organization: {
      id: "3c9e1b7a-5d2f-4a6b-8e0c-1f2a3b4c5d60",
      slug: "fictional-press",
      name: "Fictional Press",
      website: "https://press.example.test/",
      description: null,
      logoId: null,
      logoDarkId: null,
      createdAt: STAMP,
      updatedAt: STAMP,
    },
    technologies: [
      {
        id: "9b8a7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c60",
        slug: "typescript",
        name: "TypeScript",
        tier: "primary",
        group: "core",
        logoKey: "typescript",
        position: 0,
        createdAt: STAMP,
        updatedAt: STAMP,
      },
    ],
    projects: [],
    testimonials: [],
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

function testimonial(overrides: Partial<Testimonial> = {}): Testimonial {
  return {
    id: "1d2c3b4a-5e6f-4a7b-8c9d-0e1f2a3b4c50",
    slug: "fictional-editor",
    experience: "fictional-staff-engineer",
    quote: "A fictional quote.",
    quoteLanguage: "en",
    translation: null,
    selectedForHomepage: false,
    authorName: "Mira Example",
    authorRole: "Editor (fictional)",
    position: 0,
    authorPhotoId: null,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

/** A fictional project of the fictional experience, as the public route returns it. */
function project(overrides: Partial<Project> = {}): Project {
  return {
    id: "2e4f6a8c-0b1d-4e3f-8a5c-7e9b1d3f5a70",
    slug: "fictional-route-planner",
    experience: "fictional-staff-engineer",
    name: "Route planner",
    summary: "Plans **fictional** delivery routes.",
    problem: "Drivers planned routes by hand.",
    workDone: "Built a planner over PostgreSQL.",
    result: "The team plans a day in minutes.",
    startedOn: "2022-05-02",
    endedOn: "2023-01-31",
    links: [],
    selectedForHomepage: false,
    homepagePosition: null,
    position: 0,
    coverId: null,
    coverDarkId: null,
    homepageCard: null,
    technologies: [
      {
        id: "4c5d6e7f-8a9b-4c0d-9e1f-2a3b4c5d6e70",
        slug: "postgresql",
        name: "PostgreSQL",
        tier: "primary",
        group: "core",
        logoKey: null,
        position: 1,
        createdAt: STAMP,
        updatedAt: STAMP,
      },
    ],
    caseStudy: null,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

function caseStudy(overrides: Partial<CaseStudy> = {}): CaseStudy {
  return {
    id: "8f9e0d1c-2b3a-4c5d-8e6f-7a8b9c0d1e20",
    project: "fictional-route-planner",
    role: "Lead engineer",
    blocks: [{ type: "markdown", props: { text: "## Approach\n\nA **fictional** account." } }],
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

describe("toTimelineEntries", () => {
  it("maps an experience to an entry with its period, kind label and anchor", () => {
    expect(toTimelineEntries([experience({ endedOn: "2024-07-10" })])).toEqual([
      {
        slug: "fictional-staff-engineer",
        anchor: "experience-fictional-staff-engineer",
        title: "Staff engineer",
        organization: {
          name: "Fictional Press",
          website: "https://press.example.test/",
          description: null,
          logo: null,
          logoDark: null,
        },
        kind: "main_job",
        kindLabel: "Full-time job",
        period: "April 1st, 2022 – July 10th, 2024",
        current: false,
        summary: "Leads a **fictional** platform team.",
        responsibilities: ["Own the architecture", "Mentor the team"],
        technologies: [{ slug: "typescript", name: "TypeScript" }],
        projects: [],
        testimonials: [],
      },
    ]);
  });

  describe("the organization's description", () => {
    const withDescription = (description: string | null, kind: Experience["kind"] = "main_job") =>
      experience({ kind, organization: { ...experience().organization, description } });

    it("gives the entry its organization's description as plain text", () => {
      const [entry] = toTimelineEntries([
        withDescription(
          "A **fictional** publisher of [field guides](https://guides.example.test/).",
        ),
      ]);
      expect(entry?.organization.description).toBe("A fictional publisher of field guides.");
    });

    it("keeps only the first paragraph", () => {
      const [entry] = toTimelineEntries([
        withDescription("A fictional publisher.\n\nFounded in a fictional year."),
      ]);
      expect(entry?.organization.description).toBe("A fictional publisher.");
    });

    it("has no description when the organization has none or it has no words", () => {
      for (const description of [null, "", "  \n\n  "]) {
        const [entry] = toTimelineEntries([withDescription(description)]);
        expect(entry?.organization.description).toBeNull();
      }
    });

    it("treats every kind of experience the same", () => {
      const entries = toTimelineEntries(
        (["main_job", "side_project", "own_business"] as const).map((kind) =>
          withDescription("A fictional publisher.", kind),
        ),
      );
      expect(entries.map((entry) => entry.organization.description)).toEqual([
        "A fictional publisher.",
        "A fictional publisher.",
        "A fictional publisher.",
      ]);
    });
  });

  describe("organization logos", () => {
    const LOGO_ID = "7d2c4e6f-8a1b-4c3d-9e5f-0a1b2c3d4e5f";
    const logo = {
      url: "https://media.example.test/press.png",
      altText: "The fictional Press logo.",
      width: 96,
      height: 48,
    };
    const withLogo = (logoId: string | null) =>
      experience({ organization: { ...experience().organization, logoId } });

    it("gives the entry its organization's logo", () => {
      const [entry] = toTimelineEntries([withLogo(LOGO_ID)], new Map([[LOGO_ID, logo]]));
      expect(entry?.organization.logo).toEqual(logo);
    });

    it("has no logo when the organization has none", () => {
      const [entry] = toTimelineEntries([withLogo(null)], new Map([[LOGO_ID, logo]]));
      expect(entry?.organization.logo).toBeNull();
    });

    it("has no logo when the organization's logo could not be read or shown", () => {
      const [entry] = toTimelineEntries([withLogo(LOGO_ID)], new Map());
      expect(entry?.organization.logo).toBeNull();
    });

    describe("the dark-theme variant", () => {
      const DARK_ID = "2b4d6f8a-1c3e-4a5b-9d7f-0e1a2b3c4d5e";
      const darkLogo = {
        url: "https://media.example.test/press-dark.png",
        altText: "The fictional Press logo on dark.",
        width: 96,
        height: 48,
      };
      const withLogos = (logoId: string | null, logoDarkId: string | null) =>
        experience({ organization: { ...experience().organization, logoId, logoDarkId } });
      const both = new Map([
        [LOGO_ID, logo],
        [DARK_ID, darkLogo],
      ]);

      it("gives the entry both variants when the organization has both", () => {
        const [entry] = toTimelineEntries([withLogos(LOGO_ID, DARK_ID)], both);
        expect(entry?.organization.logo).toEqual(logo);
        expect(entry?.organization.logoDark).toMatchObject({
          url: darkLogo.url,
          width: darkLogo.width,
          height: darkLogo.height,
        });
      });

      it("announces the variant with the logo's own alt text, whatever the variant's media says", () => {
        for (const altText of ["The fictional Press logo on dark.", ""]) {
          const [entry] = toTimelineEntries(
            [withLogos(LOGO_ID, DARK_ID)],
            new Map([
              [LOGO_ID, logo],
              [DARK_ID, { ...darkLogo, altText }],
            ]),
          );
          expect(entry?.organization.logoDark).toEqual({ ...darkLogo, altText: logo.altText });
        }
      });

      it("has no dark variant when the organization has only the one logo", () => {
        const [entry] = toTimelineEntries([withLogos(LOGO_ID, null)], both);
        expect(entry?.organization.logo).toEqual(logo);
        expect(entry?.organization.logoDark).toBeNull();
      });

      it("has no dark variant when it could not be read or shown, so the logo shows in both themes", () => {
        const [entry] = toTimelineEntries(
          [withLogos(LOGO_ID, DARK_ID)],
          new Map([[LOGO_ID, logo]]),
        );
        expect(entry?.organization.logo).toEqual(logo);
        expect(entry?.organization.logoDark).toBeNull();
      });

      it("shows no variant without a logo to vary", () => {
        for (const logos of [both, new Map([[DARK_ID, darkLogo]])]) {
          const [withoutLogo] = toTimelineEntries([withLogos(null, DARK_ID)], logos);
          expect(withoutLogo?.organization).toMatchObject({ logo: null, logoDark: null });
        }
        const [unreadable] = toTimelineEntries(
          [withLogos(LOGO_ID, DARK_ID)],
          new Map([[DARK_ID, darkLogo]]),
        );
        expect(unreadable?.organization).toMatchObject({ logo: null, logoDark: null });
      });
    });
  });

  it("is empty without experiences", () => {
    expect(toTimelineEntries([])).toEqual([]);
  });

  describe("the expand policy", () => {
    it("marks only ongoing experiences as current", () => {
      const entries = toTimelineEntries([
        experience({ slug: "ongoing", endedOn: null }),
        experience({ slug: "ended", endedOn: "2021-12-31" }),
      ]);

      expect(entries.map((entry) => [entry.slug, entry.current])).toEqual([
        ["ongoing", true],
        ["ended", false],
      ]);
    });

    it("keeps concurrent current experiences as separate entries with their own kinds", () => {
      const entries = toTimelineEntries([
        experience({ slug: "job", kind: "main_job", startedOn: "2022-04-01" }),
        experience({ slug: "studio", kind: "own_business", startedOn: "2020-06-01" }),
        experience({ slug: "library", kind: "side_project", startedOn: "2021-02-12" }),
      ]);

      expect(entries.map((entry) => [entry.slug, entry.kindLabel, entry.current])).toEqual([
        ["job", "Full-time job", true],
        ["studio", "Own business", true],
        ["library", "Side project", true],
      ]);
    });
  });

  it("keeps the API's order and never nests side work under an employer of the same organization", () => {
    const entries = toTimelineEntries([
      experience({ slug: "employer", kind: "main_job", endedOn: "2023-01-31" }),
      experience({ slug: "client-work", kind: "side_project", endedOn: "2022-12-31" }),
      experience({ slug: "earlier", kind: "main_job", endedOn: "2019-01-31" }),
    ]);

    expect(entries.map((entry) => entry.slug)).toEqual(["employer", "client-work", "earlier"]);
  });

  it("gives every experience a distinct, stable anchor from its slug", () => {
    const entries = toTimelineEntries([
      experience({ slug: "first" }),
      experience({ slug: "second" }),
    ]);

    expect(entries.map((entry) => entry.anchor)).toEqual(["experience-first", "experience-second"]);
  });

  it("shows testimonials only beside their own experience, in their order", () => {
    const entries = toTimelineEntries([
      experience({
        slug: "with-quotes",
        testimonials: [
          testimonial({ slug: "second", experience: "with-quotes", position: 1 }),
          testimonial({ slug: "stray", experience: "another-experience", position: 0 }),
          testimonial({ slug: "first", experience: "with-quotes", position: 0 }),
        ],
      }),
      experience({ slug: "without-quotes" }),
    ]);

    expect(entries[0]?.testimonials.map((quote) => quote.slug)).toEqual(["first", "second"]);
    expect(entries[1]?.testimonials).toEqual([]);
  });

  describe("testimonial author photos", () => {
    const PHOTO_ID = "5c4b3a29-1807-4f6e-9d5c-4b3a29180716";
    const photo = {
      url: "https://media.example.test/mira.png",
      altText: "An illustrated portrait of Mira Example.",
      width: 160,
      height: 160,
    };
    const withQuote = (authorPhotoId: string | null) =>
      experience({ testimonials: [testimonial({ authorPhotoId })] });

    it("maps a testimonial to its quote, author and author photo", () => {
      const [entry] = toTimelineEntries(
        [withQuote(PHOTO_ID)],
        new Map(),
        new Map([[PHOTO_ID, photo]]),
      );
      expect(entry?.testimonials).toEqual([
        {
          slug: "fictional-editor",
          quote: { text: "A fictional quote.", lang: "en", original: null },
          authorName: "Mira Example",
          authorRole: "Editor (fictional)",
          authorPhoto: photo,
        },
      ]);
    });

    it("shows an approved translation with the original one step away", () => {
      const [entry] = toTimelineEntries([
        experience({
          testimonials: [
            testimonial({
              quote: "Fiktivní citát.",
              quoteLanguage: "cs",
              translation: "A fictional quote.",
            }),
          ],
        }),
      ]);
      expect(entry?.testimonials[0]?.quote).toEqual({
        text: "A fictional quote.",
        lang: "en",
        original: { text: "Fiktivní citát.", lang: "cs", languageName: "Czech" },
      });
    });

    it("shows a quote without a translation in its own language", () => {
      const [entry] = toTimelineEntries([
        experience({
          testimonials: [testimonial({ quote: "Fiktivní citát.", quoteLanguage: "cs" })],
        }),
      ]);
      expect(entry?.testimonials[0]?.quote).toEqual({
        text: "Fiktivní citát.",
        lang: "cs",
        original: null,
      });
    });

    it("has no author photo when the testimonial has none", () => {
      const [entry] = toTimelineEntries([withQuote(null)], new Map(), new Map([[PHOTO_ID, photo]]));
      expect(entry?.testimonials[0]?.authorPhoto).toBeNull();
    });

    it("has no author photo when it could not be read or shown", () => {
      const [entry] = toTimelineEntries([withQuote(PHOTO_ID)], new Map(), new Map());
      expect(entry?.testimonials[0]?.authorPhoto).toBeNull();
    });

    it("never takes an organization's logo as an author photo", () => {
      const [entry] = toTimelineEntries([withQuote(PHOTO_ID)], new Map([[PHOTO_ID, photo]]));
      expect(entry?.testimonials[0]?.authorPhoto).toBeNull();
    });
  });

  describe("projects", () => {
    it("maps a project without a case study with its anchor, period, evidence and technologies", () => {
      const [entry] = toTimelineEntries([experience({ projects: [project()] })]);

      expect(entry?.projects).toEqual([
        {
          slug: "fictional-route-planner",
          anchor: "project-fictional-route-planner",
          name: "Route planner",
          period: "May 2022 – Jan 2023",
          summary: "Plans **fictional** delivery routes.",
          problem: "Drivers planned routes by hand.",
          workDone: "Built a planner over PostgreSQL.",
          result: "The team plans a day in minutes.",
          technologies: [{ slug: "postgresql", name: "PostgreSQL" }],
          caseStudy: null,
        },
      ]);
    });

    it("reads an ongoing project's period by month as present, never with its stored day", () => {
      const [entry] = toTimelineEntries([experience({ projects: [project({ endedOn: null })] })]);
      expect(entry?.projects[0]?.period).toBe("May 2022 – present");
    });

    it("reads a project within one year by its months", () => {
      const [entry] = toTimelineEntries([
        experience({ projects: [project({ startedOn: "2024-01-01", endedOn: "2024-06-30" })] }),
      ]);
      expect(entry?.projects[0]?.period).toBe("Jan – Jun 2024");
    });

    it("leaves a project with a case study at its name, period, summary and the case study's page", () => {
      const [entry] = toTimelineEntries([
        experience({
          projects: [project({ startedOn: "2024-01-01", endedOn: null, caseStudy: caseStudy() })],
        }),
      ]);

      // The case study holds the problem, solution and result; the experience lists the
      // technologies.
      expect(entry?.projects).toEqual([
        {
          slug: "fictional-route-planner",
          anchor: "project-fictional-route-planner",
          name: "Route planner",
          period: "Jan 2024 – present",
          summary: "Plans **fictional** delivery routes.",
          caseStudy: { href: "/case-studies/projects/fictional-route-planner" },
        },
      ]);
    });

    it("has no case study when the project has none, rather than an empty one", () => {
      const [entry] = toTimelineEntries([experience({ projects: [project({ caseStudy: null })] })]);
      expect(entry?.projects[0]?.caseStudy).toBeNull();
    });

    it("orders the projects by their position, then slug, whatever the selection", () => {
      const [entry] = toTimelineEntries([
        experience({
          projects: [
            project({ slug: "c-late", position: 2 }),
            project({ slug: "b-second", position: 0, selectedForHomepage: true }),
            project({ slug: "a-first", position: 0 }),
          ],
        }),
      ]);

      expect(entry?.projects.map((item) => item.slug)).toEqual(["a-first", "b-second", "c-late"]);
    });

    it("keeps each project only inside the experience it belongs to", () => {
      const [entry] = toTimelineEntries([
        experience({ projects: [project(), project({ slug: "elsewhere", experience: "other" })] }),
      ]);

      expect(entry?.projects.map((item) => item.slug)).toEqual(["fictional-route-planner"]);
    });

    it("has no projects without any", () => {
      const [entry] = toTimelineEntries([experience({ projects: [] })]);
      expect(entry?.projects).toEqual([]);
    });
  });
});
