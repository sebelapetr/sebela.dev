import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { McpTemplate, publicMcpEndpoint } from "../../modules/mcp";
import { getMcpPage } from "../../modules/profile";

export const metadata: Metadata = {
  title: "MCP server",
  description:
    "Connect Claude, Codex, Gemini CLI, Antigravity CLI or OpenCode to this site's public, read-only MCP server.",
};

export default async function McpPage() {
  // Rendered on every request: the endpoint is read from the environment of the running server.
  await connection();
  const endpoint = publicMcpEndpoint();
  const result = await getMcpPage();
  if (result.status === "missing") notFound();
  // The setup needs no API: while the name cannot be read, the page leaves it out.
  const name = result.status === "ready" ? result.content.name : null;
  return <McpTemplate name={name} endpoint={endpoint} />;
}
