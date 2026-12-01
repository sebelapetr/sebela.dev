import { asc, eq, inArray } from "drizzle-orm";

import type { Database } from "../../database.js";
import { checkMediaReferences, type MediaReference, refusingMedia } from "./media.js";
import { type Executor, now } from "./relations.js";
import { caseStudies, caseStudyFigures, explorations, projects } from "./schema.js";
import type {
  CaseStudyFields,
  CaseStudyFigureRecord,
  CaseStudyFigures,
  CaseStudyPersistence,
  CaseStudyRecord,
  ExplorationCaseStudyPersistence,
  ExplorationCaseStudyRecord,
  MediaReferenceFailure,
} from "./types.js";

const columns = {
  id: caseStudies.id,
  role: caseStudies.role,
  body: caseStudies.body,
  createdAt: caseStudies.createdAt,
  updatedAt: caseStudies.updatedAt,
};

/** A stored case study without the slug of its owner. */
type CaseStudyRow = Omit<CaseStudyRecord, "project">;

/** A stored case study without its figures, as one row of the table returns it. */
type CaseStudyColumns = Omit<CaseStudyRow, "figures">;

/** The figures of the given case studies by case-study id, each list in its stored order. */
async function loadFigures(
  db: Executor,
  caseStudyIds: string[],
): Promise<Map<string, CaseStudyFigureRecord[]>> {
  const figures = new Map<string, CaseStudyFigureRecord[]>();
  if (caseStudyIds.length === 0) return figures;
  const rows = await db
    .select({
      caseStudyId: caseStudyFigures.caseStudyId,
      key: caseStudyFigures.key,
      imageId: caseStudyFigures.imageId,
      imageDarkId: caseStudyFigures.imageDarkId,
      alt: caseStudyFigures.alt,
      caption: caseStudyFigures.caption,
    })
    .from(caseStudyFigures)
    .where(inArray(caseStudyFigures.caseStudyId, caseStudyIds))
    .orderBy(asc(caseStudyFigures.caseStudyId), asc(caseStudyFigures.position));
  for (const { caseStudyId, ...figure } of rows) {
    const list = figures.get(caseStudyId) ?? [];
    list.push(figure);
    figures.set(caseStudyId, list);
  }
  return figures;
}

/** The case study rows with their figures. */
async function withFigures<T extends CaseStudyColumns>(
  db: Executor,
  rows: T[],
): Promise<(T & CaseStudyFigures)[]> {
  const figures = await loadFigures(
    db,
    rows.map((row) => row.id),
  );
  return rows.map((row) => ({ ...row, figures: figures.get(row.id) ?? [] }));
}

/** The media references of a figure list, each named by its field in the written body. */
function figureMedia(figures: CaseStudyFigureRecord[]): MediaReference[] {
  return figures.flatMap((figure, index) => [
    { field: `figures.${String(index)}.imageId`, id: figure.imageId, kind: "image" as const },
    {
      field: `figures.${String(index)}.imageDarkId`,
      id: figure.imageDarkId,
      kind: "image" as const,
    },
  ]);
}

/**
 * Replaces the figures of a case study with the given list, in its order, after checking and
 * locking the media they use. Runs inside the caller's transaction.
 */
async function replaceFigures(
  tx: Executor,
  caseStudyId: string,
  figures: CaseStudyFigureRecord[],
): Promise<void> {
  await checkMediaReferences(tx, figureMedia(figures));
  await tx.delete(caseStudyFigures).where(eq(caseStudyFigures.caseStudyId, caseStudyId));
  if (figures.length === 0) return;
  await tx
    .insert(caseStudyFigures)
    .values(figures.map((figure, position) => ({ ...figure, caseStudyId, position })));
}

/**
 * The records that can own a case study, each with the case-study column naming it. A case study
 * has exactly one owner; the database refuses a row with none or both.
 */
const owners = {
  project: { table: projects, column: caseStudies.projectId, key: "projectId" },
  exploration: { table: explorations, column: caseStudies.explorationId, key: "explorationId" },
} as const;

type OwnerKind = keyof typeof owners;

/** The id of the owner with the slug; a subquery, so a write needs no separate lookup. */
const ownerIdOf = (db: Executor, kind: OwnerKind, slug: string) => {
  const { table } = owners[kind];
  return db.select({ id: table.id }).from(table).where(eq(table.slug, slug));
};

/** The case studies of the given owners by owner id, each with its owner's slug. */
async function loadOwnedCaseStudies(
  db: Executor,
  kind: OwnerKind,
  ownerIds: string[],
): Promise<Map<string, CaseStudyRow & { slug: string }>> {
  if (ownerIds.length === 0) return new Map();
  const { table, column } = owners[kind];
  const rows = await db
    .select({ ownerId: table.id, slug: table.slug, ...columns })
    .from(caseStudies)
    .innerJoin(table, eq(column, table.id))
    .where(inArray(column, ownerIds));
  const loaded = await withFigures(db, rows);
  return new Map(loaded.map(({ ownerId, ...row }) => [ownerId, row]));
}

/** The case studies of the given projects by project id, each naming its project by slug. */
export async function loadCaseStudies(
  db: Executor,
  projectIds: string[],
): Promise<Map<string, CaseStudyRecord>> {
  const loaded = await loadOwnedCaseStudies(db, "project", projectIds);
  return new Map(
    [...loaded].map(([id, { slug, ...row }]) => [id, { ...row, project: slug }] as const),
  );
}

