import type { ApiClient } from "@sebela/api-client";

/** The content of the MCP page that comes from the API: whose site it is. */
export interface McpPageContent {
  readonly name: string;
}

/** What the MCP page can show: its content, no profile yet, or content not readable now. */
export type McpPageResult =
  | { readonly status: "ready"; readonly content: McpPageContent }
  | { readonly status: "missing" }
  | { readonly status: "unavailable" };

export interface LoadMcpPageOptions {
  /** How long the request may take; 5 seconds by default. */
  readonly timeoutMs?: number;
}

/** Not implemented yet: reads the person but never reports it. */
export async function loadMcpPage(
  client: ApiClient,
  options: LoadMcpPageOptions = {},
): Promise<McpPageResult> {
  try {
    await client.GET("/v1/person", { signal: AbortSignal.timeout(options.timeoutMs ?? 5_000) });
  } catch {
    // Not implemented yet.
  }
  return { status: "unavailable" };
}
