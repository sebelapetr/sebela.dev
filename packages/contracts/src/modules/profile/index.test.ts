import { describe, expect, it } from "vitest";

import { PersonCreateSchema, PersonSchema, PersonUpdateSchema } from "./index.js";

const minimal = {
  name: "Alex Example",
  headline: "Fictional platform engineer",
  shortBio: "A fictional person used in tests.",
};

const assistantEvidence = {
  label: "Evaluated assistant",
  status: "Passing",
  items: [
    { value: "42/42", label: "test cases passed" },
    { value: "0", label: "leaked secrets" },
    { value: "1.2 s", label: "median first token" },
  ],
  link: { label: "Read the case study", href: "/projects/example#evaluation" },
};

describe("PersonCreateSchema", () => {
  it("accepts the required fields and fills the optional ones", () => {
    expect(PersonCreateSchema.parse(minimal)).toEqual({
      ...minimal,
      longBio: null,
      location: null,
      email: null,
      links: [],
      availability: null,
      careerStartedOn: null,
      servicesIntro: null,
      collaborationSteps: [],
      servicesNote: null,
      experienceSummary: null,
      assistantEvidence: null,
      focusAreas: [],
      alternateNames: [],
      searchTitle: null,
      searchDescription: null,
      photoId: null,
      cvPdfId: null,
      cvShowLogos: false,
    });
  });

  it("accepts every field", () => {
    const full = {
      ...minimal,
      longBio: "# About\n\nLonger **markdown** text.",
      location: "Nowhere City",
      email: "alex@example.com",
      links: [{ label: "Website", url: "https://example.com/alex" }],
      availability: "Open to one new client from next quarter.",
      careerStartedOn: "2015-09-01",
      servicesIntro: "I help **fictional** teams connect their systems.",
      collaborationSteps: [
        { title: "Understand the problem", description: "A short call about the process." },
        { title: "Build in small steps", description: "Deliver *incrementally*." },
      ],
      servicesNote: "Software is long-standing practice; the AI offering is newer.",
      experienceSummary:
        "Fictional systems for fictional logistics teams, lately with evaluated AI.",
      assistantEvidence,
      focusAreas: [
        { title: "Harbour systems", sentence: "Fictional software that keeps ships on schedule." },
        { title: "Evaluated AI", sentence: "Assistants measured before they ship." },
      ],
      alternateNames: ["Alex Exampel", "A. Example"],
      searchTitle: "Alex Example – Fictional Platform Engineer",
      searchDescription:
        "Fictional platform engineer building reliable systems and evaluated AI tools for fictional teams.",
      photoId: "0b8f5c2e-1d4a-4f6b-9c3e-2a7d8e9f0a1b",
      cvPdfId: "1c9f6d3f-2e5b-4a7c-8d4f-3b8e9f0a1b2c",
      cvShowLogos: true,
    };
    expect(PersonCreateSchema.parse(full)).toEqual(full);
  });

  it("trims text fields", () => {
    expect(PersonCreateSchema.parse({ ...minimal, name: "  Alex Example  " }).name).toBe(
      "Alex Example",
    );
  });

  it.each([
    ["a missing name", { headline: minimal.headline, shortBio: minimal.shortBio }],
    ["an empty name", { ...minimal, name: "   " }],
    ["an unexpected field", { ...minimal, id: "00000000-0000-4000-8000-000000000000" }],
    ["a malformed email", { ...minimal, email: "not-an-email" }],
    ["a link that is not http(s)", { ...minimal, links: [{ label: "x", url: "ftp://x.test" }] }],
    [
      "a link with an unexpected field",
      { ...minimal, links: [{ label: "x", url: "https://x.test", rel: "me" }] },
    ],
    ["a date that is not a calendar date", { ...minimal, careerStartedOn: "2015-02-30" }],
    ["a date with a time", { ...minimal, careerStartedOn: "2015-09-01T00:00:00Z" }],
    ["a photo that is a file name", { ...minimal, photoId: "alex.png" }],
    ["a CV PDF that is a path", { ...minimal, cvPdfId: "../cv.pdf" }],
    ["a CV logo switch that is not a boolean", { ...minimal, cvShowLogos: "yes" }],
    ["a CV logo switch of null", { ...minimal, cvShowLogos: null }],
    ["an embedded photo", { ...minimal, photo: { url: "https://media.example.test/a.png" } }],
    ["a name that is too long", { ...minimal, name: "x".repeat(201) }],
    ["a services intro that is too long", { ...minimal, servicesIntro: "x".repeat(2001) }],
    ["a services note that is too long", { ...minimal, servicesNote: "x".repeat(2001) }],
    ["an empty services note", { ...minimal, servicesNote: "  " }],
    [
      "a collaboration step without a title",
      { ...minimal, collaborationSteps: [{ title: " ", description: "Something." }] },
    ],
    [
      "a collaboration step without a description",
      { ...minimal, collaborationSteps: [{ title: "Step" }] },
    ],
    [
      "a collaboration step with an unexpected field",
      { ...minimal, collaborationSteps: [{ title: "Step", description: "x", order: 1 }] },
    ],
    [
      "a collaboration step title that is too long",
      { ...minimal, collaborationSteps: [{ title: "x".repeat(101), description: "x" }] },
    ],
    [
      "too many collaboration steps",
      {
        ...minimal,
        collaborationSteps: Array.from({ length: 9 }, () => ({ title: "x", description: "x" })),
      },
    ],
    ["an experience summary that is too long", { ...minimal, experienceSummary: "x".repeat(301) }],
    ["an empty experience summary", { ...minimal, experienceSummary: "  " }],
    ["focus areas that are not a list", { ...minimal, focusAreas: null }],
    ["alternate names that are not a list", { ...minimal, alternateNames: null }],
    ["an empty alternate name", { ...minimal, alternateNames: ["  "] }],
    ["an alternate name over 200 characters", { ...minimal, alternateNames: ["x".repeat(201)] }],
    [
      "more than five alternate names",
      { ...minimal, alternateNames: ["A", "B", "C", "D", "E", "F"] },
    ],
    [
      "the same alternate name twice, ignoring case",
      { ...minimal, alternateNames: ["Alex Exampel", "alex EXAMPEL"] },
    ],
    ["an alternate name equal to the name", { ...minimal, alternateNames: [" alex example "] }],
    ["an alternate name with a line break", { ...minimal, alternateNames: ["Alex\nExampel"] }],
    ["a search title with a line break", { ...minimal, searchTitle: "Alex Example\nEngineer" }],
    [
      "a search description with a line break",
      { ...minimal, searchDescription: "Builds fictional software.\r\nAnd more." },
    ],
    ["an empty search title", { ...minimal, searchTitle: "  " }],
    ["a search title over 60 characters", { ...minimal, searchTitle: "x".repeat(61) }],
    ["an empty search description", { ...minimal, searchDescription: "  " }],
    [
      "a search description over 160 characters",
      { ...minimal, searchDescription: "x".repeat(161) },
    ],
    [
      "a focus area without a title",
      { ...minimal, focusAreas: [{ title: "  ", sentence: "Something." }] },
    ],
    ["a focus area without a sentence", { ...minimal, focusAreas: [{ title: "Area" }] }],
    [
      "a focus area with an unexpected field",
      { ...minimal, focusAreas: [{ title: "Area", sentence: "x", icon: "gear" }] },
    ],
    [
      "a focus area title over 60 characters",
      { ...minimal, focusAreas: [{ title: "x".repeat(61), sentence: "x" }] },
    ],
    [
      "a focus area sentence over 240 characters",
      { ...minimal, focusAreas: [{ title: "Area", sentence: "x".repeat(241) }] },
    ],
    [
      "more than six focus areas",
      {
        ...minimal,
        focusAreas: Array.from({ length: 7 }, () => ({ title: "x", sentence: "x" })),
      },
    ],
    [
      "assistant evidence with one item",
      {
        ...minimal,
        assistantEvidence: { ...assistantEvidence, items: [assistantEvidence.items[0]] },
      },
    ],
    [
      "assistant evidence with four items",
      {
        ...minimal,
        assistantEvidence: {
          ...assistantEvidence,
          items: [...assistantEvidence.items, { value: "3", label: "runs" }],
        },
      },
    ],
    [
      "assistant evidence with a label that is too long",
      { ...minimal, assistantEvidence: { ...assistantEvidence, label: "x".repeat(61) } },
    ],
    [
      "assistant evidence with a status that is too long",
      { ...minimal, assistantEvidence: { ...assistantEvidence, status: "x".repeat(31) } },
    ],
    [
      "assistant evidence with an item value that is too long",
      {
        ...minimal,
        assistantEvidence: {
          ...assistantEvidence,
          items: [{ value: "x".repeat(9), label: "a" }, assistantEvidence.items[1]],
        },
      },
    ],
    [
      "assistant evidence with an item label that is too long",
      {
        ...minimal,
        assistantEvidence: {
          ...assistantEvidence,
          items: [{ value: "1", label: "x".repeat(41) }, assistantEvidence.items[1]],
        },
      },
    ],
    [
      "assistant evidence with a link label that is too long",
      {
        ...minimal,
        assistantEvidence: { ...assistantEvidence, link: { label: "x".repeat(61), href: "/a" } },
      },
    ],
    [
      "assistant evidence without a link",
      { ...minimal, assistantEvidence: { ...assistantEvidence, link: undefined } },
    ],
    [
      "assistant evidence with an unexpected field",
      { ...minimal, assistantEvidence: { ...assistantEvidence, run: "latest" } },
    ],
    [
      "too many links",
      {
        ...minimal,
        links: Array.from({ length: 21 }, () => ({ label: "x", url: "https://x.test" })),
      },
    ],
  ])("rejects %s", (_, input) => {
    expect(PersonCreateSchema.safeParse(input).success).toBe(false);
  });

  it.each([
    "https://example.com/case",
    "//example.com/case",
    "/\\example.com",
    "case-study",
    "/a b",
  ])("rejects assistant evidence linking to %s, outside the site", (href) => {
    const input = {
      ...minimal,
      assistantEvidence: { ...assistantEvidence, link: { label: "Case", href } },
    };
    expect(PersonCreateSchema.safeParse(input).success).toBe(false);
  });
});

