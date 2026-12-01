import {
  ContentBlockSchema,
  ContentBlocksSchema,
  type CaseStudy,
  type ContentBlock,
  type ExplorationCaseStudy,
} from "@sebela/contracts";
import type {
  CaseStudyBlockRecord,
  CaseStudyFields,
  CaseStudyRecord,
  ExplorationCaseStudyRecord,
  ProfilePersistence,
} from "@sebela/db";

import { DomainError } from "../../errors.js";
import { definedChanges } from "./changes.js";
import { isMediaRefusal, mediaRefused } from "./media-references.js";
import type { CaseStudyService } from "./types.js";

const missing = (project: string) =>
  new DomainError("not_found", `The project "${project}" has no case study.`);

const missingOfExploration = (exploration: string) =>
  new DomainError("not_found", `The exploration "${exploration}" has no case study.`);

/**
 * Refuses blocks the contract does not accept: an unknown type, a missing, invalid or unknown
 * prop, or an empty or too long list. Every offending field is named `blocks.<index>.props.<prop>`
 * (or `blocks` for the list), so nothing reaches persistence that a reader could not render.
 */
function checkBlocks(blocks: unknown): void {
  const result = ContentBlocksSchema.safeParse(blocks);
  if (result.success) return;
  const fields = result.error.issues.map((issue) => ({
    path: ["blocks", ...issue.path.map(String)].join("."),
    message: issue.message,
  }));
  throw new DomainError("validation_failed", "The blocks are not valid.", fields);
}

/**
 * The stored blocks the contract accepts, in order. A block written before a block type or prop
 * was retired or tightened is left out rather than failing the whole case study.
 */
function readableBlocks(blocks: readonly CaseStudyBlockRecord[]): ContentBlock[] {
  return blocks.flatMap((block) => {
    const parsed = ContentBlockSchema.safeParse(block);
    return parsed.success ? [parsed.data] : [];
  });
}

/** A stored case study in the contract shape; its project or exploration stays its slug. */
export function toCaseStudy(record: CaseStudyRecord): CaseStudy;
export function toCaseStudy(record: ExplorationCaseStudyRecord): ExplorationCaseStudy;
export function toCaseStudy(
  record: CaseStudyRecord | ExplorationCaseStudyRecord,
): CaseStudy | ExplorationCaseStudy {
  return {
    ...record,
    blocks: readableBlocks(record.blocks),
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

/**
 * The case studies, at most one per project or exploration and addressed by its slug, composed of
 * typed blocks. The service refuses blocks the contract does not accept before anything is
 * written; persistence decides uniqueness, also of racing creates, on the stored project or
 * exploration reference, and judges the media a figure block shows.
 */
export function createCaseStudyService(persistence: ProfilePersistence): CaseStudyService {
  return {
    async getCaseStudy(project) {
      const record = await persistence.findCaseStudy(project);
      if (!record) throw missing(project);
      return toCaseStudy(record);
    },
    async createCaseStudy(project, input) {
      checkBlocks(input.blocks);
      const result = await persistence.createCaseStudy(project, input);
      if (result.ok) return toCaseStudy(result.caseStudy);
      if (isMediaRefusal(result)) throw mediaRefused(result);
      if (result.reason === "unknown_project") {
        throw new DomainError("not_found", `There is no project "${project}".`);
      }
      throw new DomainError("conflict", `The project "${project}" already has a case study.`);
    },
    async updateCaseStudy(project, changes) {
      if (changes.blocks !== undefined) checkBlocks(changes.blocks);
      const result = await persistence.updateCaseStudy(
        project,
        definedChanges<CaseStudyFields>(changes),
      );
      if (result.ok) return toCaseStudy(result.caseStudy);
      if (isMediaRefusal(result)) throw mediaRefused(result);
      throw missing(project);
    },
    async deleteCaseStudy(project) {
      const result = await persistence.deleteCaseStudy(project);
      if (!result.ok) throw missing(project);
    },
    async getExplorationCaseStudy(exploration) {
      const record = await persistence.findExplorationCaseStudy(exploration);
      if (!record) throw missingOfExploration(exploration);
      return toCaseStudy(record);
    },
    async createExplorationCaseStudy(exploration, input) {
      checkBlocks(input.blocks);
      const result = await persistence.createExplorationCaseStudy(exploration, input);
      if (result.ok) return toCaseStudy(result.caseStudy);
      if (isMediaRefusal(result)) throw mediaRefused(result);
      if (result.reason === "unknown_exploration") {
        throw new DomainError("not_found", `There is no exploration "${exploration}".`);
      }
      throw new DomainError(
        "conflict",
        `The exploration "${exploration}" already has a case study.`,
      );
    },
    async updateExplorationCaseStudy(exploration, changes) {
      if (changes.blocks !== undefined) checkBlocks(changes.blocks);
      const result = await persistence.updateExplorationCaseStudy(
        exploration,
        definedChanges<CaseStudyFields>(changes),
      );
      if (result.ok) return toCaseStudy(result.caseStudy);
      if (isMediaRefusal(result)) throw mediaRefused(result);
      throw missingOfExploration(exploration);
    },
    async deleteExplorationCaseStudy(exploration) {
      const result = await persistence.deleteExplorationCaseStudy(exploration);
      if (!result.ok) throw missingOfExploration(exploration);
    },
  };
}
