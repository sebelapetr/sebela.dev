// Production smoke check of the public edge (docs/release-workflow.md, "Deployment"): the pages
// respond over HTTPS, the website's health route is green, and the edge refuses the API's private
// routes, admin MCP and the website's internal routes even when the request carries a key. With
// SMOKE_MCP_URL, the public MCP server's own address too: its health route, one MCP exchange
// (`initialize` and `tools/list` of the legacy revision, which need no read of the AI service) and
// the refusal of what it does not serve. Plain Node without dependencies; tested in
// production-smoke.test.mjs. Run after every deployment by the release workflow, and by the owner
// at any time:
//
//   SMOKE_BASE_URL=https://sebela.dev [SMOKE_API_KEY=<key>] \
//   [SMOKE_MCP_URL=<the MCP subdomain's https address with /mcp> [SMOKE_MCP_REQUIRED=true]] \
//     node scripts/release/production-smoke.mjs
//
// The workflow holds no application secret, so there it sends a made-up key: the edge must refuse
// these routes by path, whatever the key. The owner can repeat the check with a real API key.
// SMOKE_MCP_REQUIRED=true (the workflow sets it once the owner has switched the public MCP server
// on) makes a missing SMOKE_MCP_URL an error instead of a skipped check.

import path from "node:path";

/** Public pages that must answer 200 with HTML. */
export const PAGES = ["/", "/experience", "/cv", "/services", "/ai-roadmap", "/mcp"];

/** Requests the public edge must refuse even with a valid key. */
export const REFUSED = [
  { method: "GET", path: "/v1/audit/changes" },
  { method: "PATCH", path: "/v1/person" },
  { method: "GET", path: "/v1/authentication" },
  { method: "POST", path: "/internal/invalidation" },
];

/** The MCP revision the smoke check initializes: a legacy, session-based one. */
const MCP_REVISION = "2025-11-25";
const MCP_HEADERS = {
  accept: "application/json, text/event-stream",
  "content-type": "application/json",
};

/** Answers that show the edge did not hand the request to a private route. */
const REFUSAL = new Set([403, 404, 405]);

async function request(baseUrl, { method = "GET", path: pathname, headers = {}, body }, timeoutMs) {
  return fetch(new URL(pathname, baseUrl), {
    method,
    headers,
    body,
    redirect: "manual",
    signal: AbortSignal.timeout(timeoutMs),
  });
}

async function attempt(name, check) {
  try {
    const detail = await check();
    return { name, ok: detail === null, detail: detail ?? "ok" };
  } catch (error) {
    return { name, ok: false, detail: error instanceof Error ? error.message : String(error) };
  }
}

