// Behaviour of the production smoke check (docs/release-workflow.md, "Deployment"): which
// answers of the public edge pass and which fail. A local HTTP server plays the edge.

import assert from "node:assert/strict";
import http from "node:http";
import { after, before, describe, it } from "node:test";

import { PAGES, REFUSED, smoke } from "./production-smoke.mjs";

let server;
let baseUrl;
let behaviour;
const requests = [];

const healthy = {
  page: () => [200, "text/html; charset=utf-8", "<!doctype html><title>x</title>"],
  health: () => [
    200,
    "application/json",
    JSON.stringify({ status: "ok", api: "ok", postgres: "ok" }),
  ],
  refused: () => [404, "text/html", "not found"],
};

before(async () => {
  server = http.createServer((request, response) => {
    requests.push({
      method: request.method,
      url: request.url,
      authorization: request.headers.authorization,
    });
    const pathname = new URL(request.url ?? "/", "http://edge").pathname;
    let answer;
    if (pathname === "/health") answer = behaviour.health(request);
    else if (PAGES.includes(pathname) && request.method === "GET") answer = behaviour.page(request);
    else answer = behaviour.refused(request);
    const [status, type, body] = answer;
    response.writeHead(status, { "content-type": type });
    response.end(body);
  });
  await new Promise((resolve) => server.listen(0, resolve));
  const address = server.address();
  // The test server listens on every interface, so its own address reaches it.
  baseUrl = new URL(
    `http://${address.family === "IPv6" ? `[${address.address}]` : address.address}`,
  );
  baseUrl.port = String(address.port);
  baseUrl = baseUrl.origin;
});

after(() => {
  server.close();
});

async function check(overrides = {}, options = {}) {
  behaviour = { ...healthy, ...overrides };
  requests.length = 0;
  return smoke({ baseUrl, apiKey: "a-valid-looking-key", ...options });
}

const failed = (results) => results.filter(({ ok }) => !ok).map(({ name }) => name);

describe("production smoke check", () => {
  it("passes a healthy edge that refuses the private routes", async () => {
    const results = await check();
    assert.deepEqual(failed(results), []);
    // The pages, the health route, the refused routes and the check that /mcp is only a page.
    assert.equal(results.length, PAGES.length + 1 + REFUSED.length + 1);
  });

  it("asks for the private routes with the key", async () => {
    await check();
    const privateRequests = requests.filter(({ url }) => REFUSED.some(({ path }) => url === path));
    assert.equal(privateRequests.length, REFUSED.length);
    assert.ok(
      privateRequests.every(({ authorization }) => authorization === "Bearer a-valid-looking-key"),
    );
  });

  it("covers the API's private routes, admin MCP and the website's internal routes", () => {
    const paths = REFUSED.map(({ path }) => path);
    assert.ok(paths.some((path) => path.startsWith("/v1/")));
    assert.ok(paths.some((path) => path.startsWith("/internal/")));
    assert.ok(
      REFUSED.some(({ method }) => method !== "GET"),
      "a write",
    );
  });

  it("fails when a page does not respond", async () => {
    const results = await check({ page: () => [502, "text/html", "bad gateway"] });
    assert.equal(failed(results).length, PAGES.length);
  });

  it("fails when the health route is not green", async () => {
    const unhealthy = () => [
      503,
      "application/json",
      JSON.stringify({ status: "failing", api: "ok", postgres: "failing" }),
    ];
    assert.deepEqual(failed(await check({ health: unhealthy })), ["health"]);
    const lying = () => [200, "application/json", JSON.stringify({ status: "ok", api: "failing" })];
    assert.deepEqual(failed(await check({ health: lying })), ["health"]);
  });

  for (const status of [200, 201, 204, 400, 401, 500]) {
    it(`fails when a private route answers ${status}`, async () => {
      const results = await check({ refused: () => [status, "application/json", "{}"] });
      assert.equal(failed(results).length, REFUSED.length);
    });
  }

  for (const status of [403, 404, 405]) {
    it(`counts ${status} from a private route as refused`, async () => {
      const results = await check({ refused: () => [status, "text/html", "no"] });
      assert.deepEqual(failed(results), []);
    });
  }

  it("serves the setup page at /mcp and fails when the website answers MCP there", async () => {
    assert.ok(PAGES.includes("/mcp"));
    const results = await check({
      refused: (request) =>
        request.url === "/mcp"
          ? [200, "application/json", JSON.stringify({ jsonrpc: "2.0", id: null, result: {} })]
          : [404, "text/html", "no"],
    });
    assert.deepEqual(failed(results), ["the website's /mcp page is not an MCP endpoint"]);
  });

  it("fails a check when the edge does not answer", async () => {
    const results = await smoke({ baseUrl: "http://edge.invalid", apiKey: "k", timeoutMs: 2000 });
    assert.equal(failed(results).length, results.length);
  });
});

