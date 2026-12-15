import { z } from "zod";

import { PositionSchema } from "./catalogs.js";
import { mediaReference, SlugSchema, text, timestamps } from "./fields.js";

const languageNames = new Intl.DisplayNames(["en"], { type: "language", fallback: "none" });

/** An ISO 639-1 code of a language, for example `cs`; a country code such as `cz` is refused. */
const LanguageCodeSchema = z
  .string()
  .regex(/^[a-z]{2}$/, "Use a two-letter lower-case ISO 639-1 language code, for example `cs`.")
  .refine((code) => languageNames.of(code) !== undefined, {
    error: "Use the ISO 639-1 code of a language, for example `cs`.",
  });

const TRANSLATION_RULE =
  "An English quote has no translation: set `quoteLanguage` to the original's language.";

/** A translation is refused when the quote is in English. Checked when both are in the body. */
function translationFollowsLanguage(
  body: { quoteLanguage?: string | undefined; translation?: string | null | undefined },
  context: z.RefinementCtx,
): void {
  if (body.quoteLanguage === "en" && body.translation != null) {
    context.addIssue({ code: "custom", path: ["translation"], message: TRANSLATION_RULE });
  }
}

/** Scalar fields of a testimonial, the same when written and when read. */
const scalarFields = {
  quote: text(2000).meta({
    description:
      "What the author said, in the author's own words and language, plain text without " +
      "quotation marks. A translation never replaces it.",
  }),
  quoteLanguage: LanguageCodeSchema.meta({
    description: "The ISO 639-1 code of the language the quote is written in, for example `cs`.",
  }),
  translation: text(2000)
    .nullable()
    .meta({
      description:
        "An English translation of the quote, plain text without quotation marks, stored " +
        "only once the author has approved it; `null` without one. Refused when `quoteLanguage` is `en`.",
    }),
  selectedForHomepage: z.boolean().meta({
    description:
      "Shows the testimonial on the homepage. At most one testimonial is selected: selecting a " +
      "second is refused with a conflict until the first is unselected.",
  }),
  authorName: text(200).meta({ description: "The name of the client or colleague who said it." }),
  authorRole: text(200).meta({
    description:
      "The author's role, for example `Head of Operations`; the organization comes from the " +
      "experience.",
  }),
  position: PositionSchema.meta({
    description: "Ascending order within the experience; ties are ordered by slug.",
  }),
  authorPhotoId: mediaReference(
    "The identifier of the author's photo, an uploaded image; `null` without one.",
  ),
};

const ExperienceSlugSchema = SlugSchema.meta({
  description:
    "The slug of the experience the testimonial belongs to; every testimonial has exactly one.",
});

/** A quote from a client or colleague, which names the experience it belongs to by slug. */
export const TestimonialSchema = z
  .object({
    id: z.uuid(),
    slug: SlugSchema,
    experience: ExperienceSlugSchema,
    ...scalarFields,
    ...timestamps,
  })
  .meta({ id: "Testimonial" });

/** Every testimonial, grouped by experience in the experience order, then by position and slug. */
export const TestimonialListSchema = z.array(TestimonialSchema).meta({
  id: "TestimonialList",
  description: "Grouped by experience in the experience order, then by position, then by slug.",
});

const relationFields = {
  experience: ExperienceSlugSchema.meta({
    description:
      "The slug of the existing experience the testimonial belongs to. On an update it moves the " +
      "testimonial to that experience.",
  }),
};

/**
 * Body of creating a testimonial in an existing experience. Every field is required except the
 * author photo and the translation, which are `null` when omitted, the quote's language, `en` when
 * omitted, and the homepage choice, `false` when omitted.
 */
export const TestimonialCreateSchema = z
  .strictObject({
    slug: SlugSchema,
    ...relationFields,
    ...scalarFields,
    authorPhotoId: scalarFields.authorPhotoId.default(null),
    quoteLanguage: scalarFields.quoteLanguage.default("en"),
    translation: scalarFields.translation.default(null),
    selectedForHomepage: scalarFields.selectedForHomepage.default(false),
  })
  .superRefine(translationFollowsLanguage)
  .meta({ id: "TestimonialCreate" });

/**
 * Body of updating a testimonial: at least one field; only the fields sent change and the slug
 * cannot be changed. A sent `experience` moves the testimonial; `authorPhotoId: null` clears the
 * photo and `translation: null` the translation.
 */
export const TestimonialUpdateSchema = z
  .strictObject({ ...relationFields, ...scalarFields })
  .partial()
  .refine((change) => Object.keys(change).length > 0, { error: "Change at least one field." })
  .superRefine(translationFollowsLanguage)
  .meta({ id: "TestimonialUpdate" });

export type Testimonial = z.infer<typeof TestimonialSchema>;
export type TestimonialCreate = z.output<typeof TestimonialCreateSchema>;
export type TestimonialUpdate = z.output<typeof TestimonialUpdateSchema>;
