import createClient, { type Client, type Middleware } from "openapi-fetch";

import document from "./generated/openapi.json" with { type: "json" };
import type { components, paths } from "./generated/schema.js";

type Schemas = components["schemas"];

export type Person = Schemas["Person"];
export type PersonCreate = Schemas["PersonCreate"];
export type PersonUpdate = Schemas["PersonUpdate"];
export type PersonLink = Schemas["PersonLink"];
export type Technology = Schemas["Technology"];
export type TechnologyList = Schemas["TechnologyList"];
export type TechnologyCreate = Schemas["TechnologyCreate"];
export type TechnologyUpdate = Schemas["TechnologyUpdate"];
export type Topic = Schemas["Topic"];
export type TopicList = Schemas["TopicList"];
export type TopicCreate = Schemas["TopicCreate"];
export type TopicUpdate = Schemas["TopicUpdate"];
export type Organization = Schemas["Organization"];
export type OrganizationList = Schemas["OrganizationList"];
export type OrganizationCreate = Schemas["OrganizationCreate"];
export type OrganizationUpdate = Schemas["OrganizationUpdate"];
export type Experience = Schemas["Experience"];
export type ExperienceList = Schemas["ExperienceList"];
export type ExperienceCreate = Schemas["ExperienceCreate"];
export type ExperienceUpdate = Schemas["ExperienceUpdate"];
export type Project = Schemas["Project"];
export type ProjectList = Schemas["ProjectList"];
export type ProjectCreate = Schemas["ProjectCreate"];
export type ProjectUpdate = Schemas["ProjectUpdate"];
export type ProjectLink = Schemas["ProjectLink"];
export type CaseStudy = Schemas["CaseStudy"];
export type CaseStudyCreate = Schemas["CaseStudyCreate"];
export type CaseStudyUpdate = Schemas["CaseStudyUpdate"];
export type ExplorationCaseStudy = Schemas["ExplorationCaseStudy"];
export type Exploration = Schemas["Exploration"];
export type ExplorationList = Schemas["ExplorationList"];
export type ExplorationCreate = Schemas["ExplorationCreate"];
export type ExplorationUpdate = Schemas["ExplorationUpdate"];
export type ExplorationStatus = Exploration["status"];
export type Education = Schemas["Education"];
export type EducationList = Schemas["EducationList"];
export type EducationCreate = Schemas["EducationCreate"];
export type EducationUpdate = Schemas["EducationUpdate"];
export type EducationKind = Education["kind"];
export type Testimonial = Schemas["Testimonial"];
export type TestimonialList = Schemas["TestimonialList"];
export type TestimonialCreate = Schemas["TestimonialCreate"];
export type TestimonialUpdate = Schemas["TestimonialUpdate"];
export type CurrentFocus = Schemas["CurrentFocus"];
export type CurrentFocusList = Schemas["CurrentFocusList"];
export type CurrentFocusProject = Schemas["CurrentFocusProject"];
export type CurrentFocusCreate = Schemas["CurrentFocusCreate"];
export type CurrentFocusUpdate = Schemas["CurrentFocusUpdate"];
export type Service = Schemas["Service"];
export type ServiceList = Schemas["ServiceList"];
export type ServiceCreate = Schemas["ServiceCreate"];
export type ServiceUpdate = Schemas["ServiceUpdate"];
export type ServiceEvidence = Schemas["ServiceEvidence"];
export type ServiceEvidenceInput = Schemas["ServiceEvidenceInput"];
export type ServiceEvidenceKind = ServiceEvidence["kind"];
export type Media = Schemas["Media"];
export type MediaList = Schemas["MediaList"];
export type MediaUpload = Schemas["MediaUpload"];
export type MediaUpdate = Schemas["MediaUpdate"];
export type MediaType = Media["mediaType"];
export type Cv = Schemas["Cv"];
export type CvExploration = Schemas["CvExploration"];
export type Roadmap = Schemas["Roadmap"];
export type RoadmapSummary = Schemas["RoadmapSummary"];
export type RoadmapProgress = Schemas["RoadmapProgress"];
export type RoadmapTreeArea = Schemas["RoadmapTreeArea"];
export type RoadmapTreeModule = Schemas["RoadmapTreeModule"];
export type RoadmapTreeResource = Schemas["RoadmapTreeResource"];
export type RoadmapAreaDetail = Schemas["RoadmapAreaDetail"];
export type RoadmapModuleDetail = Schemas["RoadmapModuleDetail"];
export type RoadmapCurrent = Schemas["RoadmapCurrent"];
export type RoadmapCurrentArea = Schemas["RoadmapCurrentArea"];
export type RoadmapCurrentModule = Schemas["RoadmapCurrentModule"];
export type RoadmapArea = Schemas["RoadmapArea"];
export type RoadmapAreaCreate = Schemas["RoadmapAreaCreate"];
export type RoadmapAreaUpdate = Schemas["RoadmapAreaUpdate"];
export type RoadmapModule = Schemas["RoadmapModule"];
export type RoadmapModuleCreate = Schemas["RoadmapModuleCreate"];
export type RoadmapModuleUpdate = Schemas["RoadmapModuleUpdate"];
export type RoadmapResource = Schemas["RoadmapResource"];
export type RoadmapResourceCreate = Schemas["RoadmapResourceCreate"];
export type RoadmapResourceUpdate = Schemas["RoadmapResourceUpdate"];
export type RoadmapResourceType = RoadmapResource["type"];
export type RoadmapResourceStatus = RoadmapResource["status"];
export type RoadmapDerivedStatus = RoadmapProgress["status"];
export type RoadmapBook = Schemas["RoadmapBook"];
export type RoadmapBookList = Schemas["RoadmapBookList"];
export type RoadmapBookCreate = Schemas["RoadmapBookCreate"];
export type RoadmapBookUpdate = Schemas["RoadmapBookUpdate"];
export type RoadmapBookResource = Schemas["RoadmapBookResource"];
export type RoadmapBookStatus = RoadmapBook["status"];
export type RoadmapEvent = Schemas["RoadmapEvent"];
export type RoadmapEventList = Schemas["RoadmapEventList"];
export type RoadmapEventCreate = Schemas["RoadmapEventCreate"];
export type RoadmapEventUpdate = Schemas["RoadmapEventUpdate"];
export type RoadmapEventKind = RoadmapEvent["kind"];
export type RoadmapProjectIdea = Schemas["RoadmapProjectIdea"];
export type RoadmapProjectIdeaList = Schemas["RoadmapProjectIdeaList"];
export type RoadmapProjectIdeaCreate = Schemas["RoadmapProjectIdeaCreate"];
export type RoadmapProjectIdeaUpdate = Schemas["RoadmapProjectIdeaUpdate"];
export type RoadmapFollowedSource = Schemas["RoadmapFollowedSource"];
export type RoadmapFollowedSourceList = Schemas["RoadmapFollowedSourceList"];
export type RoadmapFollowedSourceCreate = Schemas["RoadmapFollowedSourceCreate"];
export type RoadmapFollowedSourceUpdate = Schemas["RoadmapFollowedSourceUpdate"];
export type RoadmapGlossaryTerm = Schemas["RoadmapGlossaryTerm"];
export type RoadmapGlossaryTermList = Schemas["RoadmapGlossaryTermList"];
export type RoadmapGlossaryTermCreate = Schemas["RoadmapGlossaryTermCreate"];
export type RoadmapGlossaryTermUpdate = Schemas["RoadmapGlossaryTermUpdate"];
export type Page = Schemas["Page"];
export type PageList = Schemas["PageList"];
export type PageCreate = Schemas["PageCreate"];
export type PageUpdate = Schemas["PageUpdate"];
export type Diary = Schemas["Diary"];
export type DiaryDay = Schemas["DiaryDay"];
export type DiaryResource = Schemas["DiaryResource"];
export type DiaryEvent = Schemas["DiaryEvent"];
export type DiaryNotesWrite = Schemas["DiaryNotesWrite"];
export type TimeEntry = Schemas["TimeEntry"];
export type RoadmapSessionCreate = Schemas["RoadmapSessionCreate"];
export type TimeEntryCreate = Schemas["TimeEntryCreate"];
export type TimeEntryUpdate = Schemas["TimeEntryUpdate"];
export type TimeEntryWrite = Schemas["TimeEntryWrite"];
export type RoadmapStatistics = Schemas["RoadmapStatistics"];
export type LearningTimeTotals = Schemas["LearningTimeTotals"];
export type LearningTimeDay = Schemas["LearningTimeDay"];
export type LearningTimeWeek = Schemas["LearningTimeWeek"];
export type LearningTimeMonth = Schemas["LearningTimeMonth"];
export type LearningTimeArea = Schemas["LearningTimeArea"];
export type LearningTimeModule = Schemas["LearningTimeModule"];
export type LearningTimeResource = Schemas["LearningTimeResource"];
export type LearningTimeResourceCategory = LearningTimeResource["category"];
export type LearningTimeEvent = Schemas["LearningTimeEvent"];
export type Health = Schemas["Health"];
export type AuthenticationCheck = Schemas["AuthenticationCheck"];
export type RecentChanges = Schemas["RecentChanges"];
export type AuditChange = Schemas["AuditChange"];
export type AuditEntity = AuditChange["entity"];
export type AuditAction = AuditChange["action"];
export type ChatConversation = Schemas["ChatConversation"];
export type ChatMessage = Schemas["ChatMessage"];
export type ChatUserMessage = Schemas["ChatUserMessage"];
export type ChatAssistantMessage = Schemas["ChatAssistantMessage"];
export type ChatMessageSubmission = Schemas["ChatMessageSubmission"];
export type ChatOperation = Schemas["ChatOperation"];
export type ChatOperationStatus = ChatOperation["status"];
export type ChatRetrySubmission = Schemas["ChatRetrySubmission"];
export type ChatConversationClear = Schemas["ChatConversationClear"];
export type ChatConversationCleared = Schemas["ChatConversationCleared"];
/** The read side of the answer's typed parts; the AI service's result is not a website DTO. */
export type ChatBlock = Schemas["ChatBlockOutput"];
export type ChatSource = Schemas["ChatSourceOutput"];
export type ChatRelatedLink = Schemas["ChatRelatedLinkOutput"];
export type ChatContactLink = Schemas["ChatContactLinkOutput"];
export type ErrorResponse = Schemas["ErrorResponse"];
export type ErrorField = Schemas["ErrorField"];
export type ErrorCode = ErrorResponse["error"]["code"];

