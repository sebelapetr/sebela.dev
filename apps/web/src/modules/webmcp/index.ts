// The WebMCP module: read-only tools an AI agent in the visitor's browser can call through WebMCP
// (`document.modelContext`): the profile, the experience, the services, the AI Roadmap and the
// case studies. `WebMcpTools` registers them once for the whole site, loading the registration only
// in a browser that supports WebMCP; `WebMcpOriginTrial` renders the optional origin-trial token
// (`WEB_WEBMCP_ORIGIN_TRIAL_TOKEN`) that enables WebMCP in Chrome; `webMcpToolResponse` answers a tool call on the website's own
// route with the public content the pages show, read through the profile module's cache. Nothing
// writes, nothing reaches the chat, and no key is involved. Server-only.
import "server-only";

import { getCaseStudy, getExperience, getHomepage, getRoadmap, getServices } from "../profile";
import { toolResponse } from "./data/tool-response";

export { WebMcpOriginTrial } from "./components/webmcp-origin-trial";
export { WebMcpTools } from "./components/webmcp-tools";

/**
 * The answer to the tool `tool` called with `searchParams`: JSON, `no-store` and `noindex`; 400 for
 * input that is not the tool's, 404 for an unknown tool, an unpublished profile or a missing case
 * study, 503 while the content cannot be read. Never throws.
 */
export function webMcpToolResponse(tool: string, searchParams: URLSearchParams): Promise<Response> {
  return toolResponse(tool, searchParams, {
    homepage: getHomepage,
    experience: getExperience,
    services: getServices,
    roadmap: getRoadmap,
    caseStudy: getCaseStudy,
  });
}
