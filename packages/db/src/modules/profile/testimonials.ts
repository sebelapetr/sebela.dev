import { and, asc, eq, ne, type SQL } from "drizzle-orm";

import type { Database } from "../../database.js";
import { breaksCheck, breaksUnique } from "./database-errors.js";
import { checkMediaReferences, type MediaReference } from "./media.js";
import { experienceOrder, type Executor, now, WriteRefused } from "./relations.js";
import {
  experiences,
  TESTIMONIAL_ONE_ON_HOMEPAGE,
  TESTIMONIAL_TRANSLATION_NOT_ENGLISH,
  testimonials,
} from "./schema.js";
import type {
  TestimonialMedia,
  TestimonialPersistence,
  TestimonialRecord,
  TestimonialWriteFailure,
} from "./types.js";

const testimonialColumns = {
  id: testimonials.id,
  slug: testimonials.slug,
  experience: experiences.slug,
  quote: testimonials.quote,
  authorName: testimonials.authorName,
  authorRole: testimonials.authorRole,
  position: testimonials.position,
  authorPhotoId: testimonials.authorPhotoId,
  quoteLanguage: testimonials.quoteLanguage,
  translation: testimonials.translation,
  selectedForHomepage: testimonials.selectedForHomepage,
  createdAt: testimonials.createdAt,
  updatedAt: testimonials.updatedAt,
};

/**
 * The testimonials, grouped by experience in the experience order, then by position and slug.
 * Within one experience that is position, then slug.
 */
export function loadTestimonials(
  db: Executor,
  where: SQL | undefined,
): Promise<TestimonialRecord[]> {
  return db
    .select(testimonialColumns)
    .from(testimonials)
    .innerJoin(experiences, eq(testimonials.experienceId, experiences.id))
    .where(where)
    .orderBy(...experienceOrder, asc(testimonials.position), asc(testimonials.slug));
}

async function loadTestimonial(db: Executor, id: string): Promise<TestimonialRecord> {
  const [record] = await loadTestimonials(db, eq(testimonials.id, id));
  if (!record) throw new Error("The written testimonial is missing.");
  return record;
}

/**
 * The id of the experience, locked against a concurrent delete until the transaction ends.
 * Refuses an unknown slug.
 */
async function experienceId(tx: Executor, slug: string): Promise<string> {
  const [row] = await tx
    .select({ id: experiences.id })
    .from(experiences)
    .where(eq(experiences.slug, slug))
    .for("key share");
  if (!row) {
    throw new WriteRefused<TestimonialWriteFailure>({ ok: false, reason: "unknown_experience" });
  }
  return row.id;
}

/** The author photo must be an image. */
const authorPhoto = (fields: Partial<TestimonialMedia>): MediaReference[] => [
  { field: "authorPhotoId", id: fields.authorPhotoId, kind: "image" },
];

/** The slug of the testimonial selected for the homepage, other than `except`; `null` for none. */
async function selectedSlug(db: Executor, except?: string): Promise<string | null> {
  const [row] = await db
    .select({ slug: testimonials.slug })
    .from(testimonials)
    .where(
      and(
        eq(testimonials.selectedForHomepage, true),
        except === undefined ? undefined : ne(testimonials.id, except),
      ),
    );
  return row?.slug ?? null;
}

/**
 * Refuses a write that selects the testimonial `id` (or a new one) for the homepage while another
 * is selected. A concurrent selection that passes this check is refused by the unique index.
 */
async function homepageFree(
  tx: Executor,
  selectedForHomepage: boolean | undefined,
  id?: string,
): Promise<void> {
  if (selectedForHomepage !== true) return;
  const selected = await selectedSlug(tx, id);
  if (selected !== null) {
    throw new WriteRefused<TestimonialWriteFailure>({
      ok: false,
      reason: "homepage_taken",
      selected,
    });
  }
}

/**
 * Runs a write; a refusal, a translation of an English quote or a second homepage selection rolls
 * it back and becomes its failure.
 */
async function refusable<T>(
  db: Database,
  write: () => Promise<T>,
): Promise<T | TestimonialWriteFailure> {
  try {
    return await write();
  } catch (error) {
    // Every refusal thrown by the testimonial writes is a `TestimonialWriteFailure`.
    if (error instanceof WriteRefused) return error.failure as TestimonialWriteFailure;
    if (breaksCheck(error, TESTIMONIAL_TRANSLATION_NOT_ENGLISH)) {
      return { ok: false, reason: "english_translation" };
    }
    if (breaksUnique(error, TESTIMONIAL_ONE_ON_HOMEPAGE)) {
      return { ok: false, reason: "homepage_taken", selected: await selectedSlug(db) };
    }
    throw error;
  }
}

/**
 * The testimonials, each belonging to exactly one experience. The experience is a required foreign
 * key without a cascade: a write locks it against a concurrent delete, and an experience with a
 * testimonial cannot be deleted. The optional author photo is an image, locked `FOR KEY SHARE`
 * while a write attaches it, so attached media cannot be deleted. Slugs are unique in the
 * database; each write runs in one transaction, so a refused move or photo changes nothing. The
 * database refuses a translation of an English quote (a check) and a second testimonial selected
 * for the homepage (a partial unique index); a write names the selected one when it refuses.
 */
export function createTestimonialPersistence(db: Database): TestimonialPersistence {
  return {
    listTestimonials() {
      return loadTestimonials(db, undefined);
    },
    async findTestimonial(slug) {
      const [record] = await loadTestimonials(db, eq(testimonials.slug, slug));
      return record ?? null;
    },
    createTestimonial({ experience, ...fields }) {
      return refusable(db, () =>
        db.transaction(async (tx) => {
          await checkMediaReferences(tx, authorPhoto(fields));
          await homepageFree(tx, fields.selectedForHomepage);
          const [row] = await tx
            .insert(testimonials)
            .values({ ...fields, experienceId: await experienceId(tx, experience) })
            .onConflictDoNothing({ target: testimonials.slug })
            .returning({ id: testimonials.id });
          if (!row) return { ok: false, reason: "conflict" } as const;
          return { ok: true, testimonial: await loadTestimonial(tx, row.id) } as const;
        }),
      );
    },
    updateTestimonial(slug, { experience, ...fields }) {
      return refusable(db, () =>
        db.transaction(async (tx) => {
          const [current] = await tx
            .select({ id: testimonials.id })
            .from(testimonials)
            .where(eq(testimonials.slug, slug))
            .for("update");
          if (!current) return { ok: false, reason: "not_found" } as const;

          await checkMediaReferences(tx, authorPhoto(fields));
          await homepageFree(tx, fields.selectedForHomepage, current.id);
          const owner =
            experience === undefined ? {} : { experienceId: await experienceId(tx, experience) };
          await tx
            .update(testimonials)
            .set({ ...fields, ...owner, updatedAt: now })
            .where(eq(testimonials.id, current.id));
          return { ok: true, testimonial: await loadTestimonial(tx, current.id) } as const;
        }),
      );
    },
    async deleteTestimonial(slug) {
      const rows = await db
        .delete(testimonials)
        .where(eq(testimonials.slug, slug))
        .returning({ id: testimonials.id });
      return rows.length > 0 ? { ok: true } : { ok: false, reason: "not_found" };
    },
  };
}
