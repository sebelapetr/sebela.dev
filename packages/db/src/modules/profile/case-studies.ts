import { asc, eq, inArray } from "drizzle-orm";

import type { Database } from "../../database.js";
import { checkMediaReferences, type MediaReference, refusingMedia } from "./media.js";
import { type Executor, now } from "./relations.js";
import {
  caseStudies,
  caseStudyBlocks,
  caseStudyGalleryImages,
  explorations,
  projects,
} from "./schema.js";
import type {
  CaseStudyBlockRecord,
  CaseStudyFields,
  CaseStudyPersistence,
  CaseStudyRecord,
  ExplorationCaseStudyPersistence,
  ExplorationCaseStudyRecord,
  MediaReferenceFailure,
} from "./types.js";

const columns = {
  id: caseStudies.id,
  role: caseStudies.role,
  createdAt: caseStudies.createdAt,
  updatedAt: caseStudies.updatedAt,
};

/** A stored case study without the slug of its owner. */
type CaseStudyRow = Omit<CaseStudyRecord, "project">;

/** A stored case study without its blocks, as one row of the table returns it. */
type CaseStudyColumns = Omit<CaseStudyRow, "blocks">;

/** The images of one gallery item, as one row of `case_study_gallery_images` stores them. */
interface GalleryImages {
  item: number;
  imageId: string;
  imageDarkId: string | null;
}

/**
 * A block as one row of `case_study_blocks` stores it, without its case study and position,
 * with the images of its gallery items as rows of `case_study_gallery_images`.
 */
