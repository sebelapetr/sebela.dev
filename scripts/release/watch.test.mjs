// Behaviour of the production checker infra/scripts/watch.sh (infra/README.md, "Watching
// production"): its settings, the thresholds of the app, stack and disk groups just over and just
// under, the last deployment's outcome, the two-run rule, the reminders, the skip while a
// deployment holds its lock, and what a heartbeat ping carries. The real script runs with a fake docker, df, curl and date first on PATH
// (fixtures/fake-watch-tools/) in a sandbox with a state folder and an nginx access log
// (fixtures/watch-sandbox.mjs).

import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";

import {
  containerId,
  createSandbox,
  HEARTBEAT_IDS,
  healthyContainers,
} from "./fixtures/watch-sandbox.mjs";

const HOUR = 3600;
const GIB = 1024 * 1024; // in KiB, as df -k counts

let sandbox;

beforeEach(async () => {
  sandbox = await createSandbox();
});

afterEach(() => sandbox.close());

const watch = (options) => sandbox.run(options);

const HEALTHY = [
  { group: "app", fail: false },
  { group: "stack", fail: false },
  { group: "disk", fail: false },
];

/** The pings of a run without those of the groups not named. */
const pingsOf = (result, group) => result.pings.filter((ping) => ping.group === group);

function assertNoSecret(result) {
  for (const id of Object.values(HEARTBEAT_IDS)) {
    assert.equal(result.stdout.includes(id), false, "no heartbeat address on standard output");
    assert.equal(result.stderr.includes(id), false, "no heartbeat address on standard error");
    for (const call of result.calls) {
      assert.equal(
        JSON.stringify(call.args).includes(id),
        false,
        "no heartbeat address in arguments",
      );
    }
  }
}

/**
 * Runs the checker twice with the same scenario: the first run sees the condition once and still
 * pings healthy; the second opens the failure. Resolves with the second run's pings of `group`.
 */
async function opensAfterTwoRuns(group, { setUp = () => {} } = {}) {
  setUp();
  const first = await watch();
  assert.equal(first.status, 0, first.stderr);
  assert.deepEqual(pingsOf(first, group), [{ group, fail: false }], "the first run is not enough");
  setUp();
  const second = await watch();
  assert.equal(second.status, 0, second.stderr);
  assertNoSecret(second);
  return pingsOf(second, group);
}

/** Runs the checker twice and checks that `group` stays healthy. */
async function staysHealthy(group, { setUp = () => {} } = {}) {
  for (let run = 0; run < 2; run += 1) {
    setUp();
    const result = await watch();
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(pingsOf(result, group), [{ group, fail: false }]);
  }
}

/** API request log lines: `count` requests of `status` to `route`, `ago` seconds ago. */
const requests = (count, status, { ago = 60, route = "/v1/profile", method = "GET" } = {}) =>
  Array.from({ length: count }, () => [ago, `${method} ${route} ${status} 12ms`]);

function apiLog(entries, { stderr = [] } = {}) {
  sandbox.containers({
    api: { stdout: sandbox.dockerLines(entries), stderr: sandbox.dockerLines(stderr) },
  });
}

/** Site access log entries: `count` requests answered `status`, `ago` seconds ago. */
const visits = (count, status, { ago = 60, path: route = "/" } = {}) =>
  Array.from({ length: count }, () => [ago, `GET ${route} HTTP/1.1`, status]);

