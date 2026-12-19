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

const DEFAULT_TIMEOUT_MS = 5_000;

/**
 * Reads what the MCP page needs from the API's public routes: only the person, uncached and limited
 * in time. A person that does not exist makes the page missing; any other failed read makes it
 * unavailable, which the page answers by leaving the name out (its setup needs no API).
 */
export async function loadMcpPage(
  client: ApiClient,
  options: LoadMcpPageOptions = {},
): Promise<McpPageResult> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  try {
    const read = await client.GET("/v1/person", {
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (read.data === undefined) {
      return read.response.status === 404 ? { status: "missing" } : { status: "unavailable" };
    }
    return { status: "ready", content: { name: read.data.name } };
  } catch {
    return { status: "unavailable" };
  }
}