// The public MCP server on its own address: a stand-in that speaks the legacy revision's
// exchange, as apps/mcp-public answers it.
describe("production smoke check of the public MCP server", () => {
  let mcpServer;
  let mcpUrl;
  let mcp;
  const log = [];

  const json = (response, status, body, headers = {}) => {
    response.writeHead(status, { "content-type": "application/json", ...headers });
    response.end(JSON.stringify(body));
  };

  const healthyMcp = (request, response, message) => {
    const { pathname } = new URL(request.url ?? "/", "http://mcp");
    if (pathname === "/health") return json(response, 200, { status: "ok" });
    if (pathname !== "/mcp") return json(response, 404, { error: "not found" });
    if (request.method === "GET")
      return json(response, 405, { error: "method" }, { allow: "POST" });
    if (request.method === "DELETE") return json(response, 200, {});
    if (message.method === "initialize") {
      return json(
        response,
        200,
        { jsonrpc: "2.0", id: message.id, result: { protocolVersion: "2025-11-25" } },
        { "mcp-session-id": "session-1" },
      );
    }
    if (request.headers["mcp-session-id"] !== "session-1") {
      return json(response, 400, { error: "missing_session" });
    }
    if (message.method === "notifications/initialized") {
      response.writeHead(202);
      return response.end();
    }
    return json(response, 200, {
      jsonrpc: "2.0",
      id: message.id,
      result: { tools: [{ name: "get_profile" }, { name: "list_projects" }] },
    });
  };

  before(async () => {
    mcpServer = http.createServer((request, response) => {
      let body = "";
      request.on("data", (chunk) => (body += chunk));
      request.on("end", () => {
        log.push(`${request.method} ${request.url}`);
        let message = {};
        try {
          message = JSON.parse(body || "{}");
        } catch {
          // A body that is not JSON stays an empty message.
        }
        mcp(request, response, message);
      });
    });
    await new Promise((resolve) => mcpServer.listen(0, resolve));
    const { address, family, port } = mcpServer.address();
    // The test server listens on every interface, so its own address reaches it.
    const url = new URL(`http://${family === "IPv6" ? `[${address}]` : address}`);
    url.port = String(port);
    url.pathname = "/mcp";
    mcpUrl = url.href;
  });

  after(() => {
    mcpServer.close();
  });

  async function checkMcp(handler = healthyMcp) {
    mcp = handler;
    log.length = 0;
    // The website part answers as a healthy edge.
    behaviour = { ...healthy };
    return smoke({ baseUrl, apiKey: "k", mcpUrl });
  }
  const mcpNames = [
    "mcp health",
    "mcp initialize and tools/list",
    "mcp refuses GET /mcp",
    "mcp refuses an unknown path",
  ];
  const mcpFailed = (results) => failed(results).filter((name) => name.startsWith("mcp "));

  it("passes a healthy public MCP server and does one exchange of the legacy revision", async () => {
    const results = await checkMcp();
    assert.deepEqual(failed(results), []);
    assert.deepEqual(
      results.filter(({ name }) => name.startsWith("mcp ")).map(({ name }) => name),
      mcpNames,
    );
    assert.deepEqual(
      log.filter((entry) => entry.startsWith("POST") || entry.startsWith("DELETE")),
      ["POST /mcp", "POST /mcp", "POST /mcp", "DELETE /mcp"],
    );
  });

  it("runs none of its checks without an address", async () => {
    const results = await smoke({ baseUrl, apiKey: "k" });
    assert.equal(results.filter(({ name }) => name.startsWith("mcp ")).length, 0);
  });

  it("fails when the health route is not ok", async () => {
    const results = await checkMcp((request, response, message) =>
      request.url === "/health"
        ? json(response, 503, { status: "failing" })
        : healthyMcp(request, response, message),
    );
    assert.deepEqual(mcpFailed(results), ["mcp health"]);
  });

  it("fails when initialize does not open a session", async () => {
    const results = await checkMcp((request, response, message) =>
      message.method === "initialize"
        ? json(response, 200, { jsonrpc: "2.0", id: 1, result: { protocolVersion: "2025-11-25" } })
        : healthyMcp(request, response, message),
    );
    assert.deepEqual(mcpFailed(results), ["mcp initialize and tools/list"]);
  });

  it("fails when the tool list lacks the profile tool or the call is refused", async () => {
    const lacking = await checkMcp((request, response, message) =>
      message.method === "tools/list"
        ? json(response, 200, { jsonrpc: "2.0", id: 2, result: { tools: [{ name: "other" }] } })
        : healthyMcp(request, response, message),
    );
    assert.deepEqual(mcpFailed(lacking), ["mcp initialize and tools/list"]);
    const refused = await checkMcp((request, response, message) =>
      message.method === "tools/list"
        ? json(response, 429, { error: "rate_limited" })
        : healthyMcp(request, response, message),
    );
    assert.deepEqual(mcpFailed(refused), ["mcp initialize and tools/list"]);
  });

  it("fails when GET /mcp or an unknown path is served", async () => {
    const results = await checkMcp((request, response, message) => {
      const { pathname } = new URL(request.url ?? "/", "http://mcp");
      return request.method === "GET" && pathname !== "/health"
        ? json(response, 200, { served: true })
        : healthyMcp(request, response, message);
    });
    assert.deepEqual(mcpFailed(results), ["mcp refuses GET /mcp", "mcp refuses an unknown path"]);
  });

  it("fails every check of an address that does not answer", async () => {
    const results = await smoke({
      baseUrl,
      apiKey: "k",
      mcpUrl: "http://mcp.invalid/mcp",
      timeoutMs: 2000,
    });
    assert.deepEqual(mcpFailed(results), mcpNames);
  });
});
