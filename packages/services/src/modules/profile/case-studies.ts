import type {
  CaseStudy,
  CaseStudyFigure,
  CaseStudyUpdate,
  ExplorationCaseStudy,
} from "@sebela/contracts";
import type {
  CaseStudyFields,
  CaseStudyFigures,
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
 * The keys a body shows as figures: an inline image destination `![alt](figure:<key>)`, also in
 * angle brackets or followed by a title, and a reference definition `[label]: figure:<key>`. A
 * reference inside a code span counts too, so the check may refuse more than the page shows but
 * never lets an unknown key through in these forms.
 */
const figureReferences = [
  /\]\(\s*<?figure:([^)\s>]*)>?(?:\s[^)]*)?\)/g,
  /^ {0,3}\[[^\]]+\]:\s*<?figure:([^\s>]*)>?/gm,
];

/**
 * Refuses a body that shows a figure its case study does not have. The path names the body when
 * it was written, otherwise the figure list that dropped a shown key.
 */
function checkFigureReferences(
  body: string,
  figures: readonly CaseStudyFigure[],
  path: "body" | "figures",
): void {
  const keys = new Set(figures.map(({ key }) => key));
  const unknown = figureReferences
    .flatMap((pattern) => [...body.matchAll(pattern)])
    .map(([, key]) => key ?? "")
    .filter((key) => !keys.has(key));
  if (unknown.length === 0) return;
  const message = `The body shows the figure ${[...new Set(unknown)].join(", ")}, which the case study does not have; add it to the figures first.`;
  throw new DomainError("validation_failed", message, [{ path, message }]);
}

/** Checks an update's figure references against the stored case study merged with the changes. */
function checkUpdatedReferences(
  stored: { body: string; figures: readonly CaseStudyFigure[] },
  changes: CaseStudyUpdate,
): void {
  if (changes.body === undefined && changes.figures === undefined) return;
  checkFigureReferences(
    changes.body ?? stored.body,
    changes.figures ?? stored.figures,
    changes.body === undefined ? "figures" : "body",
  );
}

/** A stored case study in the contract shape; its project or exploration stays its slug. */
export function toCaseStudy(record: CaseStudyRecord): CaseStudy;
export function toCaseStudy(record: ExplorationCaseStudyRecord): ExplorationCaseStudy;
export function toCaseStudy(
  record: CaseStudyRecord | ExplorationCaseStudyRecord,
): CaseStudy | ExplorationCaseStudy {
  return {
    ...record,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

/**
 * The case studies, at most one per project or exploration and addressed by its slug, with their
 * figures. Persistence decides uniqueness, also of racing creates, on the stored project or
 * exploration reference, and judges the media a figure shows. The service refuses a body that
 * shows an unknown figure key; an update is judged against the stored case study merged with its
 * changes, read just before the write, so a racing update can still leave a dangling reference,
 * which readers skip.
 */
export function createCaseStudyService(persistence: ProfilePersistence): CaseStudyService {
  return {
    async getCaseStudy(project) {
      const record = await persistence.findCaseStudy(project);
      if (!record) throw missing(project);
      return toCaseStudy(record);
    },
    async createCaseStudy(project, input) {
      checkFigureReferences(input.body, input.figures, "body");
      const result = await persistence.createCaseStudy(project, input);
      if (result.ok) return toCaseStudy(result.caseStudy);
      if (isMediaRefusal(result)) throw mediaRefused(result);
      if (result.reason === "unknown_project") {
        throw new DomainError("not_found", `There is no project "${project}".`);
      }
      throw new DomainError("conflict", `The project "${project}" already has a case study.`);
    },
    async updateCaseStudy(project, changes) {
      const stored = await persistence.findCaseStudy(project);
      if (!stored) throw missing(project);
      checkUpdatedReferences(stored, changes);
      const result = await persistence.updateCaseStudy(
        project,
        definedChanges<CaseStudyFields & CaseStudyFigures>(changes),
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
      checkFigureReferences(input.body, input.figures, "body");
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
      const stored = await persistence.findExplorationCaseStudy(exploration);
      if (!stored) throw missingOfExploration(exploration);
      checkUpdatedReferences(stored, changes);
      const result = await persistence.updateExplorationCaseStudy(
        exploration,
        definedChanges<CaseStudyFields & CaseStudyFigures>(changes),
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
