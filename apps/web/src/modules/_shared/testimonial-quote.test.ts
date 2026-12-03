import { describe, expect, it } from "vitest";

import { languageName, testimonialQuote } from "./testimonial-quote";

describe("testimonialQuote", () => {
  it("shows an approved translation in English, with the original and its language", () => {
    expect(
      testimonialQuote({
        quote: "Fiktivní citát v češtině.",
        quoteLanguage: "cs",
        translation: "A fictional quote in Czech.",
      }),
    ).toEqual({
      text: "A fictional quote in Czech.",
      lang: "en",
      original: { text: "Fiktivní citát v češtině.", lang: "cs", languageName: "Czech" },
    });
  });

  it("shows a quote without a translation in its own language", () => {
    expect(
      testimonialQuote({ quote: "Ein erfundenes Zitat.", quoteLanguage: "de", translation: null }),
    ).toEqual({ text: "Ein erfundenes Zitat.", lang: "de", original: null });
  });

  it("shows an English quote as it is", () => {
    expect(
      testimonialQuote({ quote: "A fictional quote.", quoteLanguage: "en", translation: null }),
    ).toEqual({ text: "A fictional quote.", lang: "en", original: null });
  });

  it("never offers an English quote's stray translation as a translation", () => {
    expect(
      testimonialQuote({
        quote: "A fictional quote.",
        quoteLanguage: "en",
        translation: "Another fictional wording.",
      }),
    ).toEqual({ text: "A fictional quote.", lang: "en", original: null });
  });

  it("treats a blank translation as none", () => {
    expect(
      testimonialQuote({ quote: "Fiktivní citát.", quoteLanguage: "cs", translation: "  " }),
    ).toEqual({ text: "Fiktivní citát.", lang: "cs", original: null });
  });
});

describe("languageName", () => {
  it.each([
    ["cs", "Czech"],
    ["de", "German"],
    ["sk", "Slovak"],
    ["en", "English"],
  ])("names %s in English as %s", (code, name) => {
    expect(languageName(code)).toBe(name);
  });

  it("falls back to the code when it is not a language code", () => {
    expect(languageName("not a code")).toBe("not a code");
  });
});
