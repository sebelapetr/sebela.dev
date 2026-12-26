// The sandbox the tests of infra/scripts/watch.sh run the real script in: a temporary folder with
// a fictional production environment file, the state folder, the site's nginx access log and the
// scenario of the fake docker (with the API's chat report), df, curl and date (fake-watch-tools/) first on PATH, with their
// call log. A sandbox has a clock of its own that a test moves forward (`advance`), and builds log
// lines dated relative to it. Every value is fictional.

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..", "..", "..");
const FAKE_TOOLS = path.join(import.meta.dirname, "fake-watch-tools");

export const SCRIPT = path.join(ROOT, "infra", "scripts", "watch.sh");

/** The secret part of each fictional heartbeat address. */
export const HEARTBEAT_IDS = {
  app: "fictional-app-heartbeat-id",
  stack: "fictional-stack-heartbeat-id",
  disk: "fictional-disk-heartbeat-id",
  chat: "fictional-chat-heartbeat-id",
  backup: "fictional-backup-heartbeat-id",
};
const HEARTBEAT_BASE = "https://heartbeat.example/api/v1/heartbeat";

/** The fictional heartbeat address of a group (app, stack, disk, chat, or the backup's). */
export const heartbeatUrl = (group) => `${HEARTBEAT_BASE}/${HEARTBEAT_IDS[group]}`;

/** A fictional full container ID (64 hexadecimal characters) made from a name. */
export const containerId = (name) => createHash("sha256").update(name).digest("hex");

/** The containers of a healthy stack, as the fake docker reports them. */
export function healthyContainers({ aiService = false, mcpPublic = false } = {}) {
  const names = [
    "postgres",
    "api",
    "web",
    "mcp-admin",
    ...(aiService ? ["ai-service"] : []),
    ...(mcpPublic ? ["mcp-public"] : []),
  ];
  return Object.fromEntries(
    names.map((name) => [name, { id: containerId(name), status: "running", health: "healthy" }]),
  );
}

/**
 * The line `chat-maintenance report` prints (apps/api/src/cli/chat-maintenance.ts): `configured`
 * false gives the chat-off report with zeros; otherwise the given spend, limits (default the API's
 * policy of 2 USD a day and 20 USD a month) and operations of the last 60 minutes.
 */
export function chatReport({
  configured = true,
  day = 0,
  month = 0,
  dayLimit = 2_000_000,
  monthLimit = 20_000_000,
  completed = 0,
  failed = 0,
  interrupted = 0,
  cancelled = 0,
} = {}) {
  const on = configured;
  return JSON.stringify({
    chat: on ? "configured" : "not_configured",
    spend: { dayMicroUsd: on ? day : 0, monthMicroUsd: on ? month : 0 },
    limits: { dayMicroUsd: on ? dayLimit : 0, monthMicroUsd: on ? monthLimit : 0 },
    operations: {
      windowMinutes: 60,
      completed: on ? completed : 0,
      failed: on ? failed : 0,
      interrupted: on ? interrupted : 0,
      cancelled: on ? cancelled : 0,
    },
  });
}

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