describe("settings", () => {
  it("runs with every setting and pings each heartbeat healthy", async () => {
    const result = await watch();
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(result.pings, HEALTHY);
    assertNoSecret(result);
  });

  it("sends a healthy ping without a body, the address only on curl's standard input", async () => {
    const result = await watch();
    const pings = result.calls.filter(({ tool }) => tool === "curl");
    assert.equal(pings.length, 3);
    for (const ping of pings) {
      assert.equal(ping.body, null);
      assert.equal(ping.url.endsWith("/fail"), false);
    }
    assertNoSecret(result);
  });

  for (const name of [
    "WATCH_APP_HEARTBEAT_URL",
    "WATCH_STACK_HEARTBEAT_URL",
    "WATCH_DISK_HEARTBEAT_URL",
    "WATCH_NGINX_ACCESS_LOG",
  ]) {
    it(`refuses to run without ${name}, naming it, before anything runs`, async () => {
      sandbox.settings({ [name]: undefined });
      const result = await watch();
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, new RegExp(name));
      assert.deepEqual(result.calls, []);
    });

    it(`refuses a placeholder in ${name}`, async () => {
      sandbox.settings({ [name]: "replace-with-something" });
      const result = await watch();
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, new RegExp(name));
      assert.deepEqual(result.calls, []);
    });
  }

  it("refuses an access log it cannot read, naming the setting", async () => {
    sandbox.settings({ WATCH_NGINX_ACCESS_LOG: path.join(sandbox.dir, "absent.log") });
    const result = await watch();
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /WATCH_NGINX_ACCESS_LOG/);
    assert.deepEqual(result.calls, []);
  });

  for (const name of ["DEPLOY_ENV_FILE", "DEPLOY_STATE_DIR"]) {
    it(`refuses to run without ${name}, naming it`, async () => {
      const result = await watch({ env: { [name]: "" } });
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, new RegExp(name));
      assert.deepEqual(result.calls, []);
    });
  }

  it("refuses arguments", async () => {
    const result = await watch({ args: ["now"] });
    assert.notEqual(result.status, 0);
    assert.deepEqual(result.calls, []);
  });

  it("does not run while another run holds its lock", async () => {
    const holder = holdLock(path.join(sandbox.stateDir, "watch.lock"));
    try {
      await waitForLock(path.join(sandbox.stateDir, "watch.lock"));
      const result = await watch();
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stderr, /another run/);
      assert.deepEqual(result.calls, []);
    } finally {
      holder.kill();
    }
  });
});

describe("the API's 5xx rate", () => {
  it("opens at 5 server errors in 5 minutes", async () => {
    const pings = await opensAfterTwoRuns("app", {
      setUp: () => apiLog([...requests(400, 200), ...requests(5, 500, { ago: 290 })]),
    });
    assert.deepEqual(pings, [{ group: "app", fail: true, body: "api_5xx=5/5m" }]);
  });

  it("stays healthy at 4 in 5 minutes, with older ones outside that window", async () => {
    await staysHealthy("app", {
      setUp: () =>
        apiLog([
          ...requests(400, 200),
          ...requests(4, 502, { ago: 200 }),
          ...requests(3, 500, { ago: 400 }),
        ]),
    });
  });

  it("opens at 2 % of at least 50 requests in 15 minutes", async () => {
    const pings = await opensAfterTwoRuns("app", {
      setUp: () => apiLog([...requests(49, 200), ...requests(1, 500, { ago: 800 })]),
    });
    assert.deepEqual(pings, [{ group: "app", fail: true, body: "api_5xx_rate=1/50/15m" }]);
  });

  it("stays healthy below 2 % or below 50 requests", async () => {
    await staysHealthy("app", {
      setUp: () => apiLog([...requests(50, 200), ...requests(1, 500, { ago: 800 })]),
    });
    await staysHealthy("app", {
      setUp: () => apiLog([...requests(48, 200), ...requests(1, 500, { ago: 800 })]),
    });
  });

  it("ignores requests older than 15 minutes", async () => {
    await staysHealthy("app", {
      setUp: () => apiLog([...requests(40, 200), ...requests(20, 500, { ago: 905 })]),
    });
  });

  it("leaves out the chat's 503 answers", async () => {
    await staysHealthy("app", {
      setUp: () =>
        apiLog([
          ...requests(30, 503, { route: "/v1/chat/conversation/messages", method: "POST" }),
          ...requests(10, 503, { route: "/v1/chat/conversation" }),
          ...requests(400, 200),
        ]),
    });
  });

  it("leaves out the container's health checks", async () => {
    const pings = await opensAfterTwoRuns("app", {
      setUp: () =>
        apiLog([
          ...requests(100, 200, { route: "/health" }),
          ...requests(1, 500, { ago: 600 }),
          ...requests(49, 200),
        ]),
    });
    assert.deepEqual(pings, [{ group: "app", fail: true, body: "api_5xx_rate=1/50/15m" }]);
  });

  it("counts other 503 answers", async () => {
    const pings = await opensAfterTwoRuns("app", {
      setUp: () => apiLog([...requests(400, 200), ...requests(5, 503)]),
    });
    assert.deepEqual(pings, [{ group: "app", fail: true, body: "api_5xx=5/5m" }]);
  });
});