/** The client of every documented operation, typed by the API's OpenAPI document. */
export type ApiClient = Client<paths>;

/** The documented routes that have `method`, such as `"/v1/projects/{slug}"` for `"patch"`. */
export type ApiRoute<Method extends "get" | "post" | "patch" | "delete"> = {
  [Route in keyof paths]: [NonNullable<paths[Route][Method]>] extends [never] ? never : Route;
}[keyof paths];

export interface ApiClientOptions {
  /** The API's base address, from the consumer's environment. */
  readonly baseUrl: string;
  /** Server-side only. Sent as a bearer token to operations whose contract requires it. */
  readonly apiKey?: string;
  /** A `fetch` implementation; the global one by default. */
  readonly fetch?: (request: Request) => Promise<Response>;
}

/** What the client reads from the committed document: each operation's security requirement. */
interface DocumentedSecurity {
  readonly paths: Readonly<
    Record<
      string,
      Readonly<Record<string, { readonly security?: readonly Readonly<object>[] } | undefined>>
    >
  >;
}

const documented: DocumentedSecurity = document;

/**
 * Whether the contract requires the API key (`bearerAuth`) for the operation at `schemaPath` and
 * `method`. Another scheme, such as the AI service's `controlToken`, never receives the key.
 * The API declares security per operation and none at the document level (`apps/api/src/openapi.ts`),
 * so a document-level `security` is not consulted; if the API ever adds one, extend this lookup
 * and the consumer contract tests together.
 */
