import { asc, eq } from "drizzle-orm";

import type { Database } from "../../database.js";
import { breaksCheck } from "./database-errors.js";
import { checkMediaReferences, type MediaReference, refusingMedia } from "./media.js";
import { type Executor, now } from "./relations.js";
import { education } from "./schema.js";
import type { EducationMedia, EducationPersistence, EducationWriteFailure } from "./types.js";

const columns = {
  id: education.id,
  slug: education.slug,
  kind: education.kind,
  title: education.title,
  institution: education.institution,
  startedOn: education.startedOn,
  endedOn: education.endedOn,
  description: education.description,
  logoId: education.logoId,
  logoDarkId: education.logoDarkId,
  position: education.position,
  createdAt: education.createdAt,
  updatedAt: education.updatedAt,
};

/** Both logo variants must be images. */
const logo = (fields: Partial<EducationMedia>): MediaReference[] => [
  { field: "logoId", id: fields.logoId, kind: "image" },
  { field: "logoDarkId", id: fields.logoDarkId, kind: "image" },
];

/** Every education record, by position, then slug. */
export function loadEducation(db: Executor) {
  return db.select(columns).from(education).orderBy(asc(education.position), asc(education.slug));
}

/** Runs one write and turns a broken period check into its failure; other errors propagate. */
async function refusable<Result>(write: () => Promise<Result>) {
  try {
    return await write();
  } catch (error) {
    if (breaksCheck(error, "education_period_is_ordered")) {
      return { ok: false, reason: "invalid_period" } satisfies EducationWriteFailure;
    }
    if (breaksCheck(error, "education_period_is_dated")) {
      return { ok: false, reason: "undated_period" } satisfies EducationWriteFailure;
    }
    throw error;
  }
}

/**
 * The education records. Slugs are unique in the database, so concurrent creates of one slug
 * leave exactly one row. Each write is one transaction that checks and locks the logo variants it
 * sets; an update locks the record first, so a missing record is `not_found` before any media is
 * checked. The period checks apply to the resulting row, so an update that would leave an invalid
 * period or refer to unsuitable media changes nothing.
 */
export function createEducationPersistence(db: Database): EducationPersistence {
  return {
    listEducation() {
      return loadEducation(db);
    },
    async findEducation(slug) {
      const [row] = await db.select(columns).from(education).where(eq(education.slug, slug));
      return row ?? null;
    },
    createEducation(fields) {
      return refusable(() =>
        refusingMedia(() =>
          db.transaction(async (tx) => {
            await checkMediaReferences(tx, logo(fields));
            const [row] = await tx
              .insert(education)
              .values(fields)
              .onConflictDoNothing({ target: education.slug })
              .returning(columns);
            return row
              ? ({ ok: true, education: row } as const)
              : ({ ok: false, reason: "conflict" } as const);
          }),
        ),
      );
    },
    updateEducation(slug, changes) {
      return refusable(() =>
        refusingMedia(() =>
          db.transaction(async (tx) => {
            const [current] = await tx
              .select({ id: education.id })
              .from(education)
              .where(eq(education.slug, slug))
              .for("update");
            if (!current) return { ok: false, reason: "not_found" } as const;

            await checkMediaReferences(tx, logo(changes));
            const [row] = await tx
              .update(education)
              .set({ ...changes, updatedAt: now })
              .where(eq(education.id, current.id))
              .returning(columns);
            return row
              ? ({ ok: true, education: row } as const)
              : ({ ok: false, reason: "not_found" } as const);
          }),
        ),
      );
    },
    async deleteEducation(slug) {
      const rows = await db
        .delete(education)
        .where(eq(education.slug, slug))
        .returning({ id: education.id });
      return rows.length > 0 ? { ok: true } : { ok: false, reason: "not_found" };
    },
  };
}
