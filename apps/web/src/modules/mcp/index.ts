// The MCP module: the MCP page — what the public MCP server offers and what it does not, its
// endpoint (`WEB_PUBLIC_MCP_URL`, read per request) and each supported client's setup to copy,
// built from that endpoint, and the way for a client that reads only text (llms.txt). Without an
// endpoint the page says the address is not published yet; while the API cannot be read it leaves
// the site owner's name out and keeps everything else. The client formats were checked
// against each client's documentation; `data/setup.ts` names the date.
import { readPublicMcpUrl } from "../../config";

export { McpTemplate } from "./templates/mcp";

/**
 * The public MCP server's endpoint from `WEB_PUBLIC_MCP_URL`, read on every call so the running
 * server's environment decides; null when unset. Throws for an invalid value, naming the variable.
 */
export function publicMcpEndpoint(): string | null {
  return readPublicMcpUrl(process.env);
}