describe("the website's 5xx rate", () => {
  it("opens at 5 server errors in 5 minutes", async () => {
    const pings = await opensAfterTwoRuns("app", {
      setUp: () => sandbox.access([...visits(400, 200), ...visits(5, 502, { ago: 290 })]),
    });
    assert.deepEqual(pings, [{ group: "app", fail: true, body: "web_5xx=5/5m" }]);
  });

  it("stays healthy at 4 in 5 minutes", async () => {
    await staysHealthy("app", {
      setUp: () =>
        sandbox.access([
          ...visits(400, 200),
          ...visits(4, 504, { ago: 200 }),
          ...visits(2, 500, { ago: 400 }),
        ]),
    });
  });

  it("opens at 2 % of at least 50 requests in 15 minutes", async () => {
    const pings = await opensAfterTwoRuns("app", {
      setUp: () => sandbox.access([...visits(49, 200), ...visits(1, 500, { ago: 800 })]),
    });
    assert.deepEqual(pings, [{ group: "app", fail: true, body: "web_5xx_rate=1/50/15m" }]);
  });

  it("stays healthy below 2 % or below 50 requests", async () => {
    await staysHealthy("app", {
      setUp: () => sandbox.access([...visits(50, 200), ...visits(1, 500, { ago: 800 })]),
    });
    await staysHealthy("app", {
      setUp: () => sandbox.access([...visits(48, 200), ...visits(1, 500, { ago: 800 })]),
    });
  });

  it("reads the time zone of each line", async () => {
    const pings = await opensAfterTwoRuns("app", {
      setUp: () =>
        sandbox.access([...visits(400, 200), ...visits(5, 500, { ago: 100 })], { zone: 60 }),
    });
    assert.deepEqual(pings, [{ group: "app", fail: true, body: "web_5xx=5/5m" }]);
    await staysHealthy("app", {
      setUp: () =>
        sandbox.access([...visits(400, 200), ...visits(5, 500, { ago: 1000 })], { zone: -120 }),
    });
  });

  it("leaves out the chat relay's 503 answers: 4 others stay healthy", async () => {
    await staysHealthy("app", {
      setUp: () =>
        sandbox.access([
          ...visits(400, 200),
          ...visits(30, 503, { path: "/api/chat/conversation/messages" }),
          ...visits(4, 503),
        ]),
    });
  });

  it("counts 503 answers outside the chat relay: 5 open", async () => {
    const pings = await opensAfterTwoRuns("app", {
      setUp: () =>
        sandbox.access([
          ...visits(400, 200),
          ...visits(30, 503, { path: "/api/chat/conversation/messages" }),
          ...visits(5, 503),
        ]),
    });
    assert.deepEqual(pings, [{ group: "app", fail: true, body: "web_5xx=5/5m" }]);
  });

  it("leaves out the closed internal route", async () => {
    await staysHealthy("app", {
      setUp: () =>
        sandbox.access([
          ...visits(200, 404, { path: "/internal/revalidate" }),
          ...visits(1, 500, { ago: 800 }),
          ...visits(48, 200),
        ]),
    });
  });
});

