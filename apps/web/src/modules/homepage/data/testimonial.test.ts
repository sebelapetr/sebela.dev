import { describe, expect, it } from "vitest";

import type { Testimonial } from "@sebela/api-client";

import { toHomepageTestimonial } from "./testimonial";

const STAMP = "2026-01-01T00:00:00.000Z";

function testimonial(overrides: Partial<Testimonial> = {}): Testimonial {
  return {
    id: "8e9f0a1b-2c3d-4e5f-9a0b-1c2d3e4f5a6b",
    slug: "fictional-reference",
    experience: "fictional-staff-engineer",
    quote: "Fiktivní citát.",
    quoteLanguage: "cs",
    translation: "A fictional quote.",
    selectedForHomepage: true,
    authorName: "Mira Example",
    authorRole: "Editor (fictional)",
    position: 0,
    authorPhotoId: null,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

const photo = {
  url: "/media/mira.png",
  altText: "An illustrated portrait of Mira Example.",
  width: 160,
  height: 160,
};

describe("toHomepageTestimonial", () => {
  it("leaves the block out when no testimonial is selected", () => {
    expect(toHomepageTestimonial(null)).toBeNull();
  });

  it("shows the translation, the original one step away, the author and the year the work began", () => {
    expect(
      toHomepageTestimonial({
        testimonial: testimonial(),
        experienceStartedOn: "2019-05-06",
        authorPhoto: photo,
      }),
    ).toEqual({
      slug: "fictional-reference",
      quote: {
        text: "A fictional quote.",
        lang: "en",
        original: { text: "Fiktivní citát.", lang: "cs", languageName: "Czech" },
      },
      authorName: "Mira Example",
      authorRole: "Editor (fictional)",
      authorPhoto: photo,
      clientSince: "2019",
    });
  });

  it("shows a quote without a translation in its own language, without a photo", () => {
    const view = toHomepageTestimonial({
      testimonial: testimonial({
        quote: "Ein erfundenes Zitat.",
        quoteLanguage: "de",
        translation: null,
      }),
      experienceStartedOn: "2024-12-31",
      authorPhoto: null,
    });

    expect(view?.quote).toEqual({ text: "Ein erfundenes Zitat.", lang: "de", original: null });
    expect(view?.authorPhoto).toBeNull();
    expect(view?.clientSince).toBe("2024");
  });
});
