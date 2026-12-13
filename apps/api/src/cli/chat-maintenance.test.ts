import { randomBytes, randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  chatPolicy,
  type ChallengeVerifier,
  type ChatService,
  type ChatTraceDeleter,
  type ChatTraceDeletionResult,
} from "@sebela/services";

import { openTestBackend, type TestBackend } from "../test-support.js";
import { runChatMaintenanceCommand } from "./chat-maintenance.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;
const verifier: ChallengeVerifier = { verify: () => Promise.resolve(true) };

function capture() {
  const out: string[] = [];
  const err: string[] = [];
  return {
    output: { out: (text: string) => out.push(text), err: (text: string) => err.push(text) },
    out: () => out.join(""),
    err: () => err.join(""),
  };
}

describe("chat-maintenance command", () => {
  let backend: TestBackend;
  let clock: Date;

  beforeEach(async () => {
    clock = new Date("2031-03-10T12:00:00.000Z");
    backend = await openTestBackend({
      chat: {
        config: {
          fingerprintKey: "fictional-fingerprint-key-of-at-least-32-chars",
          retentionDays: 730,
          model: "fictional-model",
          effort: "medium",
          pricingVersion: "fictional-pricing-1",
        },
        verifier,
        now: () => clock,
      },
    });
  });

  afterEach(async () => {
    await backend.close();
  });

  const run = async (args: readonly string[], deleter: ChatTraceDeleter | null = null) => {
    const io = capture();
    const code = await runChatMaintenanceCommand(args, backend.services.chat, io.output, deleter);
    return { code, out: io.out(), err: io.err() };
  };

  /** A deleter that answers as scripted (then `accepted`) and records every request. */
  function fakeDeleter(script: ChatTraceDeletionResult[] = []) {
    const requests: string[][] = [];
    const deleter: ChatTraceDeleter = {
      deleteTraces(traceIds) {
        requests.push([...traceIds]);
        return Promise.resolve(script.shift() ?? { status: "accepted" });
      },
    };
    return { deleter, requests };
  }

  /** `count` traces owed a remote deletion, registered a minute apart from the clock on. */
  async function owed(count: number) {
    const traces: string[] = [];
    const from = clock.getTime();
    for (let index = 0; index < count; index += 1) {
      clock = new Date(from + index * MINUTE_MS);
      const traceId = randomBytes(16).toString("hex");
      const outcome = await backend.services.chat.registerTelemetry(randomUUID(), {
        grant: "fictional-grant",
        traceId,
      });
      expect(outcome).toMatchObject({ registered: { export: "refused" } });
      traces.push(traceId);
    }
    return traces;
  }

  /** Opens `count` conversations and returns their cookies. */
  async function open(count: number) {
    const cookies: string[] = [];
    for (let index = 0; index < count; index += 1) {
      const opened = await backend.services.chat.open(null);
      if (opened.cookie === null) throw new Error("No cookie was issued.");
      cookies.push(opened.cookie);
    }
    return cookies;
  }

  it("keeps the conversations within the retention period", async () => {
    const [cookie = ""] = await open(1);
    clock = new Date(clock.getTime() + 729 * DAY_MS);

    const result = await run(["delete-expired"]);

    expect(result).toMatchObject({ code: 0, err: "" });
    expect(result.out).toMatch(/0 expired conversations deleted/);
    expect((await backend.services.chat.open(cookie)).cookie).toBeNull();
  });

  it("deletes the conversations past the retention period in bounded batches", async () => {
    const cookies = await open(5);
    clock = new Date(clock.getTime() + 731 * DAY_MS);

    const bounded = await run(["delete-expired", "--batch-size", "2", "--max-batches", "2"]);
    expect(bounded.code).toBe(0);
    expect(bounded.out).toMatch(/4 expired conversations deleted/);
    expect(bounded.out).toMatch(/more may remain/);

    const rest = await run(["delete-expired"]);
    expect(rest.out).toMatch(/1 expired conversations deleted/);
    expect(rest.out).not.toMatch(/more may remain/);
    for (const cookie of cookies) {
      expect((await backend.services.chat.open(cookie)).cookie).not.toBeNull();
    }
  });

  for (const args of [
    [],
    ["delete"],
    ["delete-expired", "--batch-size"],
    ["delete-expired", "--batch-size", "0"],
    ["delete-expired", "--batch-size", "10001"],
    ["delete-expired", "--max-batches", "x"],
    ["delete-expired", "--other", "1"],
  ]) {
    it(`prints the usage and deletes nothing for ${JSON.stringify(args)}`, async () => {
      const [cookie = ""] = await open(1);
      clock = new Date(clock.getTime() + 731 * DAY_MS);

      const result = await run(args);

      expect(result.code).toBe(2);
      expect(result.err).toMatch(/Usage: chat-maintenance delete-expired/);
      expect((await backend.services.chat.open(cookie)).cookie).toBeNull();
    });
  }

  describe("report", () => {
    /** One question admitted at the clock and answered for 0.004 USD `afterMs` later. */
    async function answered(afterMs: number) {
      const chat = backend.services.chat;
      const { caller } = await chat.open(null);
      const submitted = await chat.submit(
        caller,
        {
          requestId: randomUUID(),
          question: "What do you build?",
          challengeToken: `fictional-token-${randomUUID()}`,
        },
        { clientAddress: "192.0.2.10" },
      );
      if (submitted.status !== "admitted") throw new Error(`Got ${submitted.status}.`);
      const { operationId, grant } = submitted.dispatch;
      expect((await chat.claim({ operationId, grant })).status).toBe("claimed");
      clock = new Date(clock.getTime() + afterMs);
      const reconciled = await chat.reconcile(operationId, {
        grant,
        outcome: "answered",
        reason: null,
        language: "en",
        text: "A fictional answer.",
        blocks: [],
        sources: [],
        related: [],
        usage: {
          costUsd: 0.004,
          costUncertain: false,
          inputTokens: 100,
          outputTokens: 50,
          modelAttempts: 1,
        },
        versions: { agent: "1" },
        latencyMs: 1200,
      });
      expect(reconciled.status).toBe("reconciled");
    }

    /** Every key is a fixed name and every value a number or the chat's fixed state. */
    function expectCountsOnly(value: unknown, path = "report"): void {
      if (typeof value === "number") {
        expect(Number.isSafeInteger(value), path).toBe(true);
        return;
      }
      if (path === "report.chat") {
        expect(["configured", "not_configured"]).toContain(value);
        return;
      }
      expect(typeof value === "object" && value !== null && !Array.isArray(value), path).toBe(true);
      for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
        expect(key, path).toMatch(
          /^(?:chat|spend|limits|operations|dayMicroUsd|monthMicroUsd|windowMinutes|completed|failed|interrupted|cancelled)$/,
        );
        expectCountsOnly(child, `${path}.${key}`);
      }
    }

    it("prints the spend, the limits and the last hour's outcomes as counts-only JSON", async () => {
      clock = new Date("2031-03-10T10:30:00.000Z");
      await answered(MINUTE_MS);
      clock = new Date("2031-03-10T11:20:00.000Z");
      await answered(MINUTE_MS);
      clock = new Date("2031-03-10T12:00:00.000Z");

      const result = await run(["report"]);

      expect(result).toMatchObject({ code: 0, err: "" });
      expect(result.out.endsWith("\n")).toBe(true);
      expect(result.out.trim().split("\n")).toHaveLength(1);
      const report: unknown = JSON.parse(result.out);
      expect(report).toEqual({
        chat: "configured",
        spend: { dayMicroUsd: 8_000, monthMicroUsd: 8_000 },
        limits: {
          dayMicroUsd: chatPolicy.dailySpendLimitMicroUsd,
          monthMicroUsd: chatPolicy.monthlySpendLimitMicroUsd,
        },
        operations: { windowMinutes: 60, completed: 1, failed: 0, interrupted: 0, cancelled: 0 },
      });
      expectCountsOnly(report);
      expect(result.out).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-|[0-9a-f]{16}|192\.0\.2|fictional/i);
    });

    it("prints a not-configured result with zero counts while the chat is off", async () => {
      const io = capture();

      const code = await runChatMaintenanceCommand(["report"], null, io.output);

      expect(code).toBe(0);
      expect(io.err()).toBe("");
      const report: unknown = JSON.parse(io.out());
      expect(report).toEqual({
        chat: "not_configured",
        spend: { dayMicroUsd: 0, monthMicroUsd: 0 },
        limits: { dayMicroUsd: 0, monthMicroUsd: 0 },
        operations: { windowMinutes: 60, completed: 0, failed: 0, interrupted: 0, cancelled: 0 },
      });
      expectCountsOnly(report);
    });

    it("reports a database failure on one redacted line and exits non-zero", async () => {
      const failure = Object.assign(
        new Error('connect ECONNREFUSED 198.51.100.7:5432 for role "fictional_role"'),
        { code: "ECONNREFUSED" },
      );
      const broken: Pick<ChatService, "deleteExpired" | "deleteTelemetry" | "healthReport"> = {
        deleteExpired: () => Promise.reject(failure),
        deleteTelemetry: () => Promise.reject(failure),
        healthReport: () => Promise.reject(failure),
      };
      const io = capture();

      const code = await runChatMaintenanceCommand(["report"], broken, io.output);

      expect(code).toBe(1);
      expect(io.out()).toBe("");
      expect(io.err()).toBe("The chat health report failed (Error ECONNREFUSED).\n");
    });

    it("prints the usage for extra arguments", async () => {
      const result = await run(["report", "--batch-size", "1"]);

      expect(result.code).toBe(2);
      expect(result.out).toBe("");
      expect(result.err).toMatch(/chat-maintenance report/);
    });
  });

  it("deletes nothing and exits 1 while the chat is off", async () => {
    for (const command of ["delete-expired", "delete-telemetry"]) {
      const io = capture();

      const code = await runChatMaintenanceCommand([command], null, io.output);

      expect(code).toBe(1);
      expect(io.err()).toBe("The chat is not configured; nothing was deleted.\n");
    }
  });

  describe("delete-telemetry", () => {
    it("deletes the due traces in bounded requests and reports the run", async () => {
      const traces = await owed(5);
      clock = new Date(clock.getTime() + DAY_MS);
      const { deleter, requests } = fakeDeleter();

      const result = await run(
        ["delete-telemetry", "--batch-size", "2", "--max-requests", "2"],
        deleter,
      );

      expect(result).toMatchObject({ code: 0, err: "" });
      expect(result.out).toBe(
        "telemetry deletion: 0 swept, 4 sent in 2 requests, 4 completed, 0 failed, 1 pending\n",
      );
      expect(requests).toEqual([traces.slice(0, 2), traces.slice(2, 4)]);

      const rest = await run(["delete-telemetry"], deleter);
      expect(rest.out).toBe(
        "telemetry deletion: 0 swept, 1 sent in 1 requests, 1 completed, 0 failed, 0 pending\n",
      );
    });

    it("sends nothing before the export horizon has passed", async () => {
      await owed(1);
      clock = new Date(clock.getTime() + 10 * MINUTE_MS - 1);
      const { deleter, requests } = fakeDeleter();

      const result = await run(["delete-telemetry"], deleter);

      expect(result.out).toMatch(/0 sent in 0 requests, 0 completed, 0 failed, 1 pending/);
      expect(requests).toEqual([]);
    });

    it("stops on a rate limit and reports it", async () => {
      const traces = await owed(2);
      clock = new Date(clock.getTime() + DAY_MS);
      const { deleter, requests } = fakeDeleter([
        { status: "rate_limited", retryAfterMs: 3_600_000 },
      ]);

      const result = await run(["delete-telemetry", "--batch-size", "1"], deleter);

      expect(result.code).toBe(0);
      expect(result.out).toBe(
        "telemetry deletion: 0 swept, 1 sent in 1 requests, 0 completed, 1 failed, 2 pending; " +
          "rate limited, stopped\n",
      );
      expect(requests).toEqual([traces.slice(0, 1)]);
    });

    it("still sweeps expiry when remote deletion is not configured", async () => {
      await owed(2);
      clock = new Date(clock.getTime() + DAY_MS);

      const result = await run(["delete-telemetry"], null);

      expect(result).toMatchObject({ code: 0, err: "" });
      expect(result.out).toBe(
        "0 expired telemetry references swept; telemetry deletion not configured; 2 pending\n",
      );
    });

    for (const args of [
      ["delete-telemetry", "--batch-size"],
      ["delete-telemetry", "--batch-size", "0"],
      ["delete-telemetry", "--batch-size", "1001"],
      ["delete-telemetry", "--max-requests", "0"],
      ["delete-telemetry", "--max-requests", "x"],
      ["delete-telemetry", "--max-batches", "1"],
    ]) {
      it(`prints the usage and sends nothing for ${JSON.stringify(args)}`, async () => {
        await owed(1);
        clock = new Date(clock.getTime() + DAY_MS);
        const { deleter, requests } = fakeDeleter();

        const result = await run(args, deleter);

        expect(result.code).toBe(2);
        expect(result.err).toMatch(/chat-maintenance delete-telemetry/);
        expect(requests).toEqual([]);
      });
    }
  });
});