describe("unhandled exceptions", () => {
  /** Records the names once, so they are no longer new, then a quiet run 30 minutes later. */
  async function seen(lines) {
    sandbox.containers({ api: { stdout: sandbox.dockerLines(lines) } });
    assert.equal((await watch()).status, 0);
    sandbox.advance(1800);
    sandbox.containers({ api: { stdout: [] } });
    assert.equal((await watch()).status, 0);
  }

  const apiError = (ago, name = "TypeError") => [
    ago,
    `error POST /v1/profile: ${name}: fictional message with visitor text`,
  ];

  it("opens at 3 in 15 minutes across the services", async () => {
    await seen([apiError(60), [60, "error GET /x: RangeError: y"]]);
    const pings = await opensAfterTwoRuns("app", {
      setUp: () => {
        sandbox.containers({
          api: { stdout: sandbox.dockerLines([apiError(800), apiError(30)]) },
          web: { stderr: sandbox.dockerLines([[100, "Error: nothing new here"]]) },
        });
      },
    });
    assert.deepEqual(pings, [
      { group: "app", fail: true, body: "exceptions=3/15m exception_new=1" },
    ]);
  });

  it("stays healthy at 2 in 15 minutes of names already seen", async () => {
    await seen([apiError(60)]);
    await staysHealthy("app", {
      setUp: () =>
        sandbox.containers({
          api: { stdout: sandbox.dockerLines([apiError(800), apiError(30), apiError(950)]) },
        }),
    });
  });

  it("opens at one exception of a name not seen in 24 hours", async () => {
    await seen([apiError(60)]);
    sandbox.advance(23 * HOUR);
    await staysHealthy("app", {
      setUp: () => sandbox.containers({ api: { stdout: sandbox.dockerLines([apiError(30)]) } }),
    });
    sandbox.advance(25 * HOUR);
    const pings = await opensAfterTwoRuns("app", {
      setUp: () => sandbox.containers({ api: { stdout: sandbox.dockerLines([apiError(30)]) } }),
    });
    assert.deepEqual(pings, [{ group: "app", fail: true, body: "exception_new=1" }]);
  });

  it("counts a website error with its stack once, and not its warnings or standard output", async () => {
    const pings = await opensAfterTwoRuns("app", {
      setUp: () =>
        sandbox.containers({
          web: {
            stdout: sandbox.dockerLines([[60, "TypeError: on standard output"]]),
            stderr: sandbox.dockerLines([
              [60, " ⨯ TypeError: Cannot read properties of undefined"],
              [60, "    at render (/app/server.js:1:1)"],
              [60, "    at next (/app/server.js:2:2) {"],
              [60, "  digest: '123'"],
              [60, "}"],
              [50, "The content cache served a stale answer"],
            ]),
          },
        }),
    });
    assert.deepEqual(pings, [{ group: "app", fail: true, body: "exception_new=1" }]);
  });

  it("counts an AI service error with its traceback once, a chained traceback once", async () => {
    sandbox.scenario({ aiService: true });
    const traceback = (name) => [
      "Traceback (most recent call last):",
      '  File "/app/x.py", line 1, in f',
      "    raise KeyError('x')",
      "KeyError: 'x'",
      "",
      "During handling of the above exception, another exception occurred:",
      "",
      "Traceback (most recent call last):",
      '  File "/app/y.py", line 2, in g',
      `${name}: fictional`,
    ];
    const lines = [
      "INFO:     Started server process [1]",
      "ERROR:    Exception in ASGI application",
      ...traceback("ValueError"),
      "INFO:     a request",
      ...traceback("httpx.ConnectError"),
      "ERROR:    a message without a traceback",
    ];
    const setUp = () =>
      sandbox.containers({
        "ai-service": { stdout: [], stderr: sandbox.dockerLines(lines.map((line) => [60, line])) },
      });
    const pings = await opensAfterTwoRuns("app", { setUp });
    assert.deepEqual(pings, [
      { group: "app", fail: true, body: "exceptions=3/15m exception_new=3" },
    ]);
  });

  it("resolves when a healthy run follows", async () => {
    await opensAfterTwoRuns("app", {
      setUp: () => sandbox.containers({ api: { stdout: sandbox.dockerLines([apiError(30)]) } }),
    });
    sandbox.advance(1800);
    const result = await watch();
    assert.deepEqual(pingsOf(result, "app"), [{ group: "app", fail: false }]);
  });
});

describe("containers", () => {
  for (const [state, fields] of [
    ["missing", null],
    ["exited", { status: "exited", health: "unhealthy" }],
    ["unhealthy", { status: "running", health: "unhealthy" }],
    ["starting", { status: "running", health: "starting" }],
  ]) {
    it(`opens when a container is ${state} in 2 runs in a row`, async () => {
      const pings = await opensAfterTwoRuns("stack", {
        setUp: () => sandbox.containers({ "mcp-admin": fields }),
      });
      assert.deepEqual(pings, [{ group: "stack", fail: true, body: "mcp_admin_down=2" }]);
    });
  }

  it("does not open when a container recovers after one run", async () => {
    sandbox.containers({ api: { health: "unhealthy" } });
    assert.deepEqual(pingsOf(await watch(), "stack"), [{ group: "stack", fail: false }]);
    sandbox.containers({ api: { health: "healthy" } });
    assert.deepEqual(pingsOf(await watch(), "stack"), [{ group: "stack", fail: false }]);
    sandbox.containers({ api: { health: "unhealthy" } });
    assert.deepEqual(pingsOf(await watch(), "stack"), [{ group: "stack", fail: false }]);
  });

  it("checks the AI service only when its profile is on", async () => {
    sandbox.scenario({ aiService: false, containers: healthyContainers({ aiService: true }) });
    await staysHealthy("stack");
    sandbox.scenario({ aiService: true, containers: healthyContainers() });
    const pings = await opensAfterTwoRuns("stack");
    assert.deepEqual(pings, [{ group: "stack", fail: true, body: "ai_service_down=2" }]);
  });

  it("opens on a restart of the same container, and resolves after 15 minutes", async () => {
    assert.equal((await watch()).status, 0);
    const pings = await opensAfterTwoRuns("stack", {
      setUp: () => sandbox.containers({ web: { restarts: 2 } }),
    });
    assert.deepEqual(pings, [{ group: "stack", fail: true, body: "web_restarts=2" }]);
    sandbox.advance(900);
    assert.deepEqual(pingsOf(await watch(), "stack"), [{ group: "stack", fail: false }]);
  });

  it("does not count the restarts of a recreated container", async () => {
    assert.equal((await watch()).status, 0);
    await staysHealthy("stack", {
      setUp: () => sandbox.containers({ web: { id: containerId("recreated web"), restarts: 3 } }),
    });
  });

  it("reports every container down when Docker cannot be reached", async () => {
    const pings = await opensAfterTwoRuns("stack", {
      setUp: () => sandbox.scenario({ down: true }),
    });
    assert.deepEqual(pings, [
      {
        group: "stack",
        fail: true,
        body: "postgres_down=2 api_down=2 web_down=2 mcp_admin_down=2",
      },
    ]);
  });
});

