/**
 * The fixed entity-to-operation registry of the content module (private to it). Each content
 * entity names the generated API routes it may use, the shared contract that checks a write's
 * fields before it is sent, how its records are identified and which other records its fields
 * refer to. Nothing outside this table can be reached: there is no path, query or operator a
 * caller can choose. Authentication, the audit store, conversations and knowledge staging are not
 * content and never appear here.
 *
 * The routes are typed against the generated API client's routes, so a route that does not exist
 * with that method fails the typecheck.
 */
import type { ApiRoute } from "@sebela/api-client";
import {
  contentBlocksMaxCount,
  contentBlockTypes,
  contentBlocksMaxLength,
  CaseStudyCreateSchema,
  CaseStudyUpdateSchema,
  CurrentFocusCreateSchema,
  CurrentFocusUpdateSchema,
  DiaryDateSchema,
  DiaryNotesWriteSchema,
  EducationCreateSchema,
  EducationUpdateSchema,
  ExperienceCreateSchema,
  ExperienceUpdateSchema,
  ExplorationCreateSchema,
  ExplorationUpdateSchema,
  MediaIdParamsSchema,
  MediaUpdateSchema,
  OrganizationCreateSchema,
  OrganizationUpdateSchema,
  PageCreateSchema,
  PageUpdateSchema,
  PersonCreateSchema,
  PersonUpdateSchema,
  ProjectCreateSchema,
  ProjectUpdateSchema,
  RoadmapAreaCreateSchema,
  RoadmapAreaUpdateSchema,
  RoadmapBookCreateSchema,
  RoadmapBookUpdateSchema,
  RoadmapEventCreateSchema,
  RoadmapEventUpdateSchema,
  RoadmapFollowedSourceCreateSchema,
  RoadmapFollowedSourceUpdateSchema,
  RoadmapGlossaryTermCreateSchema,
  RoadmapGlossaryTermUpdateSchema,
  RoadmapModuleCreateSchema,
  RoadmapModuleUpdateSchema,
  RoadmapProjectIdeaCreateSchema,
  RoadmapProjectIdeaUpdateSchema,
  RoadmapResourceCreateSchema,
  RoadmapResourceUpdateSchema,
  ServiceCreateSchema,
  ServiceUpdateSchema,
  SlugParamsSchema,
  TechnologyCreateSchema,
  TechnologyUpdateSchema,
  TestimonialCreateSchema,
  TestimonialUpdateSchema,
  TimeEntryCreateSchema,
  TimeEntryIdParamsSchema,
  TimeEntryUpdateSchema,
  TopicCreateSchema,
  TopicUpdateSchema,
} from "@sebela/contracts";
import type { z } from "zod";

/** The content entities, named as the API's audit names them. */
export const ENTITIES = [
  "person",
  "technology",
  "topic",
  "organization",
  "experience",
  "project",
  "case-study",
  "testimonial",
  "exploration",
  "exploration-case-study",
  "service",
  "education",
  "current-focus",
  "roadmap-area",
  "roadmap-module",
  "roadmap-resource",
  "roadmap-book",
  "roadmap-event",
  "roadmap-project-idea",
  "roadmap-followed-source",
  "roadmap-glossary-term",
  "roadmap-diary",
  "roadmap-time-entry",
  "media",
  "page",
] as const;

export type Entity = (typeof ENTITIES)[number];
export type Operation = "list" | "get" | "create" | "update" | "delete";
export const OPERATIONS: readonly Operation[] = ["list", "get", "create", "update", "delete"];

type GetRoute = ApiRoute<"get">;
type PostRoute = ApiRoute<"post">;
type PatchRoute = ApiRoute<"patch">;
type DeleteRoute = ApiRoute<"delete">;

/** How a record is named in a tool call: not at all (the one person), or by a checked `id`. */
export interface RecordId {
  /** The route parameter the `id` fills. */
  readonly param: "slug" | "id" | "date";
  /** What a valid `id` is, for the caller. */
  readonly description: string;
  readonly schema: z.ZodType<string>;
}

