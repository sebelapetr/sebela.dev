import type { Testimonial } from "@sebela/contracts";
import type {
  ProfilePersistence,
  TestimonialFields,
  TestimonialRecord,
  TestimonialRelations,
  TestimonialWriteFailure,
} from "@sebela/db";

import { DomainError } from "../../errors.js";
import { definedChanges } from "./changes.js";
import { isMediaRefusal, mediaRefused } from "./media-references.js";
import type { TestimonialService } from "./types.js";

const missing = (slug: string) =>
  new DomainError("not_found", `There is no testimonial "${slug}".`);

/** A stored testimonial in the contract shape; the experience stays its slug. */
export function toTestimonial(record: TestimonialRecord): Testimonial {
  return {
    ...record,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

/** A missing experience as a `validation_failed` naming `experience`. */
function unknownExperience(experience: string | undefined): DomainError {
  const message = `There is no experience "${experience ?? ""}"; create it first.`;
  return new DomainError("validation_failed", message, [{ path: "experience", message }]);
}

/** A translation of a quote in English as a `validation_failed` naming `translation`. */
function englishTranslation(): DomainError {
  const message =
    "An English quote has no translation: set `quoteLanguage` to the original's language, or " +
    "clear `translation` in the same write.";
  return new DomainError("validation_failed", message, [{ path: "translation", message }]);
}

/** A second homepage selection as a `conflict` naming the selected testimonial. */
function homepageTaken(selected: string | null): DomainError {
  const other = selected === null ? "Another testimonial" : `The testimonial "${selected}"`;
  return new DomainError(
    "conflict",
    `${other} is already selected for the homepage; set its selectedForHomepage to false first.`,
  );
}

/** The refusals a create and an update share. */
function refused(failure: TestimonialWriteFailure, experience: string | undefined): DomainError {
  if (isMediaRefusal(failure)) return mediaRefused(failure);
  switch (failure.reason) {
    case "english_translation":
      return englishTranslation();
    case "homepage_taken":
      return homepageTaken(failure.selected);
    case "unknown_experience":
      return unknownExperience(experience);
  }
}

/**
 * The testimonials, each belonging to exactly one experience, with an optional author photo.
 * Persistence judges the experience, the author photo, slug uniqueness, the translation of an
 * English quote and the single homepage selection on stored rows inside one transaction, so a
 * refused write leaves nothing behind.
 */
export function createTestimonialService(persistence: ProfilePersistence): TestimonialService {
  return {
    async listTestimonials() {
      return (await persistence.listTestimonials()).map(toTestimonial);
    },
    async getTestimonial(slug) {
      const record = await persistence.findTestimonial(slug);
      if (!record) throw missing(slug);
      return toTestimonial(record);
    },
    async createTestimonial(input) {
      const result = await persistence.createTestimonial(input);
      if (result.ok) return toTestimonial(result.testimonial);
      if (result.reason === "conflict") {
        throw new DomainError("conflict", `A testimonial "${input.slug}" already exists.`);
      }
      throw refused(result, input.experience);
    },
    async updateTestimonial(slug, changes) {
      const result = await persistence.updateTestimonial(
        slug,
        definedChanges<TestimonialFields & TestimonialRelations>(changes),
      );
      if (result.ok) return toTestimonial(result.testimonial);
      if (result.reason === "not_found") throw missing(slug);
      throw refused(result, changes.experience);
    },
    async deleteTestimonial(slug) {
      const result = await persistence.deleteTestimonial(slug);
      if (!result.ok) throw missing(slug);
    },
  };
}
