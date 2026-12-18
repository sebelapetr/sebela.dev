// The website's answer to an AI agent's WebMCP tool call: the tool's input validated, the public
// content read through the profile module's readers, and the tool's output as JSON. The output is
// the API's public records as the contracts describe them, never anything the pages do not show.
import { z } from "zod";

import { caseStudyHref } from "../../_shared";
import type {
  CaseStudyRecord,
  ExperienceContent,
  HomepageProfile,
  RoadmapContent,
  ServicesContent,
} from "../../profile";
import { toolInputSchemas, type ToolName } from "./tool-inputs";

/** What a reader answers: the content, a profile that is not published, or nothing readable now. */
type Readable<Key extends string, Content> =
  | ({ readonly status: "ready" } & Readonly<Record<Key, Content>>)
  | { readonly status: "missing" }
  | { readonly status: "unavailable" };

/** The public reads the tools answer from: the profile module's cached loaders, or test doubles. */
export interface ToolReaders {
  readonly homepage: () => Promise<
    Readable<
      "profile",
      Pick<
        HomepageProfile,
        | "name"
        | "headline"
        | "shortBio"
        | "careerStartedOn"
        | "experienceSummary"
        | "focusAreas"
        | "contact"
        | "projects"
        | "explorations"
      >
    >
  >;
  readonly experience: () => Promise<
    Readable<
      "content",
      Pick<ExperienceContent, "experiences" | "explorations" | "education" | "technologies">
    >
  >;
  readonly services: () => Promise<
    Readable<"content", Pick<ServicesContent, "intro" | "services" | "collaborationSteps" | "note">>
  >;
  readonly roadmap: () => Promise<Readable<"content", Pick<RoadmapContent, "roadmap">>>;
  readonly caseStudy: (
    kind: CaseStudyRecord["kind"],
    slug: string,
  ) => Promise<Readable<"content", { readonly record: CaseStudyRecord }>>;
}

/** Every answer is read fresh by the agent and never indexed. */
const HEADERS = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } as const;

function answer(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: HEADERS });
}

function failure(status: 400 | 404 | 503, error: string): Response {
  return answer({ error }, status);
}

const TOOL_NAMES = Object.keys(toolInputSchemas) as ToolName[];

const isToolName = (name: string): name is ToolName => Object.hasOwn(toolInputSchemas, name);

const NOT_PUBLISHED = "The profile is not published yet.";
const UNAVAILABLE = "The content cannot be read right now; try again later.";

/** The answer for a reader's result that is not ready, or the ready result's output. */
function fromReadable<Key extends string, Content>(
  result: Readable<Key, Content>,
  key: Key,
  output: (content: Content) => unknown,
  missing = NOT_PUBLISHED,
): Response {
  if (result.status === "missing") return failure(404, missing);
  if (result.status === "unavailable") return failure(503, UNAVAILABLE);
  return answer(output((result as Readonly<Record<Key, Content>>)[key]));
}

/**
 * Answers the tool `tool` called with the query `searchParams`: 200 with the tool's output, 400
 * with a description when the input is not the tool's, 404 for an unknown tool, a profile that is
 * not published or a case study that does not exist, and 503 when the content cannot be read now.
 * Every answer is JSON, `no-store` and `noindex`. Invalid input never reaches a reader.
 */
export async function toolResponse(
  tool: string,
  searchParams: URLSearchParams,
  readers: ToolReaders,
): Promise<Response> {
  if (!isToolName(tool)) {
    return failure(404, `No such tool. The tools are ${TOOL_NAMES.join(", ")}.`);
  }
  const input = toolInputSchemas[tool].safeParse(Object.fromEntries(searchParams));
  if (!input.success) {
    return failure(400, `Invalid input for ${tool}: ${z.prettifyError(input.error)}`);
  }
  switch (tool) {
    case "get_profile":
      return fromReadable(await readers.homepage(), "profile", (profile) => ({
        name: profile.name,
        headline: profile.headline,
        shortBio: profile.shortBio,
        careerStartedOn: profile.careerStartedOn,
        experienceSummary: profile.experienceSummary,
        focusAreas: profile.focusAreas,
        email: profile.contact.email?.address ?? null,
        links: profile.contact.links,
      }));
    case "get_experience":
      return fromReadable(await readers.experience(), "content", (content) => ({
        experiences: content.experiences,
        explorations: content.explorations,
        education: content.education,
        technologies: content.technologies,
      }));
    case "get_services":
      return fromReadable(await readers.services(), "content", (content) => ({
        intro: content.intro,
        services: content.services,
        collaborationSteps: content.collaborationSteps,
        note: content.note,
      }));
    case "get_roadmap":
      return fromReadable(await readers.roadmap(), "content", (content) => ({
        roadmap: content.roadmap,
      }));
    case "list_case_studies":
      return fromReadable(await readers.homepage(), "profile", (profile) => ({
        caseStudies: [
          ...profile.projects
            .filter((project) => project.caseStudy !== null)
            .map((project) => ({ kind: "project" as const, status: null, ...entry(project) })),
          ...profile.explorations
            .filter((exploration) => exploration.caseStudy !== null)
            .map((exploration) => ({
              kind: "exploration" as const,
              status: exploration.status,
              ...entry(exploration),
            })),
        ].map(({ kind, slug, name, summary, status }) => ({
          kind,
          slug,
          name,
          summary,
          status,
          path: caseStudyHref({ kind, slug }),
        })),
      }));
    case "get_case_study": {
      // Already valid; parsed again only to narrow its type to this tool's input.
      const { kind, slug } = toolInputSchemas.get_case_study.parse(input.data);
      return fromReadable(
        await readers.caseStudy(kind, slug),
        "content",
        ({ record }) => {
          // The website marks which record it read; the tool answers the record as the API did.
          const apiRecord: Record<string, unknown> = { ...record };
          delete apiRecord["kind"];
          return { kind, path: caseStudyHref({ kind, slug }), record: apiRecord };
        },
        "No such case study; list_case_studies names the case studies there are.",
      );
    }
  }
}

function entry(record: { slug: string; name: string; summary: string }) {
  return { slug: record.slug, name: record.name, summary: record.summary };
}
