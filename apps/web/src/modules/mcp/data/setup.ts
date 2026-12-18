// Stub: implemented in the next commit.
export interface SetupSnippets {
  readonly claudeCode: { readonly command: string };
  readonly codex: { readonly command: string; readonly config: string };
  readonly gemini: { readonly command: string; readonly config: string };
  readonly opencode: { readonly command: string; readonly config: string };
}

export function setupSnippets(endpoint: string): SetupSnippets {
  const empty = { command: endpoint.slice(0, 0), config: "" };
  return { claudeCode: { command: "" }, codex: empty, gemini: empty, opencode: empty };
}

export function connectorReachable(endpoint: string): boolean {
  return endpoint.length < 0;
}