describe("PersonUpdateSchema", () => {
  it("accepts a partial change without filling other fields", () => {
    expect(PersonUpdateSchema.parse({ headline: "New headline" })).toEqual({
      headline: "New headline",
    });
  });

  it("allows clearing an optional field", () => {
    expect(PersonUpdateSchema.parse({ email: null })).toEqual({ email: null });
  });

  it("replaces or clears the services prose", () => {
    const change = {
      servicesIntro: null,
      collaborationSteps: [{ title: "Define the solution", description: "Written scope." }],
      servicesNote: "A newer focus.",
    };
    expect(PersonUpdateSchema.parse(change)).toEqual(change);
    expect(PersonUpdateSchema.parse({ collaborationSteps: [] })).toEqual({
      collaborationSteps: [],
    });
  });

  it("sets and clears the experience summary and the assistant evidence", () => {
    expect(
      PersonUpdateSchema.parse({ experienceSummary: "A short summary.", assistantEvidence }),
    ).toEqual({ experienceSummary: "A short summary.", assistantEvidence });
    expect(PersonUpdateSchema.parse({ experienceSummary: null, assistantEvidence: null })).toEqual({
      experienceSummary: null,
      assistantEvidence: null,
    });
  });

  it("replaces or clears the focus areas, trimmed, in their order", () => {
    expect(
      PersonUpdateSchema.parse({
        focusAreas: [
          { title: "  Second  ", sentence: " Listed first. " },
          { title: "First", sentence: "Listed second." },
        ],
      }),
    ).toEqual({
      focusAreas: [
        { title: "Second", sentence: "Listed first." },
        { title: "First", sentence: "Listed second." },
      ],
    });
    expect(PersonUpdateSchema.parse({ focusAreas: [] })).toEqual({ focusAreas: [] });
  });

  it("accepts six focus areas at their longest", () => {
    const focusAreas = Array.from({ length: 6 }, () => ({
      title: "x".repeat(60),
      sentence: "x".repeat(240),
    }));
    expect(PersonUpdateSchema.parse({ focusAreas })).toEqual({ focusAreas });
  });

  it("replaces or clears the alternate names, trimmed, in their order", () => {
    expect(PersonUpdateSchema.parse({ alternateNames: ["  Alex Exampel ", "A. Example"] })).toEqual(
      { alternateNames: ["Alex Exampel", "A. Example"] },
    );
    expect(PersonUpdateSchema.parse({ alternateNames: [] })).toEqual({ alternateNames: [] });
  });

  it("refuses the same alternate name twice, ignoring case, and line breaks", () => {
    for (const change of [
      { alternateNames: ["Alex Exampel", "ALEX EXAMPEL"] },
      { alternateNames: ["Alex\rExampel"] },
      { searchTitle: "Alex\nExample" },
      { searchDescription: "Line one.\nLine two." },
    ]) {
      expect(PersonUpdateSchema.safeParse(change).success, JSON.stringify(change)).toBe(false);
    }
  });

  it("refuses an alternate name equal to the name sent with it", () => {
    const result = PersonUpdateSchema.safeParse({
      name: "Alex Example",
      alternateNames: ["Alex Exampel", "ALEX EXAMPLE"],
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.path.join("."))).toEqual(["alternateNames.1"]);
  });

  it("sets the search title and description at their longest and clears them", () => {
    const change = { searchTitle: "x".repeat(60), searchDescription: "x".repeat(160) };
    expect(PersonUpdateSchema.parse(change)).toEqual(change);
    expect(PersonUpdateSchema.parse({ searchTitle: null, searchDescription: null })).toEqual({
      searchTitle: null,
      searchDescription: null,
    });
  });

  it("accepts five alternate names at their longest", () => {
    const alternateNames = ["a", "b", "c", "d", "e"].map((letter) => letter.repeat(200));
    expect(PersonUpdateSchema.parse({ alternateNames })).toEqual({ alternateNames });
  });

  it("accepts assistant evidence with two items and an experience summary of 300 characters", () => {
    const change = {
      experienceSummary: "x".repeat(300),
      assistantEvidence: { ...assistantEvidence, items: assistantEvidence.items.slice(0, 2) },
    };
    expect(PersonUpdateSchema.parse(change)).toEqual(change);
  });

  it("attaches and clears the photo and the CV PDF by media identifier", () => {
    const photoId = "0b8f5c2e-1d4a-4f6b-9c3e-2a7d8e9f0a1b";
    expect(PersonUpdateSchema.parse({ photoId, cvPdfId: null })).toEqual({
      photoId,
      cvPdfId: null,
    });
  });

  it("turns the CV logos on and off", () => {
    expect(PersonUpdateSchema.parse({ cvShowLogos: true })).toEqual({ cvShowLogos: true });
    expect(PersonUpdateSchema.parse({ cvShowLogos: false })).toEqual({ cvShowLogos: false });
  });

  it.each([
    ["an empty change", {}],
    ["clearing a required field", { name: null }],
    ["clearing the CV logo switch", { cvShowLogos: null }],
    ["an unexpected field", { createdAt: "2020-01-01T00:00:00Z" }],
  ])("rejects %s", (_, input) => {
    expect(PersonUpdateSchema.safeParse(input).success).toBe(false);
  });
});

describe("PersonSchema", () => {
  it("describes a stored person with its identifier and timestamps", () => {
    const stored = {
      id: "6f1c2a52-3a0e-4c37-9a52-8f0a6f8d2b11",
      ...PersonCreateSchema.parse(minimal),
      createdAt: "2026-01-01T10:00:00.000Z",
      updatedAt: "2026-01-02T10:00:00.000Z",
    };
    expect(PersonSchema.parse(stored)).toEqual(stored);
  });

  it("requires the CV logo switch", () => {
    const stored: Record<string, unknown> = {
      id: "6f1c2a52-3a0e-4c37-9a52-8f0a6f8d2b11",
      ...PersonCreateSchema.parse(minimal),
      createdAt: "2026-01-01T10:00:00.000Z",
      updatedAt: "2026-01-02T10:00:00.000Z",
    };
    delete stored["cvShowLogos"];
    expect(PersonSchema.safeParse(stored).success).toBe(false);
  });
});
