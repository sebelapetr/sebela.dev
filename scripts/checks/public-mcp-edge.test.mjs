// The reference nginx configuration of the public MCP server's own host name and of the default site
// (infra/nginx/mcp.sebela.dev.conf, default-server.conf; docs/threat-model.md, row 13), checked as
// text against the app's published bounds (apps/mcp-public/AGENTS.md, Configuration and
// infra/production/.env.example): the edge limits are looser than the app's, so a flood stops before
// the app and no client the app would serve is stopped here, the forwarding header is set from the
// real peer and never appended to, bodies and slow reads are bounded, and unknown host names are
// closed. The throwaway nginx of the production stack smoke check (production-stack.e2e.mjs)
// validates the syntax and the behaviour; this test needs nothing but Node.

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";
import { describe, it } from "node:test";

const ROOT = path.join(import.meta.dirname, "..", "..");
const read = (...parts) => fs.readFileSync(path.join(ROOT, ...parts), "utf8");
/** The configuration without its comments, so a rule is judged by what nginx reads. */
const code = (text) =>
  text
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("#"))
    .join("\n");

const mcp = code(read("infra", "nginx", "mcp.sebela.dev.conf"));
const fallback = code(read("infra", "nginx", "default-server.conf"));
const example = parseEnv(read("infra", "production", ".env.example"));

/** `<requests>/<seconds>` of an app setting as requests a minute. */
const perMinute = (setting) => {
  const [requests, seconds] = setting.split("/").map(Number);
  return (requests * 60) / seconds;
};
const one = (text, pattern, what) => {
  const match = pattern.exec(text);
  assert.ok(match, `the configuration has ${what}`);
  return match;
};

