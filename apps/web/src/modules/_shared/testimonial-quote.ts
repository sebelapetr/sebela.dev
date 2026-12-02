import type { Testimonial } from "@sebela/api-client";

/** The original wording of a translated quote, revealed on request. */
export interface TestimonialOriginal {
  readonly text: string;
  /** The quote's own language, for the `lang` attribute, for example `cs`. */
  readonly lang: string;
  /** The language's English name, for example `Czech`. */
  readonly languageName: string;
}

/** What a testimonial's quote shows: the text to read first and, for a translation, its original. */
export interface TestimonialQuote {
  /** The approved English translation when there is one, else the quote as written. */
  readonly text: string;
  /** The language of `text`, for the `lang` attribute. */
  readonly lang: string;
  /** The quote as written when `text` is its translation; null when `text` is the original. */
  readonly original: TestimonialOriginal | null;
}

/**
 * Chooses what a testimonial shows: its approved English translation, marked as such and with the
 * original one step away, or the quote in its own language. The stored `quote` is never replaced.
 */
export function testimonialQuote(
  testimonial: Pick<Testimonial, "quote" | "quoteLanguage" | "translation">,
): TestimonialQuote {
  const { quote, quoteLanguage, translation } = testimonial;
  // The API refuses a translation of an English quote; one left behind is never shown as one.
  if (quoteLanguage === "en" || translation === null || translation.trim() === "") {
    return { text: quote, lang: quoteLanguage, original: null };
  }
  return {
    text: translation,
    lang: "en",
    original: { text: quote, lang: quoteLanguage, languageName: languageName(quoteLanguage) },
  };
}

/** A language's English name, for example `Czech` for `cs`; the code itself when it has none. */
export function languageName(code: string): string {
  try {
    return new Intl.DisplayNames(["en"], { type: "language" }).of(code) ?? code;
  } catch {
    // Not a well-formed language code: the code itself rather than nothing.
    return code;
  }
}
