import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { readDatabaseConfig } from "../../config.js";
import { openConnection, type Connection } from "../../connection.js";
import { createTemporaryDatabase, type TemporaryDatabase } from "../../testing.js";
import {
  createChatPersistence,
  type ChatAdmissionInput,
  type ChatPersistence,
  type ChatResultRecord,
} from "./index.js";

// Fictional values only; verifiers and hashes stand in for the services' one-way digests.
const allowance = 20_000;
const minute = 60_000;
const failure = { code: "unavailable", retryable: true };

/** The chat's health counts, in a database of their own so no other test's operations count. */
describe("chat health counts", () => {
  let database: TemporaryDatabase;
  let connection: Connection;
  let chat: ChatPersistence;

  beforeAll(async () => {
    database = await createTemporaryDatabase(readDatabaseConfig(process.env));
    connection = openConnection(database.config);
    chat = createChatPersistence(connection.db);
  });

  afterAll(async () => {
    await connection.close();
    await database.drop();
  });

  const now = new Date("2032-05-10T12:00:00.000Z");
  const ago = (ms: number) => new Date(now.getTime() - ms);

  /** One admitted operation of a new identity, admitted at `at`. */
  async function admitted(at: Date) {
    const caller = await chat.createIdentity(`verifier-${randomUUID()}`, at);
    const input: ChatAdmissionInput = {
      identityId: caller.identityId,
      conversationId: caller.conversation.id,
      requestId: randomUUID(),
      question: "What does Alex build?",
      questionHash: "question-hash",
      challengeTokenHash: `token-${randomUUID()}`,
      fingerprint: `fingerprint-${randomUUID()}`,
      at,
      deadlineAt: new Date(at.getTime() + minute),
      grantVerifier: "grant-verifier",
      model: "fake",
      effort: "medium",
      pricingVersion: "2032-05",
      allowanceMicroUsd: allowance,
      quotas: [],
      admissionExpiresAt: new Date(at.getTime() + 24 * 60 * minute),
      spend: [{ kind: "day", startsOn: "2032-05-10", limitMicroUsd: 1_000_000_000 }],
    };
    const result = await chat.admit(input);
    if (result.status !== "admitted")
      throw new Error(`Expected an admission, got ${result.status}`);
    return { caller, operation: result.operation };
  }

  const result = (status: ChatResultRecord["status"]): ChatResultRecord => ({
    status,
    outcome: status === "completed" ? "answered" : null,
    errorCode: status === "completed" ? null : "unavailable",
    errorRetryable: status === "completed" ? null : true,
    text: status === "completed" ? "Alex builds data platforms." : null,
    language: status === "completed" ? "en" : null,
    blocks: [],
    sources: [],
    related: [],
    resultOutcome: status === "completed" ? "answered" : "provider_error",
    resultReason: null,
    costMicroUsd: 4_000,
    inputTokens: 1_000,
    outputTokens: 100,
    modelAttempts: 1,
    latencyMs: 4_000,
    versions: { prompt: "chat-v1" },
    context: null,
    advancesRevision: status === "completed",
  });

  /** An operation admitted two minutes before `finishedAt` that ended with `status` then. */
  async function ended(
    status: "completed" | "failed" | "interrupted" | "cancelled",
    finishedAt: Date,
  ) {
    const admittedAt = new Date(finishedAt.getTime() - 2 * minute);
    const { caller, operation } = await admitted(admittedAt);
    if (status === "completed" || status === "failed") {
      await chat.claimGrant(operation.id, "grant-verifier", admittedAt);
      await chat.reconcile(operation.id, "grant-verifier", finishedAt, result(status));
    } else if (status === "cancelled") {
      await chat.stop(caller.identityId, operation.id, finishedAt, failure);
    } else {
      await chat.claimGrant(operation.id, "grant-verifier", admittedAt);
      // Only this operation is active and past its deadline at `finishedAt`.
      await chat.interruptOverdue(finishedAt, finishedAt, failure);
    }
  }

  it("counts nothing in an empty window", async () => {
    await expect(chat.countFinishedOperations(ago(60 * minute), now)).resolves.toEqual({
      completed: 0,
      failed: 0,
      interrupted: 0,
      cancelled: 0,
    });
  });

  it("counts the operations that finished inside the window by status, and nothing else", async () => {
    // Inside the window.
    await ended("completed", ago(59 * minute));
    await ended("completed", ago(30 * minute));
    await ended("completed", now);
    await ended("failed", ago(10 * minute));
    await ended("failed", ago(20 * minute));
    await ended("cancelled", ago(5 * minute));
    await ended("interrupted", ago(2 * minute));
    // Outside it: before its start, at its exclusive start and after its end.
    await ended("completed", ago(61 * minute));
    await ended("failed", ago(60 * minute));
    await ended("cancelled", new Date(now.getTime() + minute));
    // Still active: not finished, so not counted.
    await admitted(ago(minute / 2));

    await expect(chat.countFinishedOperations(ago(60 * minute), now)).resolves.toEqual({
      completed: 3,
      failed: 2,
      interrupted: 1,
      cancelled: 1,
    });
  });
});
