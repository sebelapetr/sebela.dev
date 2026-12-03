import { describe, expect, it } from "vitest";

import {
  ExperienceSchema,
  TestimonialCreateSchema,
  TestimonialListSchema,
  TestimonialSchema,
  TestimonialUpdateSchema,
} from "./index.js";

const stored = {
  id: "5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a",
  createdAt: "2026-01-01T10:00:00.000Z",
  updatedAt: "2026-01-02T10:00:00.000Z",
};

/** A fictional quote by a fictional colleague. */
const kindWords = {
  slug: "dana-on-routing",
  experience: "northwind-lead",
  quote: "Planning our fictional delivery routes went from a day to a coffee break.",
  authorName: "Dana Placeholder",
  authorRole: "Head of Operations",
  position: 1,
  authorPhotoId: "0b8f5c2e-1d4a-4f6b-9c3e-2a7d8e9f0a1b",
  quoteLanguage: "en",
  translation: null,
  selectedForHomepage: false,
};

/** A fictional quote written in Czech, with an approved English translation. */
const translated = {
  ...kindWords,
  slug: "jana-on-invoices",
  quote: "Fiktivní fakturace teď běží sama a já mám čas na zákazníky.",
  quoteLanguage: "cs",
  translation: "Our fictional invoicing now runs by itself, and I have time for customers.",
  selectedForHomepage: true,
};

