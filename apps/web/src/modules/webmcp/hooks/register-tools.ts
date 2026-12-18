// The WebMCP tools the website offers an AI agent in the visitor's browser, and their
// registration. Loaded only when the browser has `document.modelContext`, so a visitor without it
// never downloads this file. Every tool reads public content through the website's own route
// `/api/webmcp/<tool>`, which the profile module's cached reads answer; nothing here writes. The
// inputs are JSON Schema literals rather than a schema library, which keeps this chunk small; a
// test keeps them equal to the inputs the route validates (`data/tool-inputs.ts`).
import type { ToolName } from "../data/tool-inputs";

/** A tool as WebMCP's `registerTool` takes it. */
export interface ModelContextTool {
  readonly name: ToolName;
  readonly description: string;
  readonly inputSchema: object;
  readonly annotations: { readonly readOnlyHint: true };
  readonly execute: (
    input: Record<string, unknown>,
    client?: { readonly signal?: AbortSignal },
  ) => Promise<unknown>;
}

/** The part of `document.modelContext` the website uses. */
export interface ModelContext {
  registerTool(tool: ModelContextTool, options?: { signal?: AbortSignal }): unknown;
}

/** What registering the tools needs: the signal that unregisters them, and how to fetch. */
export interface RegisterOptions {
  readonly signal: AbortSignal;
  readonly fetch: (url: string, init: RequestInit) => Promise<Response>;
}

const NO_INPUT = { type: "object", properties: {}, additionalProperties: false } as const;

/** Every tool's name, description and input, in the order they are registered. */
export const webMcpTools: readonly Pick<
  ModelContextTool,
  "name" | "description" | "inputSchema"
>[] = [
  {
    name: "get_profile",
    description:
      "Who the site's owner is: name, headline, short bio (Markdown), career start, focus areas, public email and links.",
    inputSchema: NO_INPUT,
  },
  {
    name: "get_experience",
    description:
      "The owner's published work history: experiences with their organizations, projects and testimonials, independent explorations, education and technologies.",
    inputSchema: NO_INPUT,
  },
  {
    name: "get_services",
    description:
      "What the owner offers clients: the services with their audience and deliverable, how a collaboration runs and a note on practice.",
    inputSchema: NO_INPUT,
  },
  {
    name: "get_roadmap",
    description:
      "The owner's AI Engineering Roadmap: areas, modules and resources with the derived learning progress and totals.",
    inputSchema: NO_INPUT,
  },
  {
    name: "list_case_studies",
    description:
      "The case studies on the site: the kind (project or exploration), slug, name, summary and page path of each. Use get_case_study to read one.",
    inputSchema: NO_INPUT,
  },
  {
    name: "get_case_study",
    description:
      "One case study with the project or exploration it explains, its role and its content blocks, by the kind and slug list_case_studies names.",
    inputSchema: {
      type: "object",
      properties: {
        kind: {
          type: "string",
          enum: ["project", "exploration"],
          description: "Whether the case study explains a project or an exploration.",
        },
        slug: {
          type: "string",
          minLength: 1,
          maxLength: 100,
          pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$",
          description: "The case study's slug, as list_case_studies names it.",
        },
      },
      required: ["kind", "slug"],
      additionalProperties: false,
    },
  },
];

/** The tool's output from the website's route, or an error with the route's reason. */
async function callTool(
  name: ToolName,
  input: Record<string, unknown>,
  { signal, fetch }: RegisterOptions,
): Promise<unknown> {
  const query = new URLSearchParams(
    Object.entries(input).map(([key, value]) => [key, String(value)]),
  ).toString();
  const response = await fetch(`/api/webmcp/${name}${query === "" ? "" : `?${query}`}`, {
    signal,
    headers: { Accept: "application/json" },
  });
  const body: unknown = await response.json().catch(() => undefined);
  if (response.ok && body !== undefined) return body;
  const reason =
    typeof body === "object" && body !== null && "error" in body && typeof body.error === "string"
      ? body.error
      : `${name} failed (${String(response.status)}).`;
  throw new Error(reason);
}

/**
 * Registers every tool with `modelContext`, read-only, until `options.signal` aborts. A tool the
 * browser refuses (one already registered, say) is left out; the others are still registered.
 */
export async function registerWebMcpTools(
  modelContext: ModelContext,
  options: RegisterOptions,
): Promise<void> {
  for (const tool of webMcpTools) {
    try {
      modelContext.registerTool(
        {
          ...tool,
          annotations: { readOnlyHint: true },
          execute: (input) => callTool(tool.name, input, options),
        },
        { signal: options.signal },
      );
    } catch {
      // The browser refused this tool; the site works without it.
    }
  }
  await Promise.resolve();
}