/** The case studies of the given explorations by exploration id, each naming its exploration. */
export async function loadExplorationCaseStudies(
  db: Executor,
  explorationIds: string[],
): Promise<Map<string, ExplorationCaseStudyRecord>> {
  const loaded = await loadOwnedCaseStudies(db, "exploration", explorationIds);
  return new Map(
    [...loaded].map(([id, { slug, ...row }]) => [id, { ...row, exploration: slug }] as const),
  );
}

/**
 * The case-study operations of one kind of owner, addressed by the owner's slug and returning
 * rows without it. The unique owner column decides racing creates inside the database; its
 * reference has no cascade, so an owner keeps its case study until the case study is deleted.
 * Figures are written in the same transaction as their case study; a figure naming missing media
 * or a PDF rolls the write back as a `MediaReferenceFailure`.
 */
function ownedCaseStudies(db: Database, kind: OwnerKind) {
  const { column, key } = owners[kind];
  const ofOwner = (executor: Executor, slug: string) =>
    inArray(column, ownerIdOf(executor, kind, slug));
  return {
    async find(slug: string): Promise<CaseStudyRow | null> {
      const rows = await db.select(columns).from(caseStudies).where(ofOwner(db, slug));
      const [row] = await withFigures(db, rows);
      return row ?? null;
    },
    create(
      slug: string,
      { figures = [], ...fields }: CaseStudyFields & Partial<CaseStudyFigures>,
    ): Promise<
      | { ok: true; row: CaseStudyRow }
      | { ok: false; reason: "unknown" | "conflict" }
      | MediaReferenceFailure
    > {
      return refusingMedia(() =>
        db.transaction(async (tx) => {
          // Locked against a concurrent delete of the owner until the case study is stored.
          const [owner] = await ownerIdOf(tx, kind, slug).for("key share");
          if (!owner) return { ok: false, reason: "unknown" } as const;
          const [row] = await tx
            .insert(caseStudies)
            .values({ ...fields, [key]: owner.id })
            .onConflictDoNothing({ target: column })
            .returning(columns);
          if (!row) return { ok: false, reason: "conflict" } as const;
          await replaceFigures(tx, row.id, figures);
          return { ok: true, row: { ...row, figures } } as const;
        }),
      );
    },
    update(
      slug: string,
      { figures, ...changes }: Partial<CaseStudyFields & CaseStudyFigures>,
    ): Promise<
      { ok: true; row: CaseStudyRow } | { ok: false; reason: "not_found" } | MediaReferenceFailure
    > {
      return refusingMedia(() =>
        db.transaction(async (tx) => {
          const [row] = await tx
            .update(caseStudies)
            .set({ ...changes, updatedAt: now })
            .where(ofOwner(tx, slug))
            .returning(columns);
          if (!row) return { ok: false, reason: "not_found" } as const;
          if (figures !== undefined) await replaceFigures(tx, row.id, figures);
          const [stored] = await withFigures(tx, [row]);
          if (!stored) throw new Error("The updated case study is missing.");
          return { ok: true, row: stored } as const;
        }),
      );
    },
    async remove(slug: string): Promise<boolean> {
      const rows = await db
        .delete(caseStudies)
        .where(ofOwner(db, slug))
        .returning({ id: caseStudies.id });
      return rows.length > 0;
    },
  };
}

/** The case studies of the projects, at most one per project and addressed by its slug. */
export function createCaseStudyPersistence(db: Database): CaseStudyPersistence {
  const owned = ownedCaseStudies(db, "project");
  return {
    async findCaseStudy(project) {
      const row = await owned.find(project);
      return row ? { ...row, project } : null;
    },
    async createCaseStudy(project, fields) {
      const created = await owned.create(project, fields);
      if (created.ok) return { ok: true, caseStudy: { ...created.row, project } };
      if ("field" in created) return created;
      return { ok: false, reason: created.reason === "unknown" ? "unknown_project" : "conflict" };
    },
    async updateCaseStudy(project, changes) {
      const updated = await owned.update(project, changes);
      return updated.ok ? { ok: true, caseStudy: { ...updated.row, project } } : updated;
    },
    async deleteCaseStudy(project) {
      return (await owned.remove(project)) ? { ok: true } : { ok: false, reason: "not_found" };
    },
  };
}

/** The case studies of the explorations, at most one per exploration and addressed by its slug. */
export function createExplorationCaseStudyPersistence(
  db: Database,
): ExplorationCaseStudyPersistence {
  const owned = ownedCaseStudies(db, "exploration");
  return {
    async findExplorationCaseStudy(exploration) {
      const row = await owned.find(exploration);
      return row ? { ...row, exploration } : null;
    },
    async createExplorationCaseStudy(exploration, fields) {
      const created = await owned.create(exploration, fields);
      if (created.ok) return { ok: true, caseStudy: { ...created.row, exploration } };
      if ("field" in created) return created;
      return {
        ok: false,
        reason: created.reason === "unknown" ? "unknown_exploration" : "conflict",
      };
    },
    async updateExplorationCaseStudy(exploration, changes) {
      const updated = await owned.update(exploration, changes);
      return updated.ok ? { ok: true, caseStudy: { ...updated.row, exploration } } : updated;
    },
    async deleteExplorationCaseStudy(exploration) {
      return (await owned.remove(exploration)) ? { ok: true } : { ok: false, reason: "not_found" };
    },
  };
}
