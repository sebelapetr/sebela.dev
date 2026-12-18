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
      "Introduces the person behind this website, as the home page does. Use it when you need to know who they are, what they focus on or how to contact them.",
    inputSchema: NO_INPUT,
  },
  {
    name: "get_experience",
    description:
      "The published work history from the experience page, with its projects, explorations, education and technologies. Use it when you need to judge what the person has done and with which tools.",
    inputSchema: NO_INPUT,
  },
  {
    name: "get_services",
    description:
      "What the person offers clients and how a collaboration runs, as the services page shows it. Use it when you help someone decide whether to hire them and for what.",
    inputSchema: NO_INPUT,
  },
  {
    name: "get_roadmap",
    description:
      "The AI Engineering Roadmap the person follows, with their learning progress. Use it when you need to know what they study in AI engineering and how far they are.",
    inputSchema: NO_INPUT,
  },
  {
    name: "list_case_studies",
    description:
      "Lists the case studies on this website. Use it to find one before you read it with get_case_study.",
    inputSchema: NO_INPUT,
  },
  {
    name: "get_case_study",
    description:
      "Reads one case study in full, with the work it explains. Use it when you need the story behind a project or exploration that list_case_studies names.",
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

/** The answer an agent gets when a tool cannot answer: a result, not an exception. */
interface ToolError {
  readonly error: string;
}

/** The route's own error text from a refused answer's JSON, if it has one. */
function routeError(body: unknown): string | null {
  return typeof body === "object" &&
    body !== null &&
    "error" in body &&
    typeof body.error === "string"
    ? body.error
    : null;
}

/**
 * The tool's output from the website's route, or `{ error }` with the route's reason when the call
 * cannot be answered. Throws only when `signal` (the call's own, joined with the registration's)
 * aborts, with its reason.
 */
async function callTool(
  name: ToolName,
  input: Record<string, unknown>,
  signal: AbortSignal,
  fetch: RegisterOptions["fetch"],
): Promise<unknown> {
  const query = new URLSearchParams(
    Object.entries(input).map(([key, value]) => [key, String(value)]),
  ).toString();
  try {
    const response = await fetch(`/api/webmcp/${name}${query === "" ? "" : `?${query}`}`, {
      signal,
      headers: { Accept: "application/json" },
    });
    const body: unknown = await response.json().catch(() => undefined);
    signal.throwIfAborted();
    if (response.ok && body !== undefined) return body;
    return {
      error: routeError(body) ?? `${name} failed (${String(response.status)}).`,
    } satisfies ToolError;
  } catch {
    // Cancelled calls throw; anything else (no network, say) is the agent's to retry.
    if (signal.aborted) throw signal.reason;
    return { error: `${name} could not reach the website; try again later.` } satisfies ToolError;
  }
}

/**
 * Registers every tool with `modelContext`, read-only, until `options.signal` aborts, and settles
 * once the browser has taken or refused each one. A tool the browser refuses, by throwing or by a
 * promise that rejects (one already registered, say), is left out; the others are still
 * registered. Never rejects.
 */
export async function registerWebMcpTools(
  modelContext: ModelContext,
  options: RegisterOptions,
): Promise<void> {
  const pending: unknown[] = [];
  for (const tool of webMcpTools) {
    try {
      pending.push(
        modelContext.registerTool(
          {
            ...tool,
            annotations: { readOnlyHint: true },
            execute: (input, client) =>
              callTool(
                tool.name,
                input,
                client?.signal === undefined
                  ? options.signal
                  : AbortSignal.any([options.signal, client.signal]),
                options.fetch,
              ),
          },
          { signal: options.signal },
        ),
      );
    } catch {
      // The browser refused this tool; the site works without it.
    }
  }
  // A refused tool's rejection is expected and ignored, so none goes unhandled.
  await Promise.allSettled(pending);
}