export interface Relationship {
  readonly field: string;
  readonly target: Entity;
  readonly rule: string;
}

export interface EntityDefinition {
  readonly entity: Entity;
  readonly summary: string;
  /** `null` for the person, which has no identifier. */
  readonly id: RecordId | null;
  readonly list?: GetRoute;
  readonly get?: GetRoute;
  readonly create?: {
    readonly route: PostRoute;
    readonly schema: z.ZodType;
    /** Where a created record's identifier comes from: its `slug` field or the call's `id`. */
    readonly idFrom: "slug" | "id" | "none";
  };
  readonly update?: {
    readonly route: PatchRoute;
    readonly schema: z.ZodType;
    /** Writes the record whether or not it exists yet (the diary notes of a day). */
    readonly upsert?: true;
  };
  readonly delete?: DeleteRoute;
  readonly relationships: readonly Relationship[];
  readonly notes?: readonly string[];
  /** `true` for a case study: `describe` lists every block type with its schema and example. */
  readonly blocks?: true;
}

const slugId: RecordId = {
  param: "slug",
  description: "The record's slug: lower-case words joined by hyphens.",
  schema: SlugParamsSchema.shape.slug,
};
const mediaId: RecordId = {
  param: "id",
  description: "The media's UUID, as `list` returns it.",
  schema: MediaIdParamsSchema.shape.id,
};
const timeEntryId: RecordId = {
  param: "id",
  description: "The time entry's UUID, as the roadmap-diary days list it.",
  schema: TimeEntryIdParamsSchema.shape.id,
};
const diaryDate: RecordId = {
  param: "date",
  description: "The day, `YYYY-MM-DD` in Europe/Prague.",
  schema: DiaryDateSchema,
};
const projectOfCaseStudy: RecordId = {
  param: "slug",
  description: "The slug of the project the case study belongs to.",
  schema: SlugParamsSchema.shape.slug,
};

const explorationOfCaseStudy: RecordId = {
  param: "slug",
  description: "The slug of the exploration the case study belongs to.",
  schema: SlugParamsSchema.shape.slug,
};

const media = (field: string, what: string): Relationship => ({
  field,
  target: "media",
  rule: `The UUID of existing media to use as ${what}, or null to remove it. A new photo, logo or PDF is stored first with the owner's upload script \`node apps/mcp-admin/scripts/upload.mjs <file>\` (the owner runs it, or you run it for a file the owner approved), which prints its media ID; use only a media ID the script printed or a successful upload gave.`,
});
/** The media a case study's figure and gallery blocks show. */
const figureBlockMedia: readonly Relationship[] = [
  {
    field: "blocks",
    target: "media",
    rule: "A `figure` block's `props.imageId` is the UUID of an existing uploaded image (PNG, JPEG or WebP); its `props.imageDarkId` is another one shown instead in the dark theme, or null to show `imageId` in both. A new image is stored first with the owner's upload script `node apps/mcp-admin/scripts/upload.mjs <file> --alt <text>` (the owner runs it, or you run it for a file the owner approved), which prints its media ID; use only a media ID the script printed or a successful upload gave. Missing media or a PDF is refused on `blocks.<n>.props.imageId` or `blocks.<n>.props.imageDarkId`. A `gallery` block's `props.items` are two to eight screenshots in display order, each `{ imageId, imageDarkId, alt, caption? }` with the same media rule: missing media or a PDF is refused on `blocks.<n>.props.items.<m>.imageId` or `blocks.<n>.props.items.<m>.imageDarkId`.",
  },
];
/** The shared order of the homepage's Selected work. */
const homepageOrderNote =
  "`homepagePosition` orders the homepage's Selected work, shared by selected projects and explorations: ascending, records without one last; at equal positions projects come before explorations. It does not change any other listing.";