describe("free disk", () => {
  const disk = (avail, size) => sandbox.scenario({ disks: { default: { size, avail } } });

  it("checks the filesystems of Docker's data and of the state folder", async () => {
    const result = await watch();
    const call = result.calls.find(({ tool }) => tool === "df");
    assert.deepEqual(call.args, ["-P", "-k", sandbox.dockerRoot, sandbox.stateDir]);
  });

  it("warns below 15 % free after 2 runs", async () => {
    const pings = await opensAfterTwoRuns("disk", {
      setUp: () => disk(15 * GIB - 1, 100 * GIB),
    });
    assert.deepEqual(pings, [{ group: "disk", fail: true, body: "disk_low=14%/14G" }]);
  });

  it("stays healthy at 15 % and 5 GB free", async () => {
    await staysHealthy("disk", { setUp: () => disk(15 * GIB, 100 * GIB) });
    await staysHealthy("disk", { setUp: () => disk(5 * GIB, 20 * GIB) });
  });

  it("warns below 5 GB free", async () => {
    const pings = await opensAfterTwoRuns("disk", {
      setUp: () => disk(5 * GIB - 1, 20 * GIB),
    });
    assert.deepEqual(pings, [{ group: "disk", fail: true, body: "disk_low=24%/4G" }]);
  });

  it("reports the filesystem with the least free space", async () => {
    const pings = await opensAfterTwoRuns("disk", {
      setUp: () =>
        sandbox.scenario({
          disks: {
            [sandbox.dockerRoot]: { size: 100 * GIB, avail: 50 * GIB },
            [sandbox.stateDir]: { size: 100 * GIB, avail: 10 * GIB },
          },
        }),
    });
    assert.deepEqual(pings, [{ group: "disk", fail: true, body: "disk_low=10%/10G" }]);
  });

  it("is critical below 5 % at once, and reminds every hour", async () => {
    disk(5 * GIB - 1, 100 * GIB);
    const first = await watch();
    assert.deepEqual(pingsOf(first, "disk"), [
      { group: "disk", fail: true, body: "disk_critical=4%/4G" },
    ]);
    sandbox.advance(HOUR - 300);
    assert.deepEqual(pingsOf(await watch(), "disk"), []);
    sandbox.advance(300);
    assert.deepEqual(pingsOf(await watch(), "disk"), [
      { group: "disk", fail: true, body: "disk_critical=4%/4G" },
    ]);
    disk(5 * GIB, 100 * GIB);
    assert.deepEqual(pingsOf(await watch(), "disk"), []);
  });

  it("reports unknown free space when df gives no answer", async () => {
    const pings = await opensAfterTwoRuns("disk", {
      setUp: () => sandbox.scenario({ dfFails: true }),
    });
    assert.deepEqual(pings, [{ group: "disk", fail: true, body: "disk_unknown=1" }]);
  });

  it("is not critical at 5 %", async () => {
    disk(5 * GIB, 100 * GIB);
    assert.deepEqual(pingsOf(await watch(), "disk"), [{ group: "disk", fail: false }]);
  });
});