export async function createSandbox() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sebela-watch-test-"));
  const stateDir = path.join(dir, "state");
  const dockerRoot = path.join(dir, "docker");
  fs.mkdirSync(stateDir, { mode: 0o700 });
  fs.mkdirSync(dockerRoot);
  const envFile = path.join(dir, "production.env");
  const accessLog = path.join(dir, "access.log");
  const answers = path.join(dir, "answers");
  const logFile = path.join(dir, "tools.log");
  let offset = 0;
  let current = {};

  /** The sandbox's clock, in milliseconds. */
  const now = () => Date.now() + offset * 1000;

  /**
   * Sets what the fake tools answer, rendered into the files they read (fake-watch-tools/):
   * `down`, `aiService`, `mcpPublic`, `containers` (service -> { id, status, health, restarts, stdout, stderr },
   * default a healthy stack), `disks` (path or `default` -> { size, avail } in KiB),
   * `pingStatus` (default 200; 0 fails the connection), `report` (what `chat-maintenance report`
   * prints, default the chat-off report), `reportStatus` (its exit status, default 0) and
   * `reportStderr` (what it writes to standard error, default nothing).
   */
  const scenario = (value = {}) => {
    current = {
      containers: healthyContainers({ aiService: value.aiService, mcpPublic: value.mcpPublic }),
      ...value,
    };
    fs.rmSync(answers, { recursive: true, force: true });
    fs.mkdirSync(path.join(answers, "inspect"), { recursive: true });
    fs.mkdirSync(path.join(answers, "logs"));
    const write = (name, text) => fs.writeFileSync(path.join(answers, name), text);
    if (current.down) write("down", "");
    if (current.dfFails) write("df-fails", "");
    write("root", `${dockerRoot}\n`);
    const services = ["postgres", "migrate", "api", "web", "mcp-admin"];
    if (current.aiService) services.push("ai-service");
    if (current.mcpPublic) services.push("mcp-public");
    write("services", services.map((name) => `${name}\n`).join(""));
    let ps = "";
    for (const [name, container] of Object.entries(current.containers)) {
      const { id, status = "running", health = "healthy", restarts = 0 } = container;
      ps += `${name} ${id.slice(0, 12)}\n`;
      write(path.join("inspect", id), `${status} ${health} ${restarts}\n`);
      const lines = (list) => (list ?? []).map((line) => `${line}\n`).join("");
      write(path.join("logs", `${id}.out`), lines(container.stdout));
      write(path.join("logs", `${id}.err`), lines(container.stderr));
    }
    write("ps", ps);
    const disks = { default: { size: 100_000_000, avail: 80_000_000 }, ...current.disks };
    write(
      "disks",
      Object.entries(disks)
        .map(([target, { size, avail }]) => `${target} ${size} ${avail}\n`)
        .join(""),
    );
    write("ping-status", String(current.pingStatus ?? 200));
    write("report", `${current.report ?? chatReport({ configured: false })}\n`);
    write("report-status", String(current.reportStatus ?? 0));
    write("report-stderr", current.reportStderr ?? "");
  };

  /** Changes the containers of the current scenario: service -> fields (or null: no container). */
  const containers = (changes) => {
    const next = structuredClone(current.containers);
    for (const [name, fields] of Object.entries(changes)) {
      if (fields === null) delete next[name];
      else next[name] = { ...next[name], ...fields };
    }
    scenario({ ...current, containers: next });
  };

  const heartbeat = heartbeatUrl;

  /** Writes the environment file: the documented settings, `overrides` replacing or removing. */
  const settings = (overrides = {}) => {
    const values = {
      WATCH_APP_HEARTBEAT_URL: heartbeat("app"),
      WATCH_STACK_HEARTBEAT_URL: heartbeat("stack"),
      WATCH_DISK_HEARTBEAT_URL: heartbeat("disk"),
      WATCH_CHAT_HEARTBEAT_URL: heartbeat("chat"),
      WATCH_NGINX_ACCESS_LOG: accessLog,
      BACKUP_HEARTBEAT_URL: heartbeat("backup"),
      ...overrides,
    };
    const text = Object.entries(values)
      .filter(([, value]) => value !== undefined)
      .map(([name, value]) => `${name}=${value}\n`)
      .join("");
    fs.writeFileSync(envFile, `# Fictional settings\n${text}`);
  };

  /** The timestamp `docker logs --timestamps` puts before a line written `ago` seconds ago. */
  const dockerTime = (ago) => new Date(now() - ago * 1000).toISOString().replace("Z", "123456Z");

  /** Docker log lines: [ago, text] pairs, each dated `ago` seconds ago. */
  const dockerLines = (entries) => entries.map(([ago, text]) => `${dockerTime(ago)} ${text}`);

  /** The site's nginx access log in the `combined` format: [ago, request, status] triples. */
  const access = (entries, { zone = 0 } = {}) => {
    const lines = entries.map(([ago, request, status]) => {
      const local = new Date(now() - ago * 1000 + zone * 60_000);
      const pad = (value) => String(value).padStart(2, "0");
      const sign = zone < 0 ? "-" : "+";
      const zoneText = `${sign}${pad(Math.floor(Math.abs(zone) / 60))}${pad(Math.abs(zone) % 60)}`;
      const stamp =
        `${pad(local.getUTCDate())}/${MONTHS[local.getUTCMonth()]}/${local.getUTCFullYear()}:` +
        `${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())}:${pad(local.getUTCSeconds())} ${zoneText}`;
      return `192.0.2.10 - - [${stamp}] "${request}" ${status} 512 "-" "Fictional/1.0"\n`;
    });
    fs.writeFileSync(accessLog, lines.join(""));
  };

  /**
   * Runs the script with the fakes. Resolves with its exit status, its output, the tool calls it
   * made, in order, and the heartbeat pings among them as { group, fail, body }.
   */
  const run = ({ args = [], env = {} } = {}) => {
    const inherited = { ...process.env };
    for (const name of Object.keys(inherited)) {
      if (/^(?:BACKUP|DEPLOY|WATCH|COMPOSE)_/.test(name)) delete inherited[name];
    }
    const child = spawn("bash", [SCRIPT, ...args], {
      env: {
        ...inherited,
        PATH: `${FAKE_TOOLS}${path.delimiter}${process.env.PATH ?? ""}`,
        FAKE_TOOLS_SCENARIO: answers,
        FAKE_TOOLS_LOG: logFile,
        FAKE_CLOCK_OFFSET: String(offset),
        DEPLOY_ENV_FILE: envFile,
        DEPLOY_STATE_DIR: stateDir,
        ...env,
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    const timer = setTimeout(() => child.kill("SIGKILL"), 30_000);
    return new Promise((resolve) => {
      child.on("close", (status) => {
        clearTimeout(timer);
        const calls = fs.existsSync(logFile)
          ? fs
              .readFileSync(logFile, "utf8")
              .split("\n")
              .filter(Boolean)
              .map((entry) => JSON.parse(entry))
          : [];
        fs.rmSync(logFile, { force: true });
        const pings = calls
          .filter(({ tool }) => tool === "curl")
          .map(({ url, body }) => {
            const group = Object.keys(HEARTBEAT_IDS).find((name) =>
              url.startsWith(heartbeat(name)),
            );
            const fail = url === `${heartbeat(group)}/fail`;
            if (fail) return { group, fail, body };
            assert.equal(body, null, "a healthy ping carries no body");
            return { group, fail };
          });
        resolve({ status, stdout, stderr, calls, pings });
      });
    });
  };

  scenario();
  settings();
  access([]);

  return {
    dir,
    envFile,
    stateDir,
    dockerRoot,
    accessLog,
    scenario,
    containers,
    current: () => current,
    settings,
    dockerLines,
    access,
    run,
    /** Creates the deployment lock, as deploy.sh opened it `ago` seconds ago by the clock. */
    deployedAgo: (ago) => {
      const lock = path.join(stateDir, "lock");
      fs.writeFileSync(lock, "");
      const time = (now() - ago * 1000) / 1000;
      fs.utimesSync(lock, time, time);
    },
    /** Moves the sandbox's clock forward. */
    advance: (seconds) => (offset += seconds),
    close: () => fs.rmSync(dir, { recursive: true, force: true }),
  };
}