describe("the MCP subdomain's site", () => {
  it("limits requests per client address above the app's request rate", () => {
    const zone = one(
      mcp,
      /limit_req_zone\s+\$binary_remote_addr\s+zone=(\w+):\d+m\s+rate=(\d+)r\/(s|m);/,
      "a request zone keyed by the connection's address",
    );
    const perMinuteEdge = Number(zone[2]) * (zone[3] === "s" ? 60 : 1);
    const app = Math.max(
      perMinute(example.MCP_PUBLIC_REQUEST_RATE_LIMIT),
      perMinute(example.MCP_PUBLIC_RATE_LIMIT),
      perMinute(example.MCP_PUBLIC_INITIALIZE_RATE_LIMIT),
    );
    assert.ok(perMinuteEdge > app, `${String(perMinuteEdge)} a minute is above the app's ${app}`);
    const use = one(
      mcp,
      /limit_req\s+zone=(\w+)\s+burst=(\d+)\s+nodelay;/,
      "limit_req with a burst",
    );
    assert.equal(use[1], zone[1], "the server uses the zone it declares");
    // Looser over every interval: the app serves up to its whole request window at once, so the
    // edge's burst plus the request it admits at once must reach that count (read from the app).
    const appWindow = Number(
      /request_rate_limit:\s*int\s*=\s*(\d+)/.exec(
        read("apps", "mcp-public", "src", "mcp_public", "config.py"),
      )?.[1],
    );
    assert.ok(appWindow >= 1, "the app's request window is read from its settings");
    assert.equal(appWindow, Number(example.MCP_PUBLIC_REQUEST_RATE_LIMIT.split("/")[0]));
    assert.ok(
      Number(use[2]) + 1 >= appWindow,
      `a burst of ${use[2]} admits ${Number(use[2]) + 1} at once, the app up to ${appWindow}`,
    );
    assert.match(mcp, /limit_req_status\s+429;/);
  });

  it("limits requests in flight per client address above the app's cap", () => {
    const zone = one(
      mcp,
      /limit_conn_zone\s+\$binary_remote_addr\s+zone=(\w+):\d+m;/,
      "a connection zone keyed by the connection's address",
    );
    const use = one(mcp, /limit_conn\s+(\w+)\s+(\d+);/, "limit_conn");
    assert.equal(use[1], zone[1]);
    assert.ok(
      Number(use[2]) > Number(example.MCP_PUBLIC_MAX_IN_FLIGHT_PER_CLIENT),
      "the edge cap is looser than the app's",
    );
    assert.match(mcp, /limit_conn_status\s+429;/);
  });

  it("sets the forwarding header from the real peer and never appends to a client's", () => {
    assert.match(mcp, /proxy_set_header\s+X-Forwarded-For\s+\$remote_addr;/);
    assert.doesNotMatch(mcp, /\$proxy_add_x_forwarded_for/);
    assert.doesNotMatch(mcp, /\$http_x_forwarded_for/);
    assert.doesNotMatch(mcp, /real_ip_header|set_real_ip_from/, "the peer is the client's own");
    assert.match(mcp, /proxy_set_header\s+Host\s+\$host;/, "the app checks the Host it is given");
  });

  it("caps the body and bounds slow headers and bodies before the app sees them", () => {
    const size = one(mcp, /client_max_body_size\s+(\d+)([km]);/, "a body cap")[0];
    const bytes = Number(/\d+/.exec(size)[0]) * (/k;$/.test(size) ? 1024 : 1024 * 1024);
    assert.ok(
      bytes >= Number(example.MCP_PUBLIC_BODY_LIMIT_BYTES),
      "the app's own 413 stays the normal answer",
    );
    assert.ok(bytes <= 1024 * 1024, "the cap is small");
    for (const directive of ["client_body_timeout", "client_header_timeout"]) {
      const seconds = Number(one(mcp, new RegExp(`${directive}\\s+(\\d+)s;`), directive)[1]);
      assert.ok(seconds >= 1 && seconds <= 30, `${directive} is short`);
    }
    assert.doesNotMatch(mcp, /proxy_request_buffering\s+off/, "a slow body never reaches the app");
    assert.match(mcp, /proxy_read_timeout\s+\d+s;/);
    assert.match(mcp, /proxy_connect_timeout\s+\d+s;/);
  });

  it("serves only /mcp and /health and closes every other path", () => {
    assert.match(mcp, /location\s+~\s+\^\/\(\?:mcp\|health\)\$\s*\{/);
    assert.match(mcp, /location\s+\/\s*\{\s*return\s+404;\s*\}/);
    assert.equal([...mcp.matchAll(/proxy_pass\s+/g)].length, 1, "one proxied location");
  });

  it("is served over TLS with the usual security headers, and redirects http", () => {
    assert.match(mcp, /listen\s+443\s+ssl;/);
    assert.match(mcp, /ssl_protocols\s+TLSv1\.2\s+TLSv1\.3;/);
    assert.match(mcp, /return\s+301\s+https:\/\//);
    for (const header of ["Strict-Transport-Security", "X-Content-Type-Options", "Cache-Control"]) {
      assert.match(mcp, new RegExp(`add_header\\s+${header}\\s`));
    }
    assert.match(mcp, /server_tokens\s+off;/);
  });

  it("names its upstream and certificate paths as placeholders only", () => {
    assert.match(mcp, /server\s+127\.0\.0\.1:replace-with-the-mcp-public-port;/);
    assert.match(mcp, /ssl_certificate\s+\S*replace-with-the-certificate;/);
    assert.match(mcp, /ssl_certificate_key\s+\S*replace-with-the-certificate-key;/);
  });
});

describe("the default site", () => {
  it("closes the connection for any other host name on port 80", () => {
    const block = one(
      fallback,
      /server\s*\{[^}]*listen\s+80\s+default_server;[^}]*\}/,
      "a default server on port 80",
    )[0];
    assert.match(block, /return\s+444;/);
    assert.match(block, /listen\s+\[::\]:80\s+default_server;/);
  });

  it("refuses the TLS handshake and closes the connection on port 443", () => {
    const block = one(
      fallback,
      /server\s*\{[^}]*listen\s+443\s+ssl\s+default_server;[^}]*\}/,
      "a default server on port 443",
    )[0];
    assert.match(block, /ssl_reject_handshake\s+on;/);
    assert.match(block, /return\s+444;/);
    assert.match(block, /listen\s+\[::\]:443\s+ssl\s+default_server;/);
    assert.doesNotMatch(block, /ssl_certificate/, "no certificate is shown to an unknown name");
  });
});

describe("the credential check of the stack smoke", async () => {
  const { credentialLikeNames } = await import("./public-mcp-client.mjs");

  it("allows the Python base image's public signing key id, GPG_KEY", () => {
    assert.deepEqual(credentialLikeNames(["PATH", "GPG_KEY", "MCP_PUBLIC_PORT"]), []);
  });

  it("still flags secret-looking and database names", () => {
    const flagged = ["API_KEY", "SERVICE_TOKEN", "APP_SECRET", "DB_PASSWORD", "DATABASE_URL"];
    assert.deepEqual(credentialLikeNames(["GPG_KEY", ...flagged]), flagged);
    assert.deepEqual(credentialLikeNames(["MY_GPG_KEY", "GPG_KEY_2"]), ["MY_GPG_KEY", "GPG_KEY_2"]);
  });
});