describe("de-duplication", () => {
  const failing = () => sandbox.containers({ api: null });

  it("sends nothing while the failure lasts, then a reminder after 6 hours", async () => {
    await opensAfterTwoRuns("stack", { setUp: failing });
    for (let run = 0; run < 3; run += 1) {
      sandbox.advance(300);
      assert.deepEqual(pingsOf(await watch(), "stack"), []);
    }
    sandbox.advance(6 * HOUR - 4 * 300);
    assert.deepEqual(pingsOf(await watch(), "stack"), [], "not before 6 hours");
    sandbox.advance(300);
    assert.deepEqual(pingsOf(await watch(), "stack"), [
      { group: "stack", fail: true, body: "api_down=7" },
    ]);
    sandbox.advance(300);
    assert.deepEqual(pingsOf(await watch(), "stack"), []);
  });

  it("sends a new failure when another condition starts", async () => {
    await opensAfterTwoRuns("stack", { setUp: failing });
    sandbox.containers({ web: { health: "unhealthy" } });
    assert.deepEqual(pingsOf(await watch(), "stack"), []);
    assert.deepEqual(pingsOf(await watch(), "stack"), [
      { group: "stack", fail: true, body: "api_down=4 web_down=2" },
    ]);
  });

  it("resolves with a healthy ping, and the next failure needs 2 runs again", async () => {
    await opensAfterTwoRuns("stack", { setUp: failing });
    sandbox.scenario();
    assert.deepEqual(pingsOf(await watch(), "stack"), [{ group: "stack", fail: false }]);
    await opensAfterTwoRuns("stack", { setUp: failing });
  });

  it("keeps the groups apart", async () => {
    await opensAfterTwoRuns("stack", { setUp: failing });
    const result = await watch();
    assert.deepEqual(result.pings, [
      { group: "app", fail: false },
      { group: "disk", fail: false },
    ]);
  });

  it("tries a failure again when the heartbeat did not take it", async () => {
    failing();
    await watch();
    sandbox.scenario({ ...sandbox.current(), pingStatus: 500 });
    const refused = await watch();
    assert.notEqual(refused.status, 0);
    assert.match(refused.stderr, /stack heartbeat was not accepted \(HTTP 500\)/);
    assertNoSecret(refused);
    sandbox.scenario({ ...sandbox.current(), pingStatus: 200 });
    assert.deepEqual(pingsOf(await watch(), "stack"), [
      { group: "stack", fail: true, body: "api_down=3" },
    ]);
  });
});

describe("during a deployment", () => {
  let holder;

  async function holdDeployLock() {
    const lock = path.join(sandbox.stateDir, "lock");
    holder = holdLock(lock);
    await waitForLock(lock);
  }

  afterEach(() => holder?.kill());

  it("skips the container and 5xx checks", async () => {
    await holdDeployLock();
    sandbox.containers({ "mcp-admin": null, web: { health: "starting" } });
    apiLog([...requests(400, 200), ...requests(20, 503)]);
    sandbox.access(visits(20, 502));
    for (let run = 0; run < 3; run += 1) {
      const result = await watch();
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(result.pings, HEALTHY);
      assert.equal(
        result.calls.some(({ tool, args }) => tool === "docker" && args[0] === "inspect"),
        false,
        "no container is inspected",
      );
    }
  });

  it("still checks exceptions and disk", async () => {
    await holdDeployLock();
    sandbox.scenario({ disks: { default: { size: 100 * GIB, avail: GIB } } });
    sandbox.containers({
      api: { stdout: sandbox.dockerLines([[30, "error GET /x: TypeError: y"]]) },
    });
    await watch();
    const result = await watch();
    assert.deepEqual(result.pings, [
      { group: "app", fail: true, body: "exception_new=1" },
      { group: "stack", fail: false },
    ]);
  });

  it("does not count a skipped run toward the 2-run rule", async () => {
    sandbox.containers({ api: null });
    assert.deepEqual(pingsOf(await watch(), "stack"), [{ group: "stack", fail: false }]);
    await holdDeployLock();
    assert.deepEqual(pingsOf(await watch(), "stack"), [{ group: "stack", fail: false }]);
    holder.kill();
    await waitForRelease(path.join(sandbox.stateDir, "lock"));
    assert.deepEqual(pingsOf(await watch(), "stack"), [
      { group: "stack", fail: true, body: "api_down=2" },
    ]);
  });

  it("keeps an open failure open without a ping", async () => {
    await opensAfterTwoRuns("stack", { setUp: () => sandbox.containers({ api: null }) });
    await holdDeployLock();
    assert.deepEqual(pingsOf(await watch(), "stack"), []);
  });
});

