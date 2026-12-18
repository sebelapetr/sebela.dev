import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { McpTemplate, publicMcpEndpoint } from "../../modules/mcp";
import { getPrivacy } from "../../modules/profile";

/** Content cannot be read now; `error.tsx` shows it. */
class ContentUnavailableError extends Error {
  constructor() {
    super("The name for the MCP page could not be read from the API.");
    this.name = "ContentUnavailableError";
  }
}

export const metadata: Metadata = {
  title: "MCP server",
  description:
    "Connect Claude, Codex, Gemini CLI, Antigravity CLI or OpenCode to this site's public, read-only MCP server.",
};

export default async function McpPage() {
  // Rendered on every request: the endpoint is read from the environment of the running server.
  await connection();
  const endpoint = publicMcpEndpoint();
  const result = await getPrivacy();
  if (result.status === "missing") notFound();
  if (result.status === "unavailable") throw new ContentUnavailableError();
  return <McpTemplate name={result.content.name} endpoint={endpoint} />;
}
