// The copyable setup of the public MCP server for each supported client, built from its endpoint.
// Formats verified against each client's documentation on 2026-12-18 (docs/design.md, MCP page).

/** The name every client registers the server under. */
export const SERVER_NAME = "sebela";

/** A client's setup: a command that adds the server, and for most a configuration file entry. */
export interface SetupSnippets {
  /** Claude Code: `claude mcp add` over HTTP (Streamable HTTP). */
  readonly claudeCode: { readonly command: string };
  /** Codex: `codex mcp add` or a `[mcp_servers.<name>]` table in `config.toml`. */
  readonly codex: { readonly command: string; readonly config: string };
  /** Gemini CLI: `gemini mcp add` or `httpUrl` (Streamable HTTP) in `settings.json`. */
  readonly gemini: { readonly command: string; readonly config: string };
  /** Antigravity CLI: `agy mcp add` or `serverUrl` (Streamable HTTP) in `mcp_config.json`. */
  readonly antigravity: { readonly command: string; readonly config: string };
  /** OpenCode: `opencode mcp add` or a remote server in `opencode.jsonc`. */
  readonly opencode: { readonly command: string; readonly config: string };
}

/** Characters a POSIX shell reads as part of a plain word; anything else is single-quoted. */
const SHELL_SAFE = /^[\w@%+=:,./-]+$/u;

function shellWord(value: string): string {
  return SHELL_SAFE.test(value) ? value : `'${value.replaceAll("'", `'\\''`)}'`;
}

function tomlString(value: string): string {
  return `"${value.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;
}

function json(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/** The setup of every supported client for the server at `endpoint`. */
export function setupSnippets(endpoint: string): SetupSnippets {
  const url = shellWord(endpoint);
  return {
    claudeCode: { command: `claude mcp add --transport http ${SERVER_NAME} ${url}` },
    codex: {
      command: `codex mcp add ${SERVER_NAME} --url ${url}`,
      config: `[mcp_servers.${SERVER_NAME}]\nurl = ${tomlString(endpoint)}\n`,
    },
    gemini: {
      command: `gemini mcp add --transport http ${SERVER_NAME} ${url}`,
      config: json({ mcpServers: { [SERVER_NAME]: { httpUrl: endpoint } } }),
    },
    antigravity: {
      command: `agy mcp add --type http ${SERVER_NAME} ${url}`,
      config: json({ mcpServers: { [SERVER_NAME]: { serverUrl: endpoint } } }),
    },
    opencode: {
      command: `opencode mcp add ${SERVER_NAME} --url ${url}`,
      config: json({
        $schema: "https://opencode.ai/config.json",
        mcp: { servers: { [SERVER_NAME]: { type: "remote", url: endpoint, protocol: "auto" } } },
      }),
    },
  };
}

/**
 * Whether claude.ai can reach the server as a custom connector: its connections come from the
 * cloud and need https on the default port, so a worktree's local http server is not one.
 */
export function connectorReachable(endpoint: string): boolean {
  if (!URL.canParse(endpoint)) return false;
  const url = new URL(endpoint);
  return url.protocol === "https:" && url.port === "";
}
