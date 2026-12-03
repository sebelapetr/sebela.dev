import { asc, eq, inArray, type SQL } from "drizzle-orm";

import type { Database } from "../../database.js";
import { loadExplorationCaseStudies } from "./case-studies.js";
import { technologyColumns, topicColumns } from "./catalogs.js";
import { breaksCheck, isStillReferenced } from "./database-errors.js";
import { checkMediaReferences, type MediaReference } from "./media.js";
import { type Executor, now, technologyIds, topicIds, WriteRefused } from "./relations.js";
import {
  EXPLORATION_DESIGNED_NOT_SELECTED,
  explorations,
  explorationTechnologies,
  explorationTopics,
  technologies,
  topics,
} from "./schema.js";
import type {
  ExplorationFields,
  ExplorationCard,
  ExplorationHomepage,
  ExplorationMedia,
  ExplorationPersistence,
  ExplorationRecord,
  ExplorationRelations,
  ExplorationWriteFailure,
  TechnologyRecord,
  TopicRecord,
} from "./types.js";

const explorationColumns = {
  id: explorations.id,
  slug: explorations.slug,
  name: explorations.name,
  summary: explorations.summary,
  status: explorations.status,
  concepts: explorations.concepts,
  startedOn: explorations.startedOn,
  endedOn: explorations.endedOn,
  position: explorations.position,
  selectedForHomepage: explorations.selectedForHomepage,
  homepagePosition: explorations.homepagePosition,
  coverId: explorations.coverId,
  coverDarkId: explorations.coverDarkId,
  homepageCard: explorations.homepageCard,
  createdAt: explorations.createdAt,
  updatedAt: explorations.updatedAt,
};

const PERIOD_CHECK = "explorations_period_is_ordered";

/** Groups link rows by their exploration, keeping the order of the rows. */
function byExploration<T>(rows: { explorationId: string; target: T }[]): Map<string, T[]> {
  const grouped = new Map<string, T[]>();
  for (const { explorationId, target } of rows) {
    grouped.set(explorationId, [...(grouped.get(explorationId) ?? []), target]);
  }
  return grouped;
}

/** The explorations by position, then slug, with their technologies and topics in link order. */
export async function loadExplorations(
  db: Executor,
  where: SQL | undefined,
): Promise<ExplorationRecord[]> {
  const rows = await db
    .select(explorationColumns)
    .from(explorations)
    .where(where)
    .orderBy(asc(explorations.position), asc(explorations.slug));
  if (rows.length === 0) return [];
  const ids = rows.map((row) => row.id);

  const technologyLinks = await db
    .select({ explorationId: explorationTechnologies.explorationId, target: technologyColumns })
    .from(explorationTechnologies)
    .innerJoin(technologies, eq(explorationTechnologies.technologyId, technologies.id))
    .where(inArray(explorationTechnologies.explorationId, ids))
    .orderBy(asc(explorationTechnologies.explorationId), asc(explorationTechnologies.position));
  const topicLinks = await db
    .select({ explorationId: explorationTopics.explorationId, target: topicColumns })
    .from(explorationTopics)
    .innerJoin(topics, eq(explorationTopics.topicId, topics.id))
    .where(inArray(explorationTopics.explorationId, ids))
    .orderBy(asc(explorationTopics.explorationId), asc(explorationTopics.position));

  const caseStudies = await loadExplorationCaseStudies(db, ids);

  const linkedTechnologies = byExploration<TechnologyRecord>(technologyLinks);
  const linkedTopics = byExploration<TopicRecord>(topicLinks);
  return rows.map((row) => ({
    ...row,
    technologies: linkedTechnologies.get(row.id) ?? [],
    topics: linkedTopics.get(row.id) ?? [],
    caseStudy: caseStudies.get(row.id) ?? null,
  }));
}

async function loadExploration(db: Executor, id: string): Promise<ExplorationRecord> {
  const [record] = await loadExplorations(db, eq(explorations.id, id));
  if (!record) throw new Error("The written exploration is missing.");
  return record;
}

/** Both covers must be images. */
const covers = (fields: Partial<ExplorationMedia>): MediaReference[] => [
  { field: "coverId", id: fields.coverId, kind: "image" },
  { field: "coverDarkId", id: fields.coverDarkId, kind: "image" },
];

/** Replaces the technology links of the exploration with the given slugs in their order. */
async function linkTechnologies(tx: Executor, explorationId: string, slugs: string[]) {
  const ids = await technologyIds(tx, slugs);
  await tx
    .delete(explorationTechnologies)
    .where(eq(explorationTechnologies.explorationId, explorationId));
  if (ids.length === 0) return;
  await tx
    .insert(explorationTechnologies)
    .values(ids.map((technologyId, position) => ({ explorationId, technologyId, position })));
}

