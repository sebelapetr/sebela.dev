import { describe, expect, it } from "vitest";

import type { Education, EducationKind } from "@sebela/api-client";

import { toEducationSections, type EducationRow } from "./education";

const STAMP = "2026-01-01T00:00:00.000Z";

function education(
  slug: string,
  kind: EducationKind,
  overrides: Partial<Education> = {},
): Education {
  return {
    id: "2c3d4e5f-6a7b-4c8d-9e0f-1a2b3c4d5e6f",
    slug,
    kind,
    title: `Fictional ${slug}`,
    institution: "Fictional Institute",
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

/** The rows of the one section the records fall into. */
function rowsOf(records: readonly Education[]): EducationRow[] {
  const sections = toEducationSections(records);
  expect(sections).toHaveLength(1);
  return [...(sections[0]?.rows ?? [])];
}

describe("toEducationSections", () => {
  it("groups the records as Education, Certifications, Courses and Milestones, in this order", () => {
    const sections = toEducationSections([
      education("first-talk", "milestone"),
      education("workshop", "course"),
      education("cloud-exam", "certification"),
      education("degree", "school"),
    ]);

    expect(
      sections.map(({ kind, anchor, heading, rows }) => ({
        kind,
        anchor,
        heading,
        slugs: rows.map((row) => row.slug),
      })),
    ).toEqual([
      { kind: "school", anchor: "education", heading: "Education", slugs: ["degree"] },
      {
        kind: "certification",
        anchor: "certifications",
        heading: "Certifications",
        slugs: ["cloud-exam"],
      },
      { kind: "course", anchor: "courses", heading: "Courses", slugs: ["workshop"] },
      { kind: "milestone", anchor: "milestones", heading: "Milestones", slugs: ["first-talk"] },
    ]);
  });

  it("leaves out a section without records", () => {
    const sections = toEducationSections([
      education("bachelor", "school"),
      education("master", "school"),
    ]);

    expect(sections.map((section) => section.heading)).toEqual(["Education"]);
  });

  it("keeps the API's order within each section", () => {
    const sections = toEducationSections([
      education("zeta-course", "course"),
      education("master", "school"),
      education("alpha-course", "course"),
      education("bachelor", "school"),
    ]);

    expect(sections.map((section) => section.rows.map((row) => row.slug))).toEqual([
      ["master", "bachelor"],
      ["zeta-course", "alpha-course"],
    ]);
  });

  it("is empty without education", () => {
    expect(toEducationSections([])).toEqual([]);
  });

  it("shows the title, the institution and the description", () => {
    const [row] = rowsOf([
      education("degree", "school", {
        title: "Fictional Computer Science",
        institution: "Fictional University",
        description: "Thesis on **made-up** schedulers.",
      }),
    ]);

    expect(row).toMatchObject({
      title: "Fictional Computer Science",
      institution: "Fictional University",
      description: "Thesis on **made-up** schedulers.",
    });
  });

  it("keeps an absent institution and description absent", () => {
    const [row] = rowsOf([
      education("first-talk", "milestone", { institution: null, description: null }),
    ]);

    expect(row).toMatchObject({ institution: null, description: null });
  });

  it("writes the period of a school, a certification and a course in words", () => {
    const sections = toEducationSections([
      education("both", "school", { startedOn: "2010-09-01", endedOn: "2014-06-30" }),
      education("ongoing", "course", { startedOn: "2025-10-01", endedOn: null }),
      education("completed", "certification", { startedOn: null, endedOn: "2023-05-12" }),
      education("one-day", "course", { startedOn: "2022-03-04", endedOn: "2022-03-04" }),
    ]);

    expect(sections.flatMap((section) => section.rows.map((row) => row.period))).toEqual([
      "September 1st, 2010 – June 30th, 2014",
      "May 12th, 2023",
      "October 1st, 2025 – present",
      "March 4th, 2022",
    ]);
  });

  it("dates a milestone by month and year only", () => {
    const rows = rowsOf([
      education("ended", "milestone", { startedOn: null, endedOn: "2018-12-03" }),
      education("started", "milestone", { startedOn: "2025-02-01", endedOn: null }),
      education("both", "milestone", { startedOn: "2019-01-10", endedOn: "2019-04-20" }),
    ]);

    expect(rows.map((row) => row.period)).toEqual(["December 2018", "February 2025", "April 2019"]);
  });

  it("has no period when the API gives no date", () => {
    const [row] = rowsOf([education("undated", "milestone", { startedOn: null, endedOn: null })]);

    expect(row?.period).toBeNull();
    expect(row?.year).toBeNull();
  });

  it("gives the year of completion for the CV's compact rows", () => {
    const sections = toEducationSections([
      education("finished", "course", { startedOn: "2023-11-01", endedOn: "2024-03-01" }),
      education("one-day", "course", { startedOn: null, endedOn: "2022-03-04" }),
      education("ongoing", "course", { startedOn: "2025-10-01", endedOn: null }),
      education("award", "milestone", { startedOn: "2025-02-01", endedOn: null }),
    ]);

    expect(sections.flatMap((section) => section.rows.map((row) => row.year))).toEqual([
      "2024",
      "2022",
      "2025 – present",
      "2025",
    ]);
  });

  it("takes a certification's verification link from its description", () => {
    const rows = rowsOf([
      education("linked", "certification", {
        description: "Verify it at [the issuer](https://verify.example.test/credentials/a1).",
      }),
      education("autolink", "certification", {
        description: "Verification: <https://verify.example.test/b2>",
      }),
      education("bare", "certification", {
        description: "Verification: https://verify.example.test/c3.",
      }),
      education("first", "certification", {
        description:
          "[One](https://verify.example.test/first) and [two](https://verify.example.test/second).",
      }),
      education("unsafe", "certification", {
        description: "[Click](javascript:alert(1)) or [mail](mailto:someone@example.test)",
      }),
      education("plain", "certification", { description: "No link here." }),
      education("none", "certification", { description: null }),
    ]);

    expect(rows.map((row) => row.verificationUrl)).toEqual([
      "https://verify.example.test/credentials/a1",
      "https://verify.example.test/b2",
      "https://verify.example.test/c3",
      "https://verify.example.test/first",
      null,
      null,
      null,
    ]);
  });

  it("takes a Markdown link's target, not its label, and keeps parentheses and spaces", () => {
    const rows = rowsOf([
      education("url-label", "certification", {
        description:
          "[https://verify.example.test/label](https://verify.example.test/credentials/target)",
      }),
      education("parentheses", "certification", {
        description: "[Verify](https://verify.example.test/Badge_(cloud))",
      }),
      education("bare-parentheses", "certification", {
        description: "Verification: https://verify.example.test/Badge_(cloud).",
      }),
      education("angle-space", "certification", {
        description: "[Verify](<https://verify.example.test/a b>)",
      }),
      education("titled", "certification", {
        description: '[Verify](https://verify.example.test/titled "The issuer")',
      }),
    ]);

    expect(rows.map((row) => row.verificationUrl)).toEqual([
      "https://verify.example.test/credentials/target",
      "https://verify.example.test/Badge_(cloud)",
      "https://verify.example.test/Badge_(cloud)",
      "https://verify.example.test/a%20b",
      "https://verify.example.test/titled",
    ]);
  });

  it("reads a long, hostile description quickly", () => {
    const hostile = ["](a", "[a](", "<a", "https://a", "[[", "(("]
      .map((piece) => piece.repeat(Math.floor(5000 / piece.length)))
      .join("");
    const started = performance.now();

    const [row] = rowsOf([education("hostile", "certification", { description: hostile })]);

    expect(performance.now() - started).toBeLessThan(1000);
    // The run of `https://a` pieces is itself a valid address (host `ahttps`, empty port).
    expect(row?.verificationUrl).toMatch(/^https:\/\/ahttps\/\/a/u);
  });

  it("reads a long description of unclosed links with spaces quickly", () => {
    const pieces = ["[a](x ", "[a](<x> ", '[a](x "', "[a](x'"];
    const hostile = [
      ...pieces.map((piece) => piece.repeat(Math.floor(50_000 / piece.length))),
      `[a](x${" ".repeat(25_000)}${"y".repeat(25_000)}`,
    ];
    const started = performance.now();

    const rows = rowsOf(
      hostile.map((description, index) =>
        education(`hostile-${String(index)}`, "certification", { description }),
      ),
    );

    expect(performance.now() - started).toBeLessThan(1000);
    expect(rows.map((row) => row.verificationUrl)).toEqual([null, null, null, null, null]);
  });

  it("gives no verification link outside the certifications", () => {
    const sections = toEducationSections([
      education("degree", "school", { description: "[Diploma](https://example.test/diploma)" }),
      education("workshop", "course", { description: "[Badge](https://example.test/badge)" }),
      education("award", "milestone", { description: "[News](https://example.test/news)" }),
    ]);

    expect(sections.flatMap((section) => section.rows.map((row) => row.verificationUrl))).toEqual([
      null,
      null,
      null,
    ]);
  });

  describe("logos", () => {
    const LOGO_ID = "7d2c4e6f-8a1b-4c3d-9e5f-0a1b2c3d4e5f";
    const DARK_ID = "1e2d3c4b-5a69-4788-8a9b-0c1d2e3f4a5b";
    const logo = {
      url: "/media/logo.png",
      altText: "The fictional Institute logo.",
      width: 96,
      height: 48,
    };
    const dark = { url: "/media/logo-dark.png", altText: "On dark.", width: 96, height: 48 };
    const logos = new Map([
      [LOGO_ID, logo],
      [DARK_ID, dark],
    ]);
    const logosOf = (record: Education, map: ReadonlyMap<string, typeof logo> = logos) => {
      const [row] = toEducationSections([record], map)[0]?.rows ?? [];
      return { logo: row?.logo, logoDark: row?.logoDark };
    };

    it("gives a row its record's logo and dark variant, announced with the logo's alt text", () => {
      expect(
        logosOf(education("degree", "school", { logoId: LOGO_ID, logoDarkId: DARK_ID })),
      ).toEqual({ logo, logoDark: { ...dark, altText: logo.altText } });
    });

    it("gives a logo in every section", () => {
      const kinds: EducationKind[] = ["school", "certification", "course", "milestone"];
      const sections = toEducationSections(
        kinds.map((kind) => education(kind, kind, { logoId: LOGO_ID })),
        logos,
      );
      expect(sections.flatMap((section) => section.rows.map((row) => row.logo))).toEqual([
        logo,
        logo,
        logo,
        logo,
      ]);
    });

    it("has no logo when the record has none, or its logo could not be read", () => {
      expect(logosOf(education("degree", "school"))).toEqual({ logo: null, logoDark: null });
      expect(
        logosOf(education("degree", "school", { logoId: LOGO_ID, logoDarkId: DARK_ID }), new Map()),
      ).toEqual({ logo: null, logoDark: null });
    });

    it("has no dark variant without a logo, nor when the variant could not be read", () => {
      expect(logosOf(education("degree", "school", { logoDarkId: DARK_ID }))).toEqual({
        logo: null,
        logoDark: null,
      });
      expect(
        logosOf(
          education("degree", "school", { logoId: LOGO_ID, logoDarkId: DARK_ID }),
          new Map([[LOGO_ID, logo]]),
        ),
      ).toEqual({ logo, logoDark: null });
    });

    it("has no logos when none were read", () => {
      const [row] =
        toEducationSections([education("degree", "school", { logoId: LOGO_ID })])[0]?.rows ?? [];
      expect(row?.logo).toBeNull();
      expect(row?.logoDark).toBeNull();
    });
  });
});