/** Both covers of a selected project or exploration. */
const selectedWorkCovers: readonly Relationship[] = [
  media(
    "coverId",
    "the cover image, shown 16:10 on the homepage card and at the top of the case study (its alt text is the image's description)",
  ),
  media(
    "coverDarkId",
    "the cover's variant for the dark theme, set only when the cover does not work on a dark background (without it the cover shows in both themes)",
  ),
];
/** What a homepage card is; the same for projects and explorations except the badge. */
const homepageCardNote =
  "`homepageCard` is how the record shows in the homepage's Selected work: `category`, a plain-text `teaser` (at most 240 characters), one to five `tags` (plain labels, not topics), up to three `facts` (`{ label, value }`) and an optional external `link` (`{ label, url }`, https only). It is written whole: a sent card replaces the stored one, `null` removes it. Without a card the homepage shows the first sentence of an exploration's summary or a project's problem, and an exploration's topics. Active or Archived is never written: it follows `endedOn`.";
/** How a case study is composed of blocks; the same for projects and explorations. */
const caseStudyBlockNotes: readonly string[] = [
  `The narrative is \`blocks\`: an ordered list of one to ${String(contentBlocksMaxCount)} blocks, each \`{ "type", "props" }\`, at most ${String(contentBlocksMaxLength)} characters as JSON. A sent list replaces every block; an omitted one keeps them. An unknown type, an unknown or missing prop, HTML in a plain-text prop, a Markdown image or a diagram source with a directive, interaction, address or HTML is refused on \`blocks.<n>...\`; nothing is loaded from outside the site, and Markdown links may point anywhere. The JSON Schema above gives every prop.`,
  `Block types: ${contentBlockTypes.map((type) => `\`${type}\``).join(", ")}.`,
  "`blockTypes` below lists each with the JSON Schema of its `props` and one complete example; copy an example's shape. Every block may carry the plain-text `eyebrow`, `heading` and `intro`; plain-text props refuse HTML, while Markdown (`markdown` and `callout` text) allows no images, drops HTML without rendering it and may link anywhere. Leave an optional prop out rather than sending null; only `figure.imageDarkId` and a gallery item's `imageDarkId` take null. A `gallery` holds two to eight items, each with required plain-text `alt` (what the screenshot shows) and an optional plain-text `caption` of at most 140 characters; `layout` is `grid` (the default) or `row`.",
  "Ids inside a block (`pipeline` steps and scenarios, `architecture` nodes and paths) are lower-case words joined by hyphens, unique within the block. A scenario's `steps` name pipeline steps by `stage`, in the pipeline's order, and may stop early; the stages it does not reach show as not reached. An `architecture` edge and path name node ids, and a path follows declared edges in either direction. Chart values and the threshold stay at most `max`.",
  "Honesty: a `pipeline` with `scenarios` needs its visible `note` saying the scenarios are illustrative; mark a part that does not exist yet `planned` (drawn dashed, labelled planned); never describe something as more finished than the project's or exploration's stored status.",
];
const slugsOf = (field: string, target: Entity): Relationship => ({
  field,
  target,
  rule: `Slugs of existing ${target} records, each at most once, in their intended order. On an update the list replaces every link; an omitted list leaves them unchanged.`,
});
const slugOf = (field: string, target: Entity, required: boolean): Relationship => ({
  field,
  target,
  rule: `${required ? "Required on create: the" : "The"} slug of one existing ${target}. On an update it moves the record to that ${target}.`,
});

/** One slug-identified collection with the usual list, item and write routes. */
function collection(
  entity: Entity,
  summary: string,
  routes: {
    list: GetRoute;
    get: GetRoute;
    create: PostRoute;
    update: PatchRoute;
    delete: DeleteRoute;
  },
  schemas: { create: z.ZodType; update: z.ZodType },
  relationships: readonly Relationship[] = [],
  notes?: readonly string[],
): EntityDefinition {
  return {
    entity,
    summary,
    id: slugId,
    list: routes.list,
    get: routes.get,
    create: { route: routes.create, schema: schemas.create, idFrom: "slug" },
    update: { route: routes.update, schema: schemas.update },
    delete: routes.delete,
    relationships,
    ...(notes ? { notes } : {}),
  };
}

const DEFINITIONS: readonly EntityDefinition[] = [
  {
    entity: "person",
    summary: "The site owner's profile. There is exactly one; it has no id.",
    id: null,
    get: "/v1/person",
    create: { route: "/v1/person", schema: PersonCreateSchema, idFrom: "none" },
    update: { route: "/v1/person", schema: PersonUpdateSchema },
    relationships: [media("photoId", "the profile photo"), media("cvPdfId", "the CV PDF")],
    notes: [
      "The CV is a manually prepared PDF the owner supplies; it is never generated. A new CV PDF " +
        "or photo is stored with the owner's upload script " +
        "`node apps/mcp-admin/scripts/upload.mjs <file>`, which prints its media ID, and attached " +
        "as `cvPdfId` or `photoId`; a failed upload leaves the current file attached.",
      "`cvShowLogos` (default false) prints the experience and education logos small on the CV " +
        "page; while it is false the CV shows no logos.",
    ],
  },
  collection(
    "technology",
    "A technology the owner works with.",
    {
      list: "/v1/technologies",
      get: "/v1/technologies/{slug}",
      create: "/v1/technologies",
      update: "/v1/technologies/{slug}",
      delete: "/v1/technologies/{slug}",
    },
    { create: TechnologyCreateSchema, update: TechnologyUpdateSchema },
  ),
  collection(
    "topic",
    "A topic the owner explores or learns.",
    {
      list: "/v1/topics",
      get: "/v1/topics/{slug}",
      create: "/v1/topics",
      update: "/v1/topics/{slug}",
      delete: "/v1/topics/{slug}",
    },
    { create: TopicCreateSchema, update: TopicUpdateSchema },
  ),
  collection(
    "organization",
    "An organization the owner worked for or with.",
    {
      list: "/v1/organizations",
      get: "/v1/organizations/{slug}",
      create: "/v1/organizations",
      update: "/v1/organizations/{slug}",
      delete: "/v1/organizations/{slug}",
    },
    { create: OrganizationCreateSchema, update: OrganizationUpdateSchema },
    [
      media("logoId", "the logo"),
      media(
        "logoDarkId",
        "the logo's variant for the dark theme, set only when the logo does not work on a dark background (without it the logo shows in both themes)",
      ),
    ],
  ),
  collection(
    "experience",
    "A role or engagement at an organization.",
    {
      list: "/v1/experiences",
      get: "/v1/experiences/{slug}",
      create: "/v1/experiences",
      update: "/v1/experiences/{slug}",
      delete: "/v1/experiences/{slug}",
    },
    { create: ExperienceCreateSchema, update: ExperienceUpdateSchema },
    [slugOf("organization", "organization", true), slugsOf("technologies", "technology")],
  ),
  collection(
    "project",
    "A project done within an experience. Its case study is the separate entity case-study.",
    {
      list: "/v1/projects",
      get: "/v1/projects/{slug}",
      create: "/v1/projects",
      update: "/v1/projects/{slug}",
      delete: "/v1/projects/{slug}",
    },
    { create: ProjectCreateSchema, update: ProjectUpdateSchema },
    [
      slugOf("experience", "experience", true),
      slugsOf("technologies", "technology"),
      ...selectedWorkCovers,
    ],
    [
      homepageOrderNote,
      homepageCardNote,
      "Only a project's card may carry a `badge` (at most 30 characters), shown under the name before the period, for example `In production`. Write a badge only when it is true of the project; without one the period stands alone.",
    ],
  ),
  {
    entity: "case-study",
    summary: "The case study of one project, named by the project's slug.",
    id: projectOfCaseStudy,
    get: "/v1/projects/{slug}/case-study",
    create: {
      route: "/v1/projects/{slug}/case-study",
      schema: CaseStudyCreateSchema,
      idFrom: "id",
    },
    update: { route: "/v1/projects/{slug}/case-study", schema: CaseStudyUpdateSchema },
    delete: "/v1/projects/{slug}/case-study",
    relationships: figureBlockMedia,
    notes: ["Give the project's slug as `id`, also when creating.", ...caseStudyBlockNotes],
    blocks: true,
  },
  collection(
    "testimonial",
    "A quote about the owner from someone they worked with.",
    {
      list: "/v1/testimonials",
      get: "/v1/testimonials/{slug}",
      create: "/v1/testimonials",
      update: "/v1/testimonials/{slug}",
      delete: "/v1/testimonials/{slug}",
    },
    { create: TestimonialCreateSchema, update: TestimonialUpdateSchema },
    [slugOf("experience", "experience", true), media("authorPhotoId", "the author's photo")],
    [
      "`quote` always keeps the author's original wording in `quoteLanguage` (an ISO 639-1 code, " +
        "default `en`); never replace it with a translation.",
      "`translation` is an English translation of a non-English quote. Store it only once the " +
        "author has approved it; an English quote has none.",
      "At most one testimonial has `selectedForHomepage` true. To choose another, first set the " +
        "current one's `selectedForHomepage` to false; a second selection is refused as a conflict.",
    ],
  ),
  collection(
    "exploration",
    "Something the owner explores outside client work. Its case study is the separate entity exploration-case-study.",
    {
      list: "/v1/explorations",
      get: "/v1/explorations/{slug}",
      create: "/v1/explorations",
      update: "/v1/explorations/{slug}",
      delete: "/v1/explorations/{slug}",
    },
    { create: ExplorationCreateSchema, update: ExplorationUpdateSchema },
    [slugsOf("technologies", "technology"), slugsOf("topics", "topic"), ...selectedWorkCovers],
    [
      "`selectedForHomepage` puts a `built` or `tested` exploration in the homepage's Selected work beside the selected projects, with its status tag. A `designed` exploration is never selected: a write that would leave one selected is refused on `selectedForHomepage`; unselect it in the same write that sets `designed`.",
      homepageOrderNote,
      homepageCardNote,
      "An exploration's card has no badge, and a card with one is refused on `homepageCard`: the card always shows the stored status (`built` or `tested`) instead, so it never claims more than the record does.",
    ],
  ),
  {
    entity: "exploration-case-study",
    summary: "The case study of one exploration, named by the exploration's slug.",
    id: explorationOfCaseStudy,
    get: "/v1/explorations/{slug}/case-study",
    create: {
      route: "/v1/explorations/{slug}/case-study",
      schema: CaseStudyCreateSchema,
      idFrom: "id",
    },
    update: { route: "/v1/explorations/{slug}/case-study", schema: CaseStudyUpdateSchema },
    delete: "/v1/explorations/{slug}/case-study",
    relationships: figureBlockMedia,
    notes: ["Give the exploration's slug as `id`, also when creating.", ...caseStudyBlockNotes],
    blocks: true,
  },
  collection(
    "service",
    "A service the owner offers, with its evidence.",
    {
      list: "/v1/services",
      get: "/v1/services/{slug}",
      create: "/v1/services",
      update: "/v1/services/{slug}",
      delete: "/v1/services/{slug}",
    },
    { create: ServiceCreateSchema, update: ServiceUpdateSchema },
    [
      {
        field: "evidence",
        target: "project",
        rule: "Each item names one existing project or experience by kind and slug. On an update the list replaces all evidence.",
      },
    ],
  ),
  collection(
    "education",
    "A degree, course or certificate.",
    {
      list: "/v1/education",
      get: "/v1/education/{slug}",
      create: "/v1/education",
      update: "/v1/education/{slug}",
      delete: "/v1/education/{slug}",
    },
    { create: EducationCreateSchema, update: EducationUpdateSchema },
    [
      media(
        "logoId",
        "the institution's logo; several records of one institution may share the same media ID",
      ),
      media(
        "logoDarkId",
        "the logo's variant for the dark theme, set only when the logo does not work on a dark background (without it the logo shows in both themes)",
      ),
    ],
  ),
  collection(
    "current-focus",
    "What the owner focuses on now.",
    {
      list: "/v1/current-focus",
      get: "/v1/current-focus/{slug}",
      create: "/v1/current-focus",
      update: "/v1/current-focus/{slug}",
      delete: "/v1/current-focus/{slug}",
    },
    { create: CurrentFocusCreateSchema, update: CurrentFocusUpdateSchema },
    [slugOf("project", "project", false), slugsOf("topics", "topic")],
  ),
  {
    entity: "roadmap-area",
    summary: "A top-level area of the AI Engineering Roadmap.",
    id: slugId,
    list: "/v1/roadmap",
    get: "/v1/roadmap/areas/{slug}",
    create: { route: "/v1/roadmap/areas", schema: RoadmapAreaCreateSchema, idFrom: "slug" },
    update: { route: "/v1/roadmap/areas/{slug}", schema: RoadmapAreaUpdateSchema },
    delete: "/v1/roadmap/areas/{slug}",
    relationships: [],
    notes: ["`list` returns the whole roadmap tree of areas, modules and resources."],
  },
  {
    entity: "roadmap-module",
    summary: "A module inside a roadmap area.",
    id: slugId,
    list: "/v1/roadmap",
    get: "/v1/roadmap/modules/{slug}",
    create: { route: "/v1/roadmap/modules", schema: RoadmapModuleCreateSchema, idFrom: "slug" },
    update: { route: "/v1/roadmap/modules/{slug}", schema: RoadmapModuleUpdateSchema },
    delete: "/v1/roadmap/modules/{slug}",
    relationships: [slugOf("area", "roadmap-area", true)],
    notes: ["`list` returns the whole roadmap tree of areas, modules and resources."],
  },
  {
    entity: "roadmap-resource",
    summary: "A learning resource inside a roadmap module.",
    id: slugId,
    list: "/v1/roadmap",
    get: "/v1/roadmap/resources/{slug}",
    create: {
      route: "/v1/roadmap/resources",
      schema: RoadmapResourceCreateSchema,
      idFrom: "slug",
    },
    update: { route: "/v1/roadmap/resources/{slug}", schema: RoadmapResourceUpdateSchema },
    delete: "/v1/roadmap/resources/{slug}",
    relationships: [
      slugOf("module", "roadmap-module", true),
      slugOf("book", "roadmap-book", false),
      slugsOf("topics", "topic"),
    ],
    notes: ["`list` returns the whole roadmap tree of areas, modules and resources."],
  },
  collection(
    "roadmap-book",
    "A book on the roadmap's reading list.",
    {
      list: "/v1/roadmap/books",
      get: "/v1/roadmap/books/{slug}",
      create: "/v1/roadmap/books",
      update: "/v1/roadmap/books/{slug}",
      delete: "/v1/roadmap/books/{slug}",
    },
    { create: RoadmapBookCreateSchema, update: RoadmapBookUpdateSchema },
    [media("coverId", "the book cover")],
  ),
  collection(
    "roadmap-event",
    "A conference, meetup or workshop.",
    {
      list: "/v1/roadmap/events",
      get: "/v1/roadmap/events/{slug}",
      create: "/v1/roadmap/events",
      update: "/v1/roadmap/events/{slug}",
      delete: "/v1/roadmap/events/{slug}",
    },
    { create: RoadmapEventCreateSchema, update: RoadmapEventUpdateSchema },
    [slugsOf("topics", "topic")],
  ),
  collection(
    "roadmap-project-idea",
    "An idea for a learning project.",
    {
      list: "/v1/roadmap/project-ideas",
      get: "/v1/roadmap/project-ideas/{slug}",
      create: "/v1/roadmap/project-ideas",
      update: "/v1/roadmap/project-ideas/{slug}",
      delete: "/v1/roadmap/project-ideas/{slug}",
    },
    { create: RoadmapProjectIdeaCreateSchema, update: RoadmapProjectIdeaUpdateSchema },
    [slugsOf("topics", "topic")],
  ),
  collection(
    "roadmap-followed-source",
    "A source the owner follows.",
    {
      list: "/v1/roadmap/followed-sources",
      get: "/v1/roadmap/followed-sources/{slug}",
      create: "/v1/roadmap/followed-sources",
      update: "/v1/roadmap/followed-sources/{slug}",
      delete: "/v1/roadmap/followed-sources/{slug}",
    },
    { create: RoadmapFollowedSourceCreateSchema, update: RoadmapFollowedSourceUpdateSchema },
  ),
  collection(
    "roadmap-glossary-term",
    "A term of the roadmap's glossary.",
    {
      list: "/v1/roadmap/glossary-terms",
      get: "/v1/roadmap/glossary-terms/{slug}",
      create: "/v1/roadmap/glossary-terms",
      update: "/v1/roadmap/glossary-terms/{slug}",
      delete: "/v1/roadmap/glossary-terms/{slug}",
    },
    { create: RoadmapGlossaryTermCreateSchema, update: RoadmapGlossaryTermUpdateSchema },
  ),
  {
    entity: "roadmap-diary",
    summary: "The diary of one day: its notes and its time entries.",
    id: diaryDate,
    list: "/v1/roadmap/diary",
    get: "/v1/roadmap/diary/{date}",
    update: { route: "/v1/roadmap/diary/{date}", schema: DiaryNotesWriteSchema, upsert: true },
    delete: "/v1/roadmap/diary/{date}",
    relationships: [],
    notes: [
      "`update` writes the notes of a day whether or not the day has notes yet; there is no separate create.",
      "`delete` removes the notes of a day, not its time entries.",
    ],
  },
  {
    entity: "roadmap-time-entry",
    summary: "A span of study time, optionally on a resource or an event.",
    id: timeEntryId,
    create: { route: "/v1/roadmap/time-entries", schema: TimeEntryCreateSchema, idFrom: "none" },
    update: { route: "/v1/roadmap/time-entries/{id}", schema: TimeEntryUpdateSchema },
    delete: "/v1/roadmap/time-entries/{id}",
    relationships: [
      slugOf("resource", "roadmap-resource", false),
      slugOf("event", "roadmap-event", false),
    ],
    notes: ["Time entries are read through `roadmap-diary`, which lists them by day."],
  },
  {
    entity: "media",
    summary: "The metadata of an uploaded image or PDF.",
    id: mediaId,
    list: "/v1/media",
    get: "/v1/media/{id}",
    update: { route: "/v1/media/{id}", schema: MediaUpdateSchema },
    delete: "/v1/media/{id}",
    relationships: [],
    notes: [
      "A file is added with the owner's upload script " +
        "`node apps/mcp-admin/scripts/upload.mjs <file>` or, when small, " +
        "with the `upload` tool from the bytes the caller passes; this entity changes the metadata " +
        "of existing media.",
    ],
  },
  collection(
    "page",
    "A small page of site content, such as the colophon: a title and a Markdown body.",
    {
      list: "/v1/pages",
      get: "/v1/pages/{slug}",
      create: "/v1/pages",
      update: "/v1/pages/{slug}",
      delete: "/v1/pages/{slug}",
    },
    { create: PageCreateSchema, update: PageUpdateSchema },
    [],
    [
      "`inFooter` (default `false`) decides whether the website's footer links to the page; a " +
        "page that is not in the footer is still served at its address.",
      "The slug is the page's address on the website, `/<slug>`; it cannot change, and a slug " +
        "the website's own routes use is refused. Nothing refers to a page.",
    ],
  ),
];

const BY_ENTITY = new Map(DEFINITIONS.map((definition) => [definition.entity, definition]));

export function definitionOf(entity: Entity): EntityDefinition {
  const definition = BY_ENTITY.get(entity);
  if (!definition) throw new Error(`No registry entry for ${entity}`);
  return definition;
}

export function operationsOf(definition: EntityDefinition): Operation[] {
  return OPERATIONS.filter((operation) => definition[operation] !== undefined);
}