/** Replaces the topic links of the exploration with the given slugs in their order. */
async function linkTopics(tx: Executor, explorationId: string, slugs: string[]) {
  const ids = await topicIds(tx, slugs);
  await tx.delete(explorationTopics).where(eq(explorationTopics.explorationId, explorationId));
  if (ids.length === 0) return;
  await tx
    .insert(explorationTopics)
    .values(ids.map((topicId, position) => ({ explorationId, topicId, position })));
}

/**
 * Runs a write; a refusal, a broken period or a selected `designed` exploration rolls it back and
 * becomes its failure.
 */
async function refusable<T>(write: () => Promise<T>): Promise<T | ExplorationWriteFailure> {
  try {
    return await write();
  } catch (error) {
    // Every refusal thrown by the exploration writes is an `ExplorationWriteFailure`.
    if (error instanceof WriteRefused) return error.failure as ExplorationWriteFailure;
    if (breaksCheck(error, PERIOD_CHECK)) return { ok: false, reason: "invalid_period" };
    if (breaksCheck(error, EXPLORATION_DESIGNED_NOT_SELECTED)) {
      return { ok: false, reason: "designed_selected" };
    }
    throw error;
  }
}

type ExplorationScalars = ExplorationFields &
  ExplorationHomepage &
  ExplorationMedia &
  ExplorationCard;

/** Scalar changes without the relations, which are written separately. */
function scalarChanges(
  changes: Partial<ExplorationScalars & ExplorationRelations>,
): Partial<ExplorationScalars> {
  const fields: Partial<ExplorationScalars & ExplorationRelations> = { ...changes };
  delete fields.technologies;
  delete fields.topics;
  return fields;
}

/**
 * The explorations and their ordered technology and topic links. Every write runs in one
 * transaction, so an exploration and its links are stored completely or not at all. Slugs are
 * unique in the database, the status is an enum, and the period rule and the rule that a `designed`
 * exploration is never selected for the homepage are check constraints. An update
 * locks its exploration so concurrent replacements of the links serialize, and the links cascade
 * only with their exploration. An exploration refers to no experience and no project; a service
 * that names it as evidence keeps it from being deleted.
 */
export function createExplorationPersistence(db: Database): ExplorationPersistence {
  return {
    listExplorations() {
      return loadExplorations(db, undefined);
    },
    async findExploration(slug) {
      const [record] = await loadExplorations(db, eq(explorations.slug, slug));
      return record ?? null;
    },
    createExploration({ technologies: technologySlugs, topics: topicSlugs, ...fields }) {
      return refusable(() =>
        db.transaction(async (tx) => {
          await checkMediaReferences(tx, covers(fields));
          const [row] = await tx
            .insert(explorations)
            .values(fields)
            .onConflictDoNothing({ target: explorations.slug })
            .returning({ id: explorations.id });
          if (!row) return { ok: false, reason: "conflict" } as const;
          await linkTechnologies(tx, row.id, technologySlugs);
          await linkTopics(tx, row.id, topicSlugs);
          return { ok: true, exploration: await loadExploration(tx, row.id) } as const;
        }),
      );
    },
    updateExploration(slug, changes) {
      return refusable(() =>
        db.transaction(async (tx) => {
          const [current] = await tx
            .select({ id: explorations.id })
            .from(explorations)
            .where(eq(explorations.slug, slug))
            .for("update");
          if (!current) return { ok: false, reason: "not_found" } as const;
          await checkMediaReferences(tx, covers(changes));

          await tx
            .update(explorations)
            .set({ ...scalarChanges(changes), updatedAt: now })
            .where(eq(explorations.id, current.id));
          if (changes.technologies !== undefined) {
            await linkTechnologies(tx, current.id, changes.technologies);
          }
          if (changes.topics !== undefined) {
            await linkTopics(tx, current.id, changes.topics);
          }
          return { ok: true, exploration: await loadExploration(tx, current.id) } as const;
        }),
      );
    },
    async deleteExploration(slug) {
      try {
        const rows = await db
          .delete(explorations)
          .where(eq(explorations.slug, slug))
          .returning({ id: explorations.id });
        return rows.length > 0 ? { ok: true } : { ok: false, reason: "not_found" };
      } catch (error) {
        if (isStillReferenced(error)) return { ok: false, reason: "referenced" };
        throw error;
      }
    },
  };
}
