import { connection } from "next/server";

import { webMcpToolResponse } from "../../../../modules/webmcp";

/**
 * A read-only WebMCP tool's answer for an AI agent in the visitor's browser: the public content
 * the pages show, as JSON. Read per request from the content cache; never stored or indexed.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ tool: string }> },
): Promise<Response> {
  await connection();
  const { tool } = await params;
  return webMcpToolResponse(tool, new URL(request.url).searchParams);
}
