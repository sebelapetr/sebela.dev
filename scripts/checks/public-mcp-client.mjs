// A small client of the public MCP server for the stack smoke checks (production-stack.e2e.mjs,
// web-stack.e2e.mjs): one HTTP request to the server's published loopback port with the Host header
// the caller chooses (`fetch` cannot send another Host, and the server refuses a Host that is not
// its base URL's), the JSON-RPC messages of the legacy, session-based revision, and the exchange
// every check makes: initialize, the initialized notification, tools/list and one tools/call.
// Plain Node with no dependencies.

import assert from "node:assert/strict";
import http from "node:http";

/** The legacy revision the checks speak: the session-based one every client falls back to. */
export const MCP_REVISION = "2025-11-25";
const JSON_HEADERS = {
  accept: "application/json, text/event-stream",
  "content-type": "application/json",
};

/** The `initialize` request of a client that names itself as a stack check. */
export const INITIALIZE = {
  id: 1,
  method: "initialize",
  params: {
    protocolVersion: MCP_REVISION,
    capabilities: {},
    clientInfo: { name: "stack-smoke", version: "1" },
  },
};

/**
 * The names among `names` (environment variables of a container) that look like a credential or a
 * database, storage or model setting. `GPG_KEY` is allowed: the Python base image sets it to the
 * public key id it verifies its own Python source with, which is not a secret. Any other name is
 * judged by the pattern alone.
 */
export function credentialLikeNames(names) {
  const baseImage = new Set(["GPG_KEY"]);
  return names.filter(
    (name) =>
      !baseImage.has(name) &&
      /TOKEN|SECRET|PASSWORD|KEY|DATABASE|POSTGRES|STORAGE|ANTHROPIC|LANGSMITH/.test(name),
  );
}

/** The headers and body of one JSON-RPC message, with the session once there is one. */
export function rpc(message, session) {
  return {
    headers:
      session === undefined
        ? JSON_HEADERS
        : { ...JSON_HEADERS, "mcp-session-id": session, "mcp-protocol-version": MCP_REVISION },
    body: JSON.stringify({ jsonrpc: "2.0", ...message }),
  };
}

/**
 * The client of the server published on `host` and `port` (the host's loopback interface) whose
 * base URL is `base`, a URL: its `host` is the Host header of every request unless one is given.
 */
export function publicMcpClient({ host, port, base }) {
  /**
   * One request. Gives the status, the headers and the text, and the JSON of the body (null when
   * it is none).
   */
  function direct({ method = "GET", pathname = "/", hostHeader = base.host, headers = {}, body }) {
    return new Promise((resolve, reject) => {
      const request = http.request(
        {
          host,
          port,
          method,
          path: pathname,
          headers: {
            host: hostHeader,
            ...headers,
            ...(body === undefined ? {} : { "content-length": Buffer.byteLength(body) }),
          },
          timeout: 15_000,
        },
        (response) => {
          const chunks = [];
          response.on("data", (chunk) => chunks.push(chunk));
          response.on("end", () => {
            const text = Buffer.concat(chunks).toString("utf8");
            let json = null;
            try {
              json = JSON.parse(text);
            } catch {
              // Not JSON: the status says enough.
            }
            resolve({ status: response.statusCode, headers: response.headers, text, json });
          });
        },
      );
      request.on("error", reject);
      request.on("timeout", () => request.destroy(new Error("the public MCP server timed out")));
      request.end(body);
    });
  }

  const post = (message, session) =>
    direct({ method: "POST", pathname: "/mcp", ...rpc(message, session) });

  /**
   * One legacy session: initialize, the initialized notification, tools/list and a tools/call of
   * `get_profile`. Asserts what every stack answers the same (the handshake and the read-only tool
   * list) and gives the tool names and the call's answer, which depends on the AI service.
   */
  async function session() {
    const opened = await post(INITIALIZE);
    assert.equal(opened.status, 200, `initialize answers 200, got ${String(opened.status)}`);
    assert.equal(opened.json?.result?.protocolVersion, MCP_REVISION);
    const id = opened.headers["mcp-session-id"];
    assert.ok(typeof id === "string" && id.length > 0, "initialize opens a session");
    const initialized = await post({ method: "notifications/initialized" }, id);
    assert.equal(initialized.status, 202, "the initialized notification is accepted");
    const listed = await post({ id: 2, method: "tools/list" }, id);
    assert.equal(listed.status, 200, "tools/list answers 200");
    const names = (listed.json?.result?.tools ?? []).map((tool) => tool.name);
    assert.ok(names.includes("get_profile"), "the tools include get_profile");
    assert.ok(
      names.every((name) => /^(?:get|list)_/.test(name)) &&
        !names.some((name) => /search|contact|chat/.test(name)),
      `only read tools are offered: ${names.join(", ")}`,
    );
    const called = await post(
      { id: 3, method: "tools/call", params: { name: "get_profile", arguments: {} } },
      id,
    );
    return { session: id, names, called };
  }

  return { direct, post, session, rpc, INITIALIZE };
}