describe("after a deployment", () => {
  const errors = (ago) => {
    apiLog([...requests(400, 200), ...requests(5, 503, { ago })]);
    sandbox.access([...visits(400, 200), ...visits(5, 502, { ago })]);
  };

  it("leaves out the 5xx answers of a deployment that ended between two runs", async () => {
    assert.equal((await watch()).status, 0);
    sandbox.deployedAgo(200);
    await staysHealthy("app", { setUp: () => errors(150) });
  });

  it("leaves out 5xx answers up to 2 minutes after the deployment's end", async () => {
    assert.equal((await watch()).status, 0);
    sandbox.deployedAgo(200);
    assert.equal((await watch()).status, 0);
    sandbox.advance(300);
    await staysHealthy("app", { setUp: () => errors(190) });
  });

  it("counts 5xx answers after the deployment's end and its grace", async () => {
    assert.equal((await watch()).status, 0);
    sandbox.deployedAgo(200);
    assert.equal((await watch()).status, 0);
    sandbox.advance(300);
    const pings = await opensAfterTwoRuns("app", { setUp: () => errors(170) });
    assert.deepEqual(pings, [{ group: "app", fail: true, body: "api_5xx=5/5m web_5xx=5/5m" }]);
  });

  it("leaves out 5xx answers of a deployment it saw running, up to the run after it", async () => {
    const lock = path.join(sandbox.stateDir, "lock");
    const holder = holdLock(lock);
    try {
      await waitForLock(lock);
      assert.equal((await watch()).status, 0);
    } finally {
      holder.kill();
    }
    await waitForRelease(lock);
    sandbox.advance(300);
    await staysHealthy("app", { setUp: () => errors(30) });
  });

  it("counts a restart of a container the deployment kept, even in the run after it", async () => {
    assert.equal((await watch()).status, 0);
    sandbox.deployedAgo(100);
    const pings = await opensAfterTwoRuns("stack", {
      setUp: () => sandbox.containers({ web: { restarts: 2 } }),
    });
    assert.deepEqual(pings, [{ group: "stack", fail: true, body: "web_restarts=2" }]);
  });

  it("counts a crash first seen in the run after the one that found the deployment over", async () => {
    const lock = path.join(sandbox.stateDir, "lock");
    assert.equal((await watch()).status, 0);
    const holder = holdLock(lock);
    try {
      await waitForLock(lock);
      assert.equal((await watch()).status, 0);
    } finally {
      holder.kill();
    }
    await waitForRelease(lock);
    sandbox.advance(300);
    assert.equal((await watch()).status, 0, "this run finds the deployment over");
    sandbox.advance(300);
    const pings = await opensAfterTwoRuns("stack", {
      setUp: () => sandbox.containers({ web: { restarts: 1 } }),
    });
    assert.deepEqual(pings, [{ group: "stack", fail: true, body: "web_restarts=1" }]);
  });

  it("counts a restart once the deployment and its grace are over", async () => {
    assert.equal((await watch()).status, 0);
    sandbox.deployedAgo(100);
    assert.equal((await watch()).status, 0);
    sandbox.advance(300);
    assert.equal((await watch()).status, 0);
    const pings = await opensAfterTwoRuns("stack", {
      setUp: () => sandbox.containers({ web: { restarts: 2 } }),
    });
    assert.deepEqual(pings, [{ group: "stack", fail: true, body: "web_restarts=2" }]);
  });
});

describe("the last deployment", () => {
  /** Writes the outcome file as deploy.sh leaves it. */
  const lastDeployment = (text) =>
    fs.writeFileSync(path.join(sandbox.stateDir, "deploy-outcome"), text);
  const outcome = (word) => lastDeployment(`${word} 2026-12-14T10:00:00Z\n`);

  for (const word of ["failed", "fallback", "rollback"]) {
    it(`opens while the last outcome is ${word}, after 2 runs`, async () => {
      const pings = await opensAfterTwoRuns("stack", { setUp: () => outcome(word) });
      assert.deepEqual(pings, [{ group: "stack", fail: true, body: `deploy_${word}=1` }]);
    });
  }

  it("stays healthy after a successful deployment, and without an outcome file", async () => {
    await staysHealthy("stack");
    await staysHealthy("stack", { setUp: () => outcome("deployed") });
  });

  it("stays open, without a repeat, until the next successful deployment resolves it", async () => {
    await opensAfterTwoRuns("stack", { setUp: () => outcome("fallback") });
    for (let run = 0; run < 3; run += 1) {
      sandbox.advance(300);
      assert.deepEqual(pingsOf(await watch(), "stack"), []);
    }
    outcome("deployed");
    sandbox.advance(300);
    assert.deepEqual(pingsOf(await watch(), "stack"), [{ group: "stack", fail: false }]);
  });

  it("treats a rollback after a failed deployment as a new condition, with its 2 runs", async () => {
    await opensAfterTwoRuns("stack", { setUp: () => outcome("failed") });
    outcome("rollback");
    assert.deepEqual(pingsOf(await watch(), "stack"), [{ group: "stack", fail: false }]);
    assert.deepEqual(pingsOf(await watch(), "stack"), [
      { group: "stack", fail: true, body: "deploy_rollback=1" },
    ]);
  });

  it("reports it with the containers in one failure", async () => {
    const pings = await opensAfterTwoRuns("stack", {
      setUp: () => {
        outcome("failed");
        sandbox.containers({ api: null });
      },
    });
    assert.deepEqual(pings, [{ group: "stack", fail: true, body: "api_down=2 deploy_failed=1" }]);
  });

  it("is still read while a deployment holds its lock", async () => {
    assert.deepEqual(await opensAfterTwoRuns("stack", { setUp: () => outcome("failed") }), [
      { group: "stack", fail: true, body: "deploy_failed=1" },
    ]);
    const lock = path.join(sandbox.stateDir, "lock");
    const holder = holdLock(lock);
    try {
      await waitForLock(lock);
      outcome("deployed");
      assert.deepEqual(pingsOf(await watch(), "stack"), [{ group: "stack", fail: false }]);
    } finally {
      holder.kill();
    }
  });

  it("keeps its state, and runs nothing, when the file is not of its form", async () => {
    const marker = path.join(sandbox.dir, "ran");
    await opensAfterTwoRuns("stack", { setUp: () => outcome("failed") });
    for (const text of [
      "",
      "deployed\n",
      "succeeded 2026-12-14T10:00:00Z\n",
      `$(touch \${IFS}${marker}) 2026-12-14T10:00:00Z\n`,
      "deployed 2026-12-14T10:00:00Z extra\n",
    ]) {
      lastDeployment(text);
      const result = await watch();
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(pingsOf(result, "stack"), [], `still open with ${JSON.stringify(text)}`);
      assert.match(result.stderr, /the outcome of the last deployment cannot be read/);
      assert.equal(result.stderr.includes("succeeded"), false, "the file's text is not printed");
    }
    assert.equal(fs.existsSync(marker), false, "nothing in the file ran");
  });
});