describe("TestimonialCreateSchema", () => {
  it("accepts a testimonial with every field", () => {
    expect(TestimonialCreateSchema.parse(kindWords)).toEqual(kindWords);
  });

  it("leaves the author photo empty when none is sent", () => {
    const withoutPhoto = { ...kindWords, authorPhotoId: undefined };
    expect(TestimonialCreateSchema.parse(withoutPhoto)).toEqual({
      ...withoutPhoto,
      authorPhotoId: null,
    });
    expect(TestimonialCreateSchema.parse({ ...kindWords, authorPhotoId: null })).toEqual({
      ...kindWords,
      authorPhotoId: null,
    });
  });

  it("keeps the original quote, its language, the English translation and the homepage choice", () => {
    expect(TestimonialCreateSchema.parse(translated)).toEqual(translated);
  });

  it("takes a quote in English without a translation, not on the homepage, when none is sent", () => {
    const plain = {
      ...kindWords,
      quoteLanguage: undefined,
      translation: undefined,
      selectedForHomepage: undefined,
    };
    expect(TestimonialCreateSchema.parse(plain)).toEqual(kindWords);
  });

  it("trims the translation and accepts the longest one", () => {
    expect(
      TestimonialCreateSchema.parse({ ...translated, translation: "  Great work.  " }),
    ).toMatchObject({ translation: "Great work." });
    const longest = { ...translated, translation: "t".repeat(2000) };
    expect(TestimonialCreateSchema.parse(longest)).toEqual(longest);
  });

  it.each(["cs", "de", "sk", "en"])("accepts the language %s", (quoteLanguage) => {
    expect(TestimonialCreateSchema.parse({ ...kindWords, quoteLanguage })).toMatchObject({
      quoteLanguage,
    });
  });

  it("refuses a translation of a quote that is already in English, naming the translation", () => {
    const result = TestimonialCreateSchema.safeParse({ ...translated, quoteLanguage: "en" });
    expect(result.error?.issues.map((issue) => issue.path)).toEqual([["translation"]]);
  });

  it("trims the quote, the author's name and the author's role", () => {
    expect(
      TestimonialCreateSchema.parse({
        ...kindWords,
        quote: "  Great work.  ",
        authorName: " Dana Placeholder ",
        authorRole: " Head of Operations ",
      }),
    ).toMatchObject({
      quote: "Great work.",
      authorName: "Dana Placeholder",
      authorRole: "Head of Operations",
    });
  });

  it("accepts the longest quote, name and role", () => {
    const longest = {
      ...kindWords,
      quote: "q".repeat(2000),
      authorName: "n".repeat(200),
      authorRole: "r".repeat(200),
    };
    expect(TestimonialCreateSchema.parse(longest)).toEqual(longest);
  });

  it.each([
    ["a missing slug", { ...kindWords, slug: undefined }],
    ["an invalid slug", { ...kindWords, slug: "Dana On Routing" }],
    ["a missing experience", { ...kindWords, experience: undefined }],
    ["no experience", { ...kindWords, experience: null }],
    ["an experience that is not a slug", { ...kindWords, experience: "Northwind Lead" }],
    ["an embedded experience", { ...kindWords, experience: { slug: "northwind-lead" } }],
    ["a missing quote", { ...kindWords, quote: undefined }],
    ["an empty quote", { ...kindWords, quote: "   " }],
    ["a quote that is too long", { ...kindWords, quote: "x".repeat(2001) }],
    ["a quote that is not text", { ...kindWords, quote: 5 }],
    ["a missing author name", { ...kindWords, authorName: undefined }],
    ["an empty author name", { ...kindWords, authorName: " " }],
    ["an author name that is too long", { ...kindWords, authorName: "x".repeat(201) }],
    ["a missing author role", { ...kindWords, authorRole: undefined }],
    ["no author role", { ...kindWords, authorRole: null }],
    ["an empty author role", { ...kindWords, authorRole: " " }],
    ["an author role that is too long", { ...kindWords, authorRole: "x".repeat(201) }],
    ["a missing position", { ...kindWords, position: undefined }],
    ["a negative position", { ...kindWords, position: -1 }],
    ["a fractional position", { ...kindWords, position: 1.5 }],
    ["an author photo that is a file name", { ...kindWords, authorPhotoId: "dana.png" }],
    ["an embedded author photo", { ...kindWords, authorPhoto: { id: kindWords.authorPhotoId } }],
    ["a visibility flag", { ...kindWords, visible: true }],
    ["no quote language", { ...kindWords, quoteLanguage: null }],
    ["a language name", { ...kindWords, quoteLanguage: "Czech" }],
    ["an upper-case language code", { ...kindWords, quoteLanguage: "CS" }],
    ["a three-letter language code", { ...kindWords, quoteLanguage: "ces" }],
    ["a language tag with a region", { ...kindWords, quoteLanguage: "cs-CZ" }],
    ["a code that names no language", { ...kindWords, quoteLanguage: "zz" }],
    ["a country code instead of a language", { ...kindWords, quoteLanguage: "cz" }],
    ["an empty translation", { ...translated, translation: "  " }],
    ["a translation that is too long", { ...translated, translation: "x".repeat(2001) }],
    ["a translation that is not text", { ...translated, translation: 5 }],
    ["a homepage choice that is not a boolean", { ...kindWords, selectedForHomepage: "yes" }],
    ["no homepage choice", { ...kindWords, selectedForHomepage: null }],
  ])("rejects %s", (_, input) => {
    expect(TestimonialCreateSchema.safeParse(input).success).toBe(false);
  });

  it("names the field at fault", () => {
    const result = TestimonialCreateSchema.safeParse({ ...kindWords, quote: "" });
    expect(result.error?.issues.map((issue) => issue.path)).toEqual([["quote"]]);
  });
});

