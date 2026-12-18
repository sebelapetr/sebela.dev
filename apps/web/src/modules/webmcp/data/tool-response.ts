// The website's answer to an AI agent's WebMCP tool call: the tool's input validated, the public
// content read through the profile module's readers, and the tool's output as JSON.
import type {
  CaseStudyRecord,
  ExperienceContent,
  HomepageProfile,
  RoadmapContent,
  ServicesContent,
} from "../../profile";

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

/** Not implemented yet. */
export function toolResponse(
  tool: string,
  searchParams: URLSearchParams,
  readers: ToolReaders,
): Promise<Response> {
  return Promise.resolve(
    Response.json(
      { tool, query: searchParams.toString(), readers: Object.keys(readers) },
      { status: 501 },
    ),
  );
}