describe("the state", () => {
  it("drops damaged lines of the state file and runs on", async () => {
    const marker = path.join(sandbox.dir, "ran");
    const state = path.join(sandbox.stateDir, "watch-state");
    fs.writeFileSync(
      state,
      [
        "condition api_down x 1",
        `container web ${containerId("web")} a[$(touch\${IFS}${marker})] 0 0`,
        `group stack $(touch\${IFS}${marker})`,
        "error api:TypeError 12 13 14",
        "deploy 1 2",
        "run soon",
        "condition web_down 1 0 extra",
        "complete garbage",
        "",
      ].join("\n"),
    );
    const result = await watch();
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(result.pings, HEALTHY);
    assert.equal(fs.existsSync(marker), false, "nothing in the state file ran");
    const kept = fs.readFileSync(state, "utf8");
    for (const damaged of ["x 1", "touch", "12 13 14", "deploy 1 2", "soon", "extra", "garbage"]) {
      assert.equal(kept.includes(damaged), false, `${damaged} is dropped`);
    }
  });

  it("keeps a damaged count from opening a failure", async () => {
    fs.writeFileSync(
      path.join(sandbox.stateDir, "watch-state"),
      "condition api_down 9x 0\ncondition api_down -1 0\n",
    );
    sandbox.containers({ api: null });
    const result = await watch();
    assert.deepEqual(pingsOf(result, "stack"), [{ group: "stack", fail: false }]);
  });

  it("keeps no log text, address or setting in the state folder", async () => {
    sandbox.containers({
      api: {
        stdout: sandbox.dockerLines([[30, "error POST /v1/x: TypeError: visitor secret text"]]),
      },
    });
    sandbox.access(visits(5, 500));
    await watch();
    for (const file of fs.readdirSync(sandbox.stateDir)) {
      const text = fs.readFileSync(path.join(sandbox.stateDir, file), "utf8");
      assert.equal(text.includes("visitor secret text"), false);
      assert.equal(text.includes("/v1/x"), false);
      assert.equal(text.includes("192.0.2.10"), false);
      for (const id of Object.values(HEARTBEAT_IDS)) assert.equal(text.includes(id), false);
    }
  });
});

/** A process that holds the lock file until it is killed. */
function holdLock(lock) {
  return spawn("bash", ["-c", 'exec 9>>"$1" && flock 9 && exec sleep 30', "hold", lock], {
    stdio: "ignore",
  });
}

/** Waits until another process holds the lock file. */
async function waitForLock(lock) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (fs.existsSync(lock) && !tryLock(lock)) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error("the lock was not taken");
}

/** Waits until nobody holds the lock file. */
async function waitForRelease(lock) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (tryLock(lock)) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error("the lock was not released");
}

function tryLock(lock) {
  return spawnSync("flock", ["--nonblock", "--shared", lock, "true"]).status === 0;
}