describe("TestimonialUpdateSchema", () => {
  it("accepts a partial change without filling other fields", () => {
    expect(TestimonialUpdateSchema.parse({ quote: "Still great." })).toEqual({
      quote: "Still great.",
    });
  });

  it("accepts moving the testimonial to another experience", () => {
    expect(TestimonialUpdateSchema.parse({ experience: "acme-founder" })).toEqual({
      experience: "acme-founder",
    });
  });

  it("attaches and clears the author photo", () => {
    expect(TestimonialUpdateSchema.parse({ authorPhotoId: kindWords.authorPhotoId })).toEqual({
      authorPhotoId: kindWords.authorPhotoId,
    });
    expect(TestimonialUpdateSchema.parse({ authorPhotoId: null })).toEqual({ authorPhotoId: null });
  });

  it("changes the language, sets or clears the translation and the homepage choice", () => {
    expect(TestimonialUpdateSchema.parse({ quoteLanguage: "cs" })).toEqual({ quoteLanguage: "cs" });
    expect(TestimonialUpdateSchema.parse({ translation: " Approved. " })).toEqual({
      translation: "Approved.",
    });
    expect(TestimonialUpdateSchema.parse({ translation: null })).toEqual({ translation: null });
    expect(TestimonialUpdateSchema.parse({ selectedForHomepage: true })).toEqual({
      selectedForHomepage: true,
    });
    expect(TestimonialUpdateSchema.parse({ selectedForHomepage: false })).toEqual({
      selectedForHomepage: false,
    });
  });

  it("refuses a translation sent together with English as the quote's language", () => {
    const result = TestimonialUpdateSchema.safeParse({ quoteLanguage: "en", translation: "Hi." });
    expect(result.error?.issues.map((issue) => issue.path)).toEqual([["translation"]]);
  });

  it.each([
    ["clearing the quote language", { quoteLanguage: null }],
    ["an unknown quote language", { quoteLanguage: "zz" }],
    ["an empty translation", { translation: "" }],
    ["clearing the homepage choice", { selectedForHomepage: null }],
    ["an author photo that is a path", { authorPhotoId: "../dana.png" }],
    ["an empty change", {}],
    ["a change of the slug", { slug: "renamed" }],
    ["detaching the testimonial from its experience", { experience: null }],
    ["clearing the quote", { quote: null }],
    ["an empty quote", { quote: " " }],
    ["clearing the author's role", { authorRole: null }],
    ["an unknown field", { rating: 5 }],
  ])("rejects %s", (_, input) => {
    expect(TestimonialUpdateSchema.safeParse(input).success).toBe(false);
  });
});

describe("TestimonialSchema and TestimonialListSchema", () => {
  const testimonial = { ...stored, ...kindWords };

  it("describe stored testimonials with the experience they belong to", () => {
    expect(TestimonialSchema.parse(testimonial)).toEqual(testimonial);
    expect(TestimonialListSchema.parse([testimonial])).toEqual([testimonial]);
    expect(TestimonialListSchema.parse([])).toEqual([]);
  });

  it("describe a testimonial without an author photo", () => {
    const withoutPhoto = { ...testimonial, authorPhotoId: null };
    expect(TestimonialSchema.parse(withoutPhoto)).toEqual(withoutPhoto);
    expect(TestimonialSchema.safeParse({ ...testimonial, authorPhotoId: undefined }).success).toBe(
      false,
    );
  });

  it("describe a translated testimonial selected for the homepage", () => {
    const storedTranslation = { ...stored, ...translated };
    expect(TestimonialSchema.parse(storedTranslation)).toEqual(storedTranslation);
  });

  it.each(["quoteLanguage", "translation", "selectedForHomepage"])(
    "rejects a stored testimonial without %s",
    (field) => {
      expect(TestimonialSchema.safeParse({ ...testimonial, [field]: undefined }).success).toBe(
        false,
      );
    },
  );

  it("rejects a testimonial without an experience", () => {
    expect(TestimonialSchema.safeParse({ ...testimonial, experience: null }).success).toBe(false);
  });

  it("is part of the experience it belongs to, beside its organization", () => {
    const experience = {
      ...stored,
      slug: "northwind-lead",
      title: "Lead Engineer",
      kind: "main_job",
      startedOn: "2021-03-01",
      endedOn: null,
      summary: "Led a fictional logistics platform.",
      responsibilities: [],
      inCv: true,
      organization: {
        ...stored,
        slug: "northwind",
        name: "Northwind Example",
        website: null,
        description: null,
        logoId: null,
        logoDarkId: null,
      },
      technologies: [],
      projects: [],
      testimonials: [testimonial, { ...testimonial, slug: "lee-on-fleet", position: 2 }],
    };
    expect(ExperienceSchema.parse(experience)).toEqual(experience);
    expect(ExperienceSchema.safeParse({ ...experience, testimonials: undefined }).success).toBe(
      false,
    );
  });
});
