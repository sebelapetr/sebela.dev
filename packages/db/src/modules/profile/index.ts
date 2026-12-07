import type { Database } from "../../database.js";
import {
  createCaseStudyPersistence,
  createExplorationCaseStudyPersistence,
} from "./case-studies.js";
import { createCatalogPersistence } from "./catalogs.js";
import { createCurrentFocusPersistence } from "./current-focus.js";
import { createEducationPersistence } from "./education.js";
import { createExperiencePersistence } from "./experiences.js";
import { createExplorationPersistence } from "./explorations.js";
import { createCvPersistence, type CvPersistence } from "./cv.js";
import { createMediaPersistence } from "./media.js";
import { createOrganizationPersistence } from "./organizations.js";
import { createProjectPersistence } from "./projects.js";
import { createPersonPersistence, type PersonPersistence } from "./person.js";
import { createServicePersistence } from "./services.js";
import { createTestimonialPersistence } from "./testimonials.js";
import type {
  CaseStudyPersistence,
  CatalogPersistence,
  CurrentFocusPersistence,
  EducationPersistence,
  ExperiencePersistence,
  ExplorationCaseStudyPersistence,
  ExplorationPersistence,
  MediaPersistence,
  OrganizationPersistence,
  ProjectPersistence,
  ServicePersistence,
  TestimonialPersistence,
} from "./types.js";

export type {
  CaseStudyBlockRecord,
  CaseStudyFields,
  CaseStudyPersistence,
  CaseStudyRecord,
  CatalogPersistence,
  CurrentFocusFields,
  CurrentFocusPersistence,
  CurrentFocusProjectRecord,
  CurrentFocusRecord,
  CurrentFocusRelations,
  CurrentFocusWriteFailure,
  CreateCaseStudyResult,
  CreateCurrentFocusResult,
  CreateEducationResult,
  CreateOrganizationResult,
  CreateProjectResult,
  CreateServiceResult,
  CreateTechnologyResult,
  CreateTestimonialResult,
  CreateExperienceResult,
  CreateExplorationCaseStudyResult,
  CreateExplorationResult,
  CreateTopicResult,
  DeleteCaseStudyResult,
  DeleteCurrentFocusResult,
  DeleteEducationResult,
  DeleteExperienceResult,
  DeleteExplorationResult,
  DeleteOrganizationResult,
  DeleteProjectResult,
  DeleteServiceResult,
  DeleteTechnologyResult,
  DeleteTestimonialResult,
  DeleteTopicResult,
  EducationFields,
  EducationKind,
  EducationMedia,
  EducationPersistence,
  EducationRecord,
  EducationWriteFailure,
  ExperienceFields,
  ExperienceKind,
  ExperiencePersistence,
  ExperienceRecord,
  ExperienceRelations,
  ExperienceWriteFailure,
  ExplorationCaseStudyPersistence,
  ExplorationCaseStudyRecord,
  ExplorationFields,
  ExplorationCard,
  ExplorationHomepage,
  ExplorationMedia,
  ExplorationPersistence,
  ExplorationRecord,
  ExplorationRelations,
  ExplorationStatus,
  ExplorationWriteFailure,
  DeleteMediaResult,
  MediaFields,
  MediaPersistence,
  MediaRecord,
  MediaReferenceFailure,
  MediaType,
  OrganizationFields,
  OrganizationMedia,
  OrganizationPersistence,
  OrganizationRecord,
  ProjectFields,
  ProjectLinkRecord,
  ProjectMedia,
  ProjectCard,
  ProjectHomepageCardRecord,
  HomepageCardFactRecord,
  HomepageCardLinkRecord,
  HomepageCardRecord,
  HomepageOrder,
  ProjectPersistence,
  ProjectRecord,
  ProjectRelations,
  ProjectWriteFailure,
  ServiceEvidence,
  ServiceEvidenceRecord,
  ServiceFields,
  ServicePersistence,
  ServiceRecord,
  ServiceWriteFailure,
  TechnologyFields,
  TechnologyGroup,
  TechnologyRecord,
  TechnologyTier,
  TestimonialFields,
  TestimonialMedia,
  TestimonialPersistence,
  TestimonialRecord,
  TestimonialRelations,
  TestimonialWriteFailure,
  TopicFields,
  TopicGroup,
  TopicRecord,
  UpdateCaseStudyResult,
  UpdateCurrentFocusResult,
  UpdateEducationResult,
  UpdateExperienceResult,
  UpdateExplorationCaseStudyResult,
  UpdateExplorationResult,
  UpdateOrganizationResult,
  UpdateProjectResult,
  UpdateServiceResult,
  UpdateTechnologyResult,
  UpdateTestimonialResult,
} from "./types.js";
export type { CvPersistence, CvRecord } from "./cv.js";
export type {
  CollaborationStepRecord,
  FocusAreaRecord,
  CreatePersonResult,
  PersonFields,
  AssistantEvidenceItemRecord,
  AssistantEvidenceRecord,
  PersonLinkRecord,
  PersonMedia,
  PersonPersistence,
  PersonRecord,
  PersonSettings,
  UpdatePersonResult,
} from "./person.js";

// For persistence modules that link their records to the shared topic catalog: the table their
// foreign keys reference, its record columns and the locked slug lookup that refuses repeated and
// unknown topics by throwing `WriteRefused` inside the caller's transaction.
export { topicColumns } from "./catalogs.js";
export { type Executor, topicIds, WriteRefused } from "./relations.js";
export { media, topics } from "./schema.js";
// For persistence modules that refer to uploaded media: its record columns, the locked check that
// refuses unknown or unsuitable media by throwing `WriteRefused`, and the wrapper that turns such a
// refusal into the write's failure.
export {
  checkMediaReferences,
  type MediaKind,
  mediaColumns,
  type MediaReference,
  refusingMedia,
} from "./media.js";

/** Persistence operations of the profile domain. */
export interface ProfilePersistence
  extends
    CatalogPersistence,
    OrganizationPersistence,
    ExperiencePersistence,
    ExplorationPersistence,
    ProjectPersistence,
    CaseStudyPersistence,
    ExplorationCaseStudyPersistence,
    ServicePersistence,
    EducationPersistence,
    TestimonialPersistence,
    CurrentFocusPersistence,
    MediaPersistence,
    PersonPersistence,
    CvPersistence {}

/** Every profile persistence operation over one database connection. */
export function createProfilePersistence(db: Database): ProfilePersistence {
  return {
    ...createCatalogPersistence(db),
    ...createOrganizationPersistence(db),
    ...createExperiencePersistence(db),
    ...createExplorationPersistence(db),
    ...createProjectPersistence(db),
    ...createCaseStudyPersistence(db),
    ...createExplorationCaseStudyPersistence(db),
    ...createServicePersistence(db),
    ...createEducationPersistence(db),
    ...createTestimonialPersistence(db),
    ...createCurrentFocusPersistence(db),
    ...createMediaPersistence(db),
    ...createPersonPersistence(db),
    ...createCvPersistence(db),
  };
}
