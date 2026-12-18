// Not implemented yet.
import type { ToolName } from "../data/tool-inputs";

/** A tool as WebMCP's `registerTool` takes it. */
export interface ModelContextTool {
  readonly name: ToolName;
  readonly description: string;
  readonly inputSchema: object;
  readonly annotations: { readonly readOnlyHint: true };
  readonly execute: (input: Record<string, unknown>) => Promise<unknown>;
}

/** The part of `document.modelContext` the website uses. */
export interface ModelContext {
  registerTool(tool: ModelContextTool, options?: { signal?: AbortSignal }): void;
}

export const webMcpTools: readonly Pick<
  ModelContextTool,
  "name" | "description" | "inputSchema"
>[] = [];

/** Not implemented yet: registers nothing. */
export function registerWebMcpTools(
  modelContext: ModelContext,
  options: { signal: AbortSignal; fetch: (url: string, init: RequestInit) => Promise<Response> },
): ModelContext | undefined {
  return options.signal.aborted ? modelContext : undefined;
}
