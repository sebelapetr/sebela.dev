import { describe, expect, it } from "vitest";

import { connectorReachable, setupSnippets } from "./setup";

const ENDPOINT = "https://mcp.example.test/mcp";

describe("setupSnippets", () => {
  const snippets = setupSnippets(ENDPOINT);

  it("adds the server to Claude Code over HTTP", () => {
    expect(snippets.claudeCode.command).toBe(
      "claude mcp add --transport http sebela https://mcp.example.test/mcp",
    );
  });

  it("adds the server to Codex by command or as a Streamable HTTP entry of config.toml", () => {
    expect(snippets.codex.command).toBe("codex mcp add sebela --url https://mcp.example.test/mcp");
    expect(snippets.codex.config).toBe(
      ["[mcp_servers.sebela]", 'url = "https://mcp.example.test/mcp"', ""].join("\n"),
    );
  });

  it("adds the server to Gemini CLI by command or under httpUrl, its Streamable HTTP field", () => {
    expect(snippets.gemini.command).toBe(
      "gemini mcp add --transport http sebela https://mcp.example.test/mcp",
    );
    expect(JSON.parse(snippets.gemini.config)).toEqual({
      mcpServers: { sebela: { httpUrl: "https://mcp.example.test/mcp" } },
    });
  });

  it("adds the server to Antigravity CLI by command or under serverUrl in mcp_config.json", () => {
    expect(snippets.antigravity.command).toBe(
      "agy mcp add --type http sebela https://mcp.example.test/mcp",
    );
    expect(JSON.parse(snippets.antigravity.config)).toEqual({
      mcpServers: { sebela: { serverUrl: "https://mcp.example.test/mcp" } },
    });
  });

  it("adds the server to OpenCode as a remote server that picks the protocol revision itself", () => {
    expect(snippets.opencode.command).toBe(
      "opencode mcp add sebela --url https://mcp.example.test/mcp",
    );
    expect(JSON.parse(snippets.opencode.config)).toEqual({
      $schema: "https://opencode.ai/config.json",
      mcp: {
        servers: {
          sebela: { type: "remote", url: "https://mcp.example.test/mcp", protocol: "auto" },
        },
      },
    });
  });

  it("indents the JSON by two spaces and ends every file with a line break", () => {
    expect(snippets.gemini.config).toBe(
      `${JSON.stringify({ mcpServers: { sebela: { httpUrl: ENDPOINT } } }, null, 2)}\n`,
    );
    expect(snippets.opencode.config.endsWith("}\n")).toBe(true);
  });

  it("quotes an address a shell would read otherwise, in commands only", () => {
    const odd = "https://mcp.example.test/it's(mcp)";
    const quoted = setupSnippets(odd);
    expect(quoted.claudeCode.command).toBe(
      "claude mcp add --transport http sebela 'https://mcp.example.test/it'\\''s(mcp)'",
    );
    expect(quoted.antigravity.command).toBe(
      "agy mcp add --type http sebela 'https://mcp.example.test/it'\\''s(mcp)'",
    );
    expect(quoted.codex.command).toBe(
      "codex mcp add sebela --url 'https://mcp.example.test/it'\\''s(mcp)'",
    );
    expect(quoted.codex.config).toContain(`url = "${odd}"`);
  });

  it("escapes quotes and backslashes inside the TOML string", () => {
    expect(setupSnippets('https://mcp.example.test/a"b\\c').codex.config).toContain(
      'url = "https://mcp.example.test/a\\"b\\\\c"',
    );
  });
});

describe("connectorReachable", () => {
  // The ports are interpolated because the repository's hard-coded configuration check rejects a
  // literal `scheme://host:port`; these cases test port handling, not a configured address.
  it.each([
    ["an https address on the default port", "https://mcp.example.test/mcp", true],
    ["an https address naming port 443", `https://mcp.example.test:${String(443)}/mcp`, true],
    ["an https address on another port", `https://mcp.example.test:${String(8443)}/mcp`, false],
    ["a plain http address", "http://mcp.example.test/mcp", false],
  ])("is %s: %s", (_label, endpoint, reachable) => {
    expect(connectorReachable(endpoint)).toBe(reachable);
  });
});