interface StoredBlock {
  type: string;
  props: Record<string, unknown>;
  imageId: string | null;
  imageDarkId: string | null;
  gallery: GalleryImages[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Splits the images of a gallery's items out of its props, as `toStored` does for a block: an
 * item with a string `imageId` keeps it and its `imageDarkId` in a row of its own.
 */
function splitGallery(props: Record<string, unknown>): GalleryImages[] {
  const { items } = props;
  if (!Array.isArray(items)) return [];
  const gallery: GalleryImages[] = [];
  props["items"] = items.map((value: unknown, item) => {
    if (!isRecord(value) || typeof value["imageId"] !== "string") return value;
    const { imageId, imageDarkId, ...rest } = value;
    if (typeof imageDarkId === "string") {
      gallery.push({ item, imageId, imageDarkId });
    } else {
      gallery.push({ item, imageId, imageDarkId: null });
      if (imageDarkId !== undefined && imageDarkId !== null) rest["imageDarkId"] = imageDarkId;
    }
    return rest;
  });
  return gallery;
}

/** The gallery's props with the images of its items back in place. */
function joinGallery(
  props: Record<string, unknown>,
  gallery: GalleryImages[],
): Record<string, unknown> {
  const { items } = props;
  if (gallery.length === 0 || !Array.isArray(items)) return props;
  const images = new Map(gallery.map((row) => [row.item, row]));
  return {
    ...props,
    items: items.map((value: unknown, item) => {
      const row = images.get(item);
      if (row === undefined || !isRecord(value)) return value;
      return { ...value, imageId: row.imageId, imageDarkId: row.imageDarkId };
    }),
  };
}

/**
 * Splits the images a block shows out of its props: a string `imageId` or `imageDarkId` is kept
 * in its own column, so the foreign key protects the media. A shown image takes `imageDarkId`
 * along, also when it is `null`, so the props read back as written. A gallery's items keep
 * theirs in rows of their own the same way.
 */
function toStored({ type, props }: CaseStudyBlockRecord): StoredBlock {
  const { imageId, imageDarkId, ...rest } = props;
  const gallery = type === "gallery" ? splitGallery(rest) : [];
  const stored: StoredBlock = { type, props: rest, imageId: null, imageDarkId: null, gallery };
  if (typeof imageId === "string") stored.imageId = imageId;
  else if (imageId !== undefined) rest["imageId"] = imageId;
  if (typeof imageDarkId === "string") stored.imageDarkId = imageDarkId;
  else if (imageDarkId !== undefined && stored.imageId === null) rest["imageDarkId"] = imageDarkId;
  return stored;
}

/** The block a stored row holds, its images back in the props. */
function fromStored({ type, imageId, imageDarkId, ...stored }: StoredBlock): CaseStudyBlockRecord {
  const props = joinGallery(stored.props, stored.gallery);
  if (imageId !== null) return { type, props: { ...props, imageId, imageDarkId } };
  if (imageDarkId !== null) return { type, props: { ...props, imageDarkId } };
  return { type, props };
}

/** The blocks of the given case studies by case-study id, each list in its stored order. */
async function loadBlocks(
  db: Executor,
  caseStudyIds: string[],
): Promise<Map<string, CaseStudyBlockRecord[]>> {
  const blocks = new Map<string, CaseStudyBlockRecord[]>();
  if (caseStudyIds.length === 0) return blocks;
  const galleries = new Map<string, GalleryImages[]>();
  const images = await db
    .select({
      caseStudyId: caseStudyGalleryImages.caseStudyId,
      blockPosition: caseStudyGalleryImages.blockPosition,
      item: caseStudyGalleryImages.item,
      imageId: caseStudyGalleryImages.imageId,
      imageDarkId: caseStudyGalleryImages.imageDarkId,
    })
    .from(caseStudyGalleryImages)
    .where(inArray(caseStudyGalleryImages.caseStudyId, caseStudyIds));
  for (const { caseStudyId, blockPosition, ...image } of images) {
    const key = `${caseStudyId}/${String(blockPosition)}`;
    galleries.set(key, [...(galleries.get(key) ?? []), image]);
  }
  const rows = await db
    .select({
      caseStudyId: caseStudyBlocks.caseStudyId,
      position: caseStudyBlocks.position,
      type: caseStudyBlocks.type,
      props: caseStudyBlocks.props,
      imageId: caseStudyBlocks.imageId,
      imageDarkId: caseStudyBlocks.imageDarkId,
    })
    .from(caseStudyBlocks)
    .where(inArray(caseStudyBlocks.caseStudyId, caseStudyIds))
    .orderBy(asc(caseStudyBlocks.caseStudyId), asc(caseStudyBlocks.position));
  for (const { caseStudyId, position, ...block } of rows) {
    const list = blocks.get(caseStudyId) ?? [];
    const gallery = galleries.get(`${caseStudyId}/${String(position)}`) ?? [];
    list.push(fromStored({ ...block, gallery }));
    blocks.set(caseStudyId, list);
  }
  return blocks;
}

/** The case study rows with their blocks. */
async function withBlocks<T extends CaseStudyColumns>(
  db: Executor,
  rows: T[],
): Promise<(T & Pick<CaseStudyFields, "blocks">)[]> {
  const blocks = await loadBlocks(
    db,
    rows.map((row) => row.id),
  );
  return rows.map((row) => ({ ...row, blocks: blocks.get(row.id) ?? [] }));
}

/** The images the stored blocks show, each named by its field in the written blocks. */
function blockMedia(blocks: StoredBlock[]): MediaReference[] {
  const images = (
    prefix: string,
    { imageId, imageDarkId }: Omit<StoredBlock, "gallery" | "type" | "props">,
  ) => [
    { field: `${prefix}.imageId`, id: imageId, kind: "image" as const },
    { field: `${prefix}.imageDarkId`, id: imageDarkId, kind: "image" as const },
  ];
  return blocks.flatMap((block, index) => [
    ...images(`blocks.${String(index)}.props`, block),
    ...block.gallery.flatMap((row) =>
      images(`blocks.${String(index)}.props.items.${String(row.item)}`, row),
    ),
  ]);
}

/**
 * Replaces the blocks of a case study with the given list, in its order, after checking and
 * locking the media they show. Runs inside the caller's transaction.
 */
async function replaceBlocks(
  tx: Executor,
  caseStudyId: string,
  blocks: CaseStudyBlockRecord[],
): Promise<void> {
  const stored = blocks.map(toStored);
  await checkMediaReferences(tx, blockMedia(stored));
  await tx.delete(caseStudyBlocks).where(eq(caseStudyBlocks.caseStudyId, caseStudyId));
  if (stored.length === 0) return;
  await tx.insert(caseStudyBlocks).values(
    stored.map(({ type, props, imageId, imageDarkId }, position) => ({
      type,
      props,
      imageId,
      imageDarkId,
      caseStudyId,
      position,
    })),
  );
  const images = stored.flatMap(({ gallery }, blockPosition) =>
    gallery.map((row) => ({ ...row, caseStudyId, blockPosition })),
  );
  if (images.length > 0) await tx.insert(caseStudyGalleryImages).values(images);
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
  const loaded = await withBlocks(db, rows);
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
 * Blocks are written in the same transaction as their case study;  a block naming missing media
 * or a PDF rolls the write back as a `MediaReferenceFailure`.
 */
function ownedCaseStudies(db: Database, kind: OwnerKind) {
  const { column, key } = owners[kind];
  const ofOwner = (executor: Executor, slug: string) =>
    inArray(column, ownerIdOf(executor, kind, slug));
  return {
    async find(slug: string): Promise<CaseStudyRow | null> {
      const rows = await db.select(columns).from(caseStudies).where(ofOwner(db, slug));
      const [row] = await withBlocks(db, rows);
      return row ?? null;
    },
    create(
      slug: string,
      { blocks, ...fields }: CaseStudyFields,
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
          await replaceBlocks(tx, row.id, blocks);
          return { ok: true, row: { ...row, blocks } } as const;
        }),
      );
    },
    update(
      slug: string,
      { blocks, ...changes }: Partial<CaseStudyFields>,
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
          if (blocks !== undefined) await replaceBlocks(tx, row.id, blocks);
          const [stored] = await withBlocks(tx, [row]);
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