async function postJson(url, body, headers, timeoutMs) {
  const response = await fetch(url, {
    method: "POST",
    headers: { ...MCP_HEADERS, ...headers },
    body: JSON.stringify(body),
    redirect: "manual",
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // Not JSON: the caller reports the status.
  }
  return { response, text, json };
}

/**
 * The public MCP server's checks at `mcpUrl` (the endpoint, `https://<host>/mcp`): the health
 * route at the same origin, one session of the legacy revision (initialize, the initialized
 * notification, tools/list, then the session is closed) and the refusal of a method and a path it
 * does not serve. A client address and a Host cannot be forged from here, so those refusals are
 * the stack smoke check's.
 */
function mcpChecks(mcpUrl, timeoutMs) {
  const endpoint = new URL(mcpUrl);
  const origin = endpoint.origin;
  const checks = [];
  checks.push(
    attempt("mcp health", async () => {
      const response = await request(origin, { path: "/health" }, timeoutMs);
      const text = await response.text();
      if (response.status !== 200) return `answered ${response.status}: ${text.slice(0, 200)}`;
      return JSON.parse(text)?.status === "ok" ? null : `not ok: ${text.slice(0, 200)}`;
    }),
  );
  checks.push(
    attempt("mcp initialize and tools/list", async () => {
      const opened = await postJson(
        endpoint,
        {
          jsonrpc: "2.0",
          id: 1,
          method: "initialize",
          params: {
            protocolVersion: MCP_REVISION,
            capabilities: {},
            clientInfo: { name: "production-smoke", version: "1" },
          },
        },
        {},
        timeoutMs,
      );
      if (opened.response.status !== 200) return `initialize answered ${opened.response.status}`;
      if (typeof opened.json?.result?.protocolVersion !== "string") {
        return `initialize gave no protocol version: ${opened.text.slice(0, 200)}`;
      }
      const session = opened.response.headers.get("mcp-session-id");
      if (!session) return "initialize opened no session";
      const headers = { "mcp-session-id": session, "mcp-protocol-version": MCP_REVISION };
      try {
        const initialized = await postJson(
          endpoint,
          { jsonrpc: "2.0", method: "notifications/initialized" },
          headers,
          timeoutMs,
        );
        if (initialized.response.status !== 202) {
          return `the initialized notification answered ${initialized.response.status}`;
        }
        const listed = await postJson(
          endpoint,
          { jsonrpc: "2.0", id: 2, method: "tools/list" },
          headers,
          timeoutMs,
        );
        if (listed.response.status !== 200) return `tools/list answered ${listed.response.status}`;
        const names = listed.json?.result?.tools?.map((tool) => tool?.name);
        return Array.isArray(names) && names.includes("get_profile")
          ? null
          : `tools/list names no get_profile: ${listed.text.slice(0, 200)}`;
      } finally {
        // Closing the session is courtesy; the idle close frees it anyway.
        await fetch(endpoint, { method: "DELETE", headers, signal: AbortSignal.timeout(timeoutMs) })
          .then((response) => response.arrayBuffer())
          .catch(() => undefined);
      }
    }),
  );
  checks.push(
    attempt("mcp refuses GET /mcp", async () => {
      const response = await request(origin, { path: endpoint.pathname }, timeoutMs);
      await response.arrayBuffer();
      return response.status === 405 ? null : `answered ${response.status}`;
    }),
  );
  checks.push(
    attempt("mcp refuses an unknown path", async () => {
      const response = await request(origin, { path: "/smoke-check-no-such-path" }, timeoutMs);
      await response.arrayBuffer();
      return response.status === 404 ? null : `answered ${response.status}`;
    }),
  );
  return checks;
}

/**
 * Runs every check against `baseUrl` and returns one result per check ({ name, ok, detail }),
 * never throwing. Private routes are asked with `Authorization: Bearer <apiKey>`. With `mcpUrl`,
 * the public MCP server's endpoint, its own checks run too.
 */
export async function smoke({ baseUrl, apiKey, mcpUrl, timeoutMs = 15_000 }) {
  const checks = [];
  for (const page of PAGES) {
    checks.push(
      attempt(`page ${page}`, async () => {
        const response = await request(baseUrl, { path: page }, timeoutMs);
        await response.arrayBuffer();
        if (response.status !== 200) return `answered ${response.status}`;
        const type = response.headers.get("content-type") ?? "";
        return type.startsWith("text/html") ? null : `answered ${type || "no content type"}`;
      }),
    );
  }
  checks.push(
    attempt("health", async () => {
      const response = await request(baseUrl, { path: "/health" }, timeoutMs);
      const text = await response.text();
      if (response.status !== 200) return `answered ${response.status}: ${text.slice(0, 200)}`;
      const body = JSON.parse(text);
      const green = body?.status === "ok" && body?.api === "ok" && body?.postgres === "ok";
      return green ? null : `not green: ${text.slice(0, 200)}`;
    }),
  );
  for (const route of REFUSED) {
    checks.push(
      attempt(`refuses ${route.method} ${route.path}`, async () => {
        const write = route.method !== "GET";
        const response = await request(
          baseUrl,
          {
            ...route,
            headers: {
              authorization: `Bearer ${apiKey}`,
              ...(write ? { "content-type": "application/json" } : {}),
            },
            body: write ? "{}" : undefined,
          },
          timeoutMs,
        );
        await response.arrayBuffer();
        return REFUSAL.has(response.status) ? null : `answered ${response.status}`;
      }),
    );
  }
  checks.push(
    attempt("the website's /mcp page is not an MCP endpoint", async () => {
      const response = await request(
        baseUrl,
        { method: "POST", path: "/mcp", headers: MCP_HEADERS, body: "{}" },
        timeoutMs,
      );
      const text = await response.text();
      return text.includes('"jsonrpc"') ? "it answered with a JSON-RPC message" : null;
    }),
  );
  if (mcpUrl !== undefined) checks.push(...mcpChecks(mcpUrl, timeoutMs));
  return Promise.all(checks);
}

async function main() {
  const baseUrl = process.env.SMOKE_BASE_URL ?? "";
  if (!baseUrl.startsWith("https://")) {
    throw new Error("Set SMOKE_BASE_URL to the site's https:// address.");
  }
  const apiKey = process.env.SMOKE_API_KEY || "smoke-check-made-up-key";
  const mcpUrl = process.env.SMOKE_MCP_URL || undefined;
  if (mcpUrl !== undefined && !/^https:\/\/[^/]+\/mcp$/.test(mcpUrl)) {
    throw new Error(
      "Set SMOKE_MCP_URL to the MCP subdomain's https:// address with the /mcp path.",
    );
  }
  if (mcpUrl === undefined) {
    if (process.env.SMOKE_MCP_REQUIRED === "true") {
      throw new Error(
        "The public MCP server is switched on: set SMOKE_MCP_URL (its /mcp address).",
      );
    }
    process.stdout.write("skip mcp: SMOKE_MCP_URL is not set\n");
  }
  const results = await smoke({ baseUrl, apiKey, mcpUrl });
  for (const { name, ok, detail } of results) {
    process.stdout.write(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `: ${detail}`}\n`);
  }
  if (results.some(({ ok }) => !ok)) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  main().catch((error) => {
    process.stderr.write(`smoke: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  });
}
