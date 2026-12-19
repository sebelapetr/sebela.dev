"use client";

import { useWebMcpTools } from "../hooks/use-webmcp-tools";

/**
 * Offers the website's read-only WebMCP tools to an AI agent in a browser that supports WebMCP.
 * Renders nothing; the root layout mounts it once.
 */
export function WebMcpTools(): null {
  useWebMcpTools();
  return null;
}