function requiresKey(schemaPath: string, method: string): boolean {
  const security = documented.paths[schemaPath]?.[method.toLowerCase()]?.security;
  return security?.some((requirement) => "bearerAuth" in requirement) ?? false;
}

/**
 * A client of the API for one base address and, server-side, one API key.
 *
 * Every call returns `{ data, error, response }`: `data` is the documented success body, `error`
 * the common `ErrorResponse` of a documented failure, and `response` carries the status and
 * headers such as `Retry-After`. Calls do not throw for HTTP failures; a network failure rejects.
 * The key is attached as `Authorization: Bearer` only to operations whose OpenAPI security
 * requires it, so public reads never carry it. Each client keeps its own key; there is no
 * global state.
 */
export function createApiClient(options: ApiClientOptions): ApiClient {
  const client = createClient<paths>({
    baseUrl: options.baseUrl,
    ...(options.fetch ? { fetch: options.fetch } : {}),
  });
  const { apiKey } = options;
  if (apiKey !== undefined) {
    const bearer: Middleware = {
      onRequest({ request, schemaPath }) {
        if (requiresKey(schemaPath, request.method)) {
          request.headers.set("Authorization", `Bearer ${apiKey}`);
        }
        return request;
      },
    };
    client.use(bearer);
  }
  return client;
}
