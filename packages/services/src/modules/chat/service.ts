import { createHash, createHmac, randomBytes } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";

import {
  ChatAssistantMessageSchema,
  ChatCompactionResultSchema,
  ChatContextSummarySchema,
  ChatGenerationResultSchema,
  ChatSourceSchema,
  chatGrantMaxLength,
  chatConversationPageLimit,
  chatHistoryExchangeLimit,
  chatRetentionDaysDefault,
  chatReplayEvents,
  chatStatusMaxPerAttempt,
  chatTelemetryExportHorizonMs,
  chatTelemetryRetentionDays,
  chatTerminalForGeneration,
  type ChatAnswerLanguage,
  type ChatAssistantMessage,
  type ChatCompactionResult,
  type ChatContextSummary,
  type ChatConversation,
  type ChatConversationQuery,
  type ChatGenerationResult,
  type ChatMessage,
  type ChatOperation,
  type ChatOperationStatus,
  type ChatProgressStage,
  type ChatRestrictionReason,
  type ChatReadToolName,
  type ChatStatus,
  type ChatStatusCode,
} from "@sebela/contracts";
import type {
  ChatCompactionRecord,
  ChatExchangeRecord,
  ChatMessageRecord,
  ChatOperationRecord,
  ChatPersistence,
  ChatResultRecord,
  ChatStatusRecord,
  ChatWorkingContextRecord,
} from "@sebela/db";

import {
  admissionExpiry,
  chatPolicy,
  healthWindowMinutes,
  namedQuotaRules,
  nextUtcDay,
  pragueDate,
  quotaRules,
  spendWindowStarts,
  spendWindows,
  windowEnd,
} from "./policy.js";
import { runTelemetryDeletion } from "./telemetry.js";
import type {
  ChatCaller,
  ChatCompactResult,
  ChatHistoryExchange,
  ChatObservation,
  ChatReconcileOutcome,
  ChatRetryOutcome,
  ChatService,
  ChatServiceOptions,
  ChatStatusOutcome,
  ChatSubmitResult,
  ChatTelemetryOutcome,
} from "./types.js";

const dayMs = 24 * 60 * 60 * 1000;

/**
 * How long a deleted operation's tombstone outlives the clear: far beyond any generation deadline,
 * so a late result or callback is refused and only its measured cost settled.
 */
const tombstoneMs = dayMs;

/** An attempt a retry recovers instead of generating again: still active, or already answered. */
const recoverable = new Set<ChatOperationStatus>(["accepted", "running", "completed"]);

/** How long a running generation reports `checking` before `answering`. */
const checkingMs = 5_000;

/** An opaque cookie value or grant: 32 random bytes, base64url. */
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** What an unknown visitor address is fingerprinted as; never a valid address itself. */
const unknownAddressBucket = "unknown";

const newToken = () => randomBytes(32).toString("base64url");
const digest = (value: string) => createHash("sha256").update(value, "utf8").digest("hex");

/**
 * Fewer working-context exchanges than this is nothing to compact: a local no-op that verifies,
 * counts and reserves nothing.
 */
const compactionMinimumExchanges = 3;

/** The request digest of a compaction; it has no question, so every compaction shares it. */
const compactionHash = createHash("sha256").update("compact", "utf8").digest("hex");

const toOperation = (record: ChatOperationRecord): ChatOperation => ({
  operationId: record.id,
  requestId: record.requestId,
  kind: record.kind,
  status: record.status,
  deadlineAt: record.deadlineAt.toISOString(),
  assistantMessageId: record.assistantMessageId,
  compaction: record.kind === "compaction" ? record.compaction : null,
});

/**
 * A stored stage as the stream numbers it: only the route's validated code, tool and language were
 * stored.
 */
const toStatus = (record: ChatStatusRecord): ChatStatus => ({
  code: record.code as ChatStatusCode,
  ...(record.tool === null ? {} : { tool: record.tool as ChatReadToolName }),
  ...(record.language === null ? {} : { language: record.language as ChatAnswerLanguage }),
  at: record.at.toISOString(),
});

/** A stored answer in the contract's shape; the schema guards that nothing else leaves. */
const toAssistant = (record: ChatMessageRecord): ChatAssistantMessage =>
  ChatAssistantMessageSchema.parse({
    id: record.id,
    role: "assistant",
    requestId: record.requestId,
    status: record.status,
    outcome: record.outcome,
    error:
      record.errorCode === null
        ? null
        : { code: record.errorCode, retryable: record.errorRetryable ?? false },
    text: record.text,
    blocks: record.blocks,
    sources: record.sources,
    related: record.related,
    model: record.model,
    effort: record.effort,
    createdAt: record.createdAt.toISOString(),
  });

const toMessage = (record: ChatMessageRecord): ChatMessage =>
  record.role === "user"
    ? {
        id: record.id,
        role: "user",
        requestId: record.requestId,
        text: record.text ?? "",
        createdAt: record.createdAt.toISOString(),
      }
    : toAssistant(record);

/**
 * A stored answered exchange as the AI service accepts it for context, or `null` when it lacks a
 * language, a question or an answer the AI service's schema requires; those are left out.
 */
function toExchange(record: ChatExchangeRecord): ChatHistoryExchange | null {
  const { language, question, answer } = record;
  if ((language !== "en" && language !== "cs") || question === "" || answer === "") return null;
  return {
    question,
    answer,
    language,
    sources: record.sources.flatMap((source) => {
      const parsed = ChatSourceSchema.safeParse(source);
      return parsed.success
        ? [
            {
              kind: parsed.data.record.kind,
              recordId: parsed.data.record.id,
              title: parsed.data.title,
            },
          ]
        : [];
    }),
  };
}

/**
 * A stored working context as the AI service accepts it: the summary when it still validates
 * (otherwise none) and the exchanges it can take, oldest first.
 */
function toContext(record: ChatWorkingContextRecord): {
  summary: ChatContextSummary | null;
  exchanges: ChatHistoryExchange[];
} {
  const summary = ChatContextSummarySchema.safeParse(record.summary);
  return {
    summary: summary.success ? summary.data : null,
    exchanges: record.exchanges.flatMap((exchange) => toExchange(exchange) ?? []),
  };
}

/** A compaction's validated result as stored; only `compacted` carries a summary. */
function compactionRecord(result: ChatCompactionResult): ChatCompactionRecord {
  const { usage } = result;
  return {
    outcome: result.outcome,
    reason: result.reason,
    summary: result.summary,
    kept: result.kept,
    summaryTokens: result.summaryTokens,
    nextInputTokens: result.nextInputTokens,
    costMicroUsd: usage.costUncertain ? null : Math.round(usage.costUsd * 1_000_000),
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    modelAttempts: usage.modelAttempts,
    latencyMs: result.latencyMs,
    versions: result.versions,
    exchangeLimit: chatHistoryExchangeLimit,
  };
}

/** A compaction result outside the contract: a failure that installs nothing, its cost unknown. */
const invalidCompaction: ChatCompactionRecord = {
  outcome: "failed",
  reason: "invalid_result",
  summary: null,
  kept: 0,
  summaryTokens: 0,
  nextInputTokens: null,
  costMicroUsd: null,
  inputTokens: 0,
  outputTokens: 0,
  modelAttempts: 0,
  latencyMs: 0,
  versions: {},
  exchangeLimit: chatHistoryExchangeLimit,
};

const nothing = { text: null, language: null, blocks: [], sources: [], related: [] };

/** The approved result as stored: an answer, or an error with none of the content. */
function resultRecord(result: ChatGenerationResult): ChatResultRecord {
  const terminal = chatTerminalForGeneration(result.outcome, result.reason);
  const shown =
    terminal.type === "complete"
      ? {
          status: "completed" as const,
          outcome: terminal.outcome,
          errorCode: null,
          errorRetryable: null,
          text: result.text,
          language: result.language,
          blocks: result.blocks,
          sources: result.sources,
          related: result.related,
        }
      : {
          status: "failed" as const,
          outcome: null,
          errorCode: terminal.code,
          errorRetryable: terminal.retryable,
          ...nothing,
        };
  const { usage } = result;
  return {
    ...shown,
    resultOutcome: result.outcome,
    resultReason: result.reason,
    costMicroUsd: usage.costUncertain ? null : Math.round(usage.costUsd * 1_000_000),
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    modelAttempts: usage.modelAttempts,
    latencyMs: result.latencyMs,
    versions: result.versions,
    advancesRevision: terminal.type === "complete" && terminal.outcome === "answered",
    context: result.context ?? null,
  };
}

/** A result outside the contract: a non-retryable internal failure, its cost unknown. */
const invalidResult: ChatResultRecord = {
  status: "failed",
  outcome: null,
  errorCode: "internal",
  errorRetryable: false,
  ...nothing,
  context: null,
  resultOutcome: "invalid_result",
  resultReason: null,
  costMicroUsd: null,
  inputTokens: 0,
  outputTokens: 0,
  modelAttempts: 0,
  latencyMs: 0,
  versions: {},
  advancesRevision: false,
};

/** The grant of a result body that failed the contract, when it carries one. */
function grantOf(body: unknown): string | null {
  if (typeof body !== "object" || body === null || !("grant" in body)) return null;
  const { grant } = body;
  return typeof grant === "string" && grant.length > 0 && grant.length <= chatGrantMaxLength
    ? grant
    : null;
}

function stageOf(operation: ChatOperationRecord, elapsedMs: number): ChatProgressStage {
  if (operation.status === "accepted") return "queued";
  if (operation.status === "running") return elapsedMs < checkingMs ? "checking" : "answering";
  return "finishing";
}

/**
 * The visitor chat over its persistence. Every visitor operation is scoped by the caller the
 * cookie resolved; an identifier from a URL only narrows within it.
 */
export function createChatService(
  persistence: ChatPersistence,
  options: ChatServiceOptions,
): ChatService {
  const { config, verifier } = options;
  const policy = options.policy ?? chatPolicy;
  const now = options.now ?? (() => new Date());
  /** Every visitor whose address is unknown shares one fingerprint, and so the strict quota. */
  const fingerprint = (address: string | null) =>
    createHmac("sha256", config.fingerprintKey)
      .update(address ?? unknownAddressBucket, "utf8")
      .digest("hex");

  /** The gates' inputs for one admission at the current time, with a fresh grant. */
  const gates = (challengeTokenHash: string, context: { clientAddress: string | null }) => {
    const at = now();
    const deadlineAt = new Date(at.getTime() + policy.deadlineMs);
    const grant = newToken();
    return {
      grant,
      input: {
        challengeTokenHash,
        fingerprint: fingerprint(context.clientAddress),
        at,
        deadlineAt,
        grantVerifier: digest(grant),
        model: config.model,
        effort: config.effort,
        pricingVersion: config.pricingVersion,
        allowanceMicroUsd: policy.allowanceMicroUsd,
        quotas: quotaRules(at),
        admissionExpiresAt: admissionExpiry(at),
        spend: spendWindows(at, deadlineAt, policy),
      },
    };
  };

  /** An admitted operation with everything the AI service needs to answer it. */
  const admitted = async (
    caller: ChatCaller,
    operation: ChatOperationRecord,
    question: string,
    grant: string,
    at: Date,
  ): Promise<ChatSubmitResult> => {
    const context = toContext(
      await persistence.workingContext(caller.conversationId, chatHistoryExchangeLimit),
    );
    return {
      status: "admitted",
      operation: toOperation(operation),
      dispatch: {
        operationId: operation.id,
        grant,
        question,
        summary: context.summary,
        history: context.exchanges,
        today: pragueDate(at),
        deadlineAt: operation.deadlineAt.toISOString(),
        contextRevision: operation.contextRevision,
        model: operation.model,
        // The effort this admission bound to the operation (`gates`): a fresh one always has it.
        effort: config.effort,
        pricingVersion: operation.pricingVersion,
        allowanceUsd: operation.allowanceMicroUsd / 1_000_000,
      },
    };
  };

  /** A gate refusal as the caller sees it. */
  const refused = (
    result:
      | { status: "busy"; operation: ChatOperationRecord }
      | { status: "challenge_reused" }
      | { status: "quota_exceeded"; retryAt: Date }
      | { status: "budget_exhausted" },
  ): Exclude<ChatSubmitResult, { status: "admitted" | "existing" | "conflict" }> => {
    switch (result.status) {
      case "busy":
        return { status: "busy", operation: toOperation(result.operation) };
      case "challenge_reused":
        return { status: "challenge_failed" };
      case "quota_exceeded":
        return { status: "quota_exceeded", retryAt: result.retryAt };
      case "budget_exhausted":
        return { status: "budget_exhausted" };
    }
  };

  const admit = async (
    caller: ChatCaller,
    question: string,
    questionHash: string,
    challengeTokenHash: string,
    context: { clientAddress: string | null },
    requestId: string,
  ): Promise<ChatSubmitResult> => {
    const { grant, input } = gates(challengeTokenHash, context);
    const result = await persistence.admit({
      ...input,
      identityId: caller.identityId,
      conversationId: caller.conversationId,
      requestId,
      question,
      questionHash,
    });
    switch (result.status) {
      case "duplicate":
        return result.sameQuestion
          ? { status: "existing", operation: toOperation(result.operation) }
          : { status: "conflict" };
      case "admitted":
        return admitted(caller, result.operation, question, grant, input.at);
      default:
        return refused(result);
    }
  };

  const admitRetry = async (
    caller: ChatCaller,
    operationId: string,
    retryId: string,
    challengeTokenHash: string,
    context: { clientAddress: string | null },
  ): Promise<ChatRetryOutcome> => {
    const { grant, input } = gates(challengeTokenHash, context);
    const result = await persistence.retry({
      ...input,
      identityId: caller.identityId,
      conversationId: caller.conversationId,
      operationId,
      retryId,
    });
    switch (result.status) {
      case "duplicate":
        return result.sameTarget
          ? { status: "existing", operation: toOperation(result.operation) }
          : { status: "conflict" };
      case "recovered":
        return { status: "existing", operation: toOperation(result.operation) };
      case "not_found":
      case "not_retryable":
        return { status: result.status };
      case "admitted":
        return admitted(caller, result.operation, result.question, grant, input.at);
      default:
        return refused(result);
    }
  };

  /**
   * Redeems a single-use challenge token once for the request `key` names: concurrent equal
   * calls wait, bounded, while one claims the key and verifies; `recovered` reads what an earlier
   * call already created, and `admitWith` runs the gates once the token passed.
   */
  const redeemOnce = async <T>(
    claim: { identityId: string; requestId: string; questionHash: string; token: string },
    context: { clientAddress: string | null },
    recovered: () => Promise<T | null>,
    admitWith: (challengeTokenHash: string) => Promise<T>,
    refusal: { conflict: T; challengeFailed: T },
  ): Promise<T> => {
    const held = {
      identityId: claim.identityId,
      requestId: claim.requestId,
      questionHash: claim.questionHash,
      challengeTokenHash: digest(claim.token),
    };
    const verifyAndAdmit = async (): Promise<T> =>
      (await verifier.verify(claim.token, context.clientAddress))
        ? admitWith(held.challengeTokenHash)
        : refusal.challengeFailed;
    const polls = Math.ceil(policy.requestClaimMs / policy.requestClaimPollMs);
    for (let poll = 0; ; poll += 1) {
      const at = now();
      const state = await persistence.claimRequest({
        ...held,
        at,
        expiresAt: new Date(at.getTime() + policy.requestClaimMs),
      });
      if (state.status === "claimed") {
        const passed = await verifier.verify(claim.token, context.clientAddress);
        await persistence.settleRequestClaim(held, passed ? "verified" : "failed");
        return passed ? admitWith(held.challengeTokenHash) : refusal.challengeFailed;
      }
      if (!state.sameQuestion) return refusal.conflict;
      // Another token cannot be redeemed twice by this claim; it is verified on its own.
      if (!state.sameToken) return verifyAndAdmit();
      if (state.state === "failed") return refusal.challengeFailed;
      // The token passed for this very request: admitting again recovers its operation.
      if (state.state === "verified") return admitWith(held.challengeTokenHash);
      if (poll >= polls) return refusal.challengeFailed;
      await sleep(policy.requestClaimPollMs);
      const settled = await recovered();
      if (settled !== null) return settled;
    }
  };

  const admitCompaction = async (
    caller: ChatCaller,
    requestId: string,
    challengeTokenHash: string,
    context: { clientAddress: string | null },
  ): Promise<ChatCompactResult> => {
    const { grant, input } = gates(challengeTokenHash, context);
    const result = await persistence.admitCompaction({
      ...input,
      identityId: caller.identityId,
      conversationId: caller.conversationId,
      requestId,
      questionHash: compactionHash,
      minimumExchanges: compactionMinimumExchanges,
      exchangeLimit: chatHistoryExchangeLimit,
    });
    switch (result.status) {
      case "nothing_to_compact":
        return { status: "noop", reason: "nothing_to_compact" };
      case "duplicate":
        return result.sameQuestion
          ? { status: "existing", operation: toOperation(result.operation) }
          : { status: "conflict" };
      case "admitted": {
        const { operation } = result;
        const working = toContext(result.context);
        return {
          status: "started",
          operation: toOperation(operation),
          dispatch: {
            operationId: operation.id,
            grant,
            summary: working.summary,
            exchanges: working.exchanges,
            deadlineAt: operation.deadlineAt.toISOString(),
            contextRevision: operation.contextRevision,
            model: operation.model,
            // The effort this admission bound to the operation (`gates`).
            effort: config.effort,
            pricingVersion: operation.pricingVersion,
            allowanceUsd: operation.allowanceMicroUsd / 1_000_000,
          },
        };
      }
      default:
        return refused(result);
    }
  };

  const cancelled = { code: "cancelled" as const, retryable: true };

  const readConversation = async (
    caller: ChatCaller | null,
    query: ChatConversationQuery,
  ): Promise<ChatConversation> => {
    if (caller === null) {
      return {
        conversationId: null,
        messages: [],
        nextCursor: null,
        activeOperation: null,
        retentionDays: config.retentionDays,
      };
    }
    const page = await persistence.listMessages(caller.conversationId, {
      ...(query.before === undefined ? {} : { before: query.before }),
      limit: query.limit,
    });
    const active = await persistence.findActiveOperation(caller.identityId);
    const messages = page.messages.map(toMessage);
    return {
      conversationId: caller.conversationId,
      messages,
      nextCursor: page.hasMore ? (messages[0]?.id ?? null) : null,
      activeOperation: active === null ? null : toOperation(active),
      retentionDays: config.retentionDays,
    };
  };

  const resolveCaller = async (cookie: string | null, at: Date): Promise<ChatCaller | null> => {
    if (cookie === null || !tokenPattern.test(cookie)) return null;
    const known = await persistence.resolveIdentity(digest(cookie), at);
    return known === null
      ? null
      : { identityId: known.identityId, conversationId: known.conversation.id };
  };

  return {
    retentionDays: config.retentionDays,

    resolve: (cookie) => resolveCaller(cookie, now()),

    async open(cookie) {
      const at = now();
      const known = await resolveCaller(cookie, at);
      if (known !== null) return { caller: known, cookie: null };
      const issued = newToken();
      const created = await persistence.createIdentity(digest(issued), at);
      return {
        caller: { identityId: created.identityId, conversationId: created.conversation.id },
        cookie: issued,
      };
    },

    conversation: readConversation,

    async submit(caller, submission, context) {
      const question = submission.question.trim();
      const questionHash = digest(question);
      const recovered = async (): Promise<ChatSubmitResult | null> => {
        const earlier = await persistence.findOperationByRequest(
          caller.identityId,
          submission.requestId,
        );
        if (earlier === null) return null;
        return earlier.questionHash === questionHash
          ? { status: "existing", operation: toOperation(earlier) }
          : { status: "conflict" };
      };
      const known = await recovered();
      if (known !== null) return known;
      const active = await persistence.findActiveOperation(caller.identityId);
      if (active !== null) return { status: "busy", operation: toOperation(active) };

      // Concurrent equal submissions redeem the single-use token once.
      return redeemOnce<ChatSubmitResult>(
        {
          identityId: caller.identityId,
          requestId: submission.requestId,
          questionHash,
          token: submission.challengeToken,
        },
        context,
        recovered,
        (challengeTokenHash) =>
          admit(caller, question, questionHash, challengeTokenHash, context, submission.requestId),
        { conflict: { status: "conflict" }, challengeFailed: { status: "challenge_failed" } },
      );
    },

    async retry(caller, operationId, submission, context) {
      if (!uuidPattern.test(operationId)) return { status: "not_found" };
      const { retryId } = submission;
      // A used retry id, or an attempt that is active or completed, is recovered before any
      // challenge, quota or spend: a retry never starts paid work twice.
      const recovered = async (): Promise<ChatRetryOutcome | null> => {
        const used = await persistence.findOperationByAttempt(caller.identityId, retryId);
        if (used === null) return null;
        return used.retryOf === operationId
          ? { status: "existing", operation: toOperation(used) }
          : { status: "conflict" };
      };
      const known = await recovered();
      if (known !== null) return known;
      const target = await persistence.findOperation(caller.identityId, operationId);
      if (target?.operation.conversationId !== caller.conversationId)
        return { status: "not_found" };
      const latest = await persistence.findOperationByRequest(
        caller.identityId,
        target.operation.requestId,
      );
      if (latest !== null && recoverable.has(latest.status)) {
        return { status: "existing", operation: toOperation(latest) };
      }
      // A compaction has no answer to retry: it is never asked again as a question.
      if (latest?.id !== operationId || target.assistant?.errorRetryable !== true) {
        return { status: "not_retryable" };
      }
      const active = await persistence.findActiveOperation(caller.identityId);
      if (active !== null) return { status: "busy", operation: toOperation(active) };

      return redeemOnce<ChatRetryOutcome>(
        {
          identityId: caller.identityId,
          requestId: retryId,
          // The claim binds the retry id to its target, as a submission's to its question.
          questionHash: digest(`retry:${operationId}`),
          token: submission.challengeToken,
        },
        context,
        recovered,
        (challengeTokenHash) =>
          admitRetry(caller, operationId, retryId, challengeTokenHash, context),
        { conflict: { status: "conflict" }, challengeFailed: { status: "challenge_failed" } },
      );
    },

    async stop(caller, operationId) {
      if (!uuidPattern.test(operationId)) return null;
      const result = await persistence.stop(caller.identityId, operationId, now(), cancelled);
      if (result === null) return null;
      return result.status === "stopped"
        ? { status: "stopped", operation: toOperation(result.operation), running: result.claimed }
        : { status: "finished", operation: toOperation(result.operation) };
    },

    async clear(caller, request) {
      const at = now();
      const result = uuidPattern.test(request.conversationId)
        ? await persistence.clear({
            identityId: caller.identityId,
            conversationId: request.conversationId,
            at,
            error: cancelled,
            tombstoneExpiresAt: new Date(at.getTime() + tombstoneMs),
          })
        : ({ status: "mismatch" } as const);
      if (result.status === "mismatch") {
        return {
          cancelled: [],
          cleared: {
            cleared: false,
            conversation: await readConversation(caller, { limit: chatConversationPageLimit }),
            telemetryDeletion: "none",
          },
        };
      }
      return {
        cancelled: result.cancelled,
        cleared: {
          cleared: true,
          conversation: {
            conversationId: result.conversation.id,
            messages: [],
            nextCursor: null,
            activeOperation: null,
            retentionDays: config.retentionDays,
          },
          telemetryDeletion: result.telemetryPending > 0 ? "pending" : "none",
        },
      };
    },

    async operation(caller, operationId) {
      if (!uuidPattern.test(operationId)) return null;
      const found = await persistence.findOperation(caller.identityId, operationId);
      return found === null ? null : toOperation(found.operation);
    },

    async observe(caller, operationId): Promise<ChatObservation | null> {
      if (!uuidPattern.test(operationId)) return null;
      const found = await persistence.findOperation(caller.identityId, operationId);
      // A compaction has no answer to observe; its progress is the operation itself.
      if (found?.assistant == null) return null;
      const assistant = toAssistant(found.assistant);
      // Read after the operation: a stage is stored only while it runs, so a terminal operation's
      // stages are final and its replay ids never shift.
      const statuses = (await persistence.listStatuses(operationId)).map(toStatus);
      const elapsedMs = Math.max(0, now().getTime() - found.operation.admittedAt.getTime());
      return {
        operation: toOperation(found.operation),
        assistant,
        events: chatReplayEvents(found.operation.requestId, assistant, statuses),
        stage: stageOf(found.operation, elapsedMs),
        elapsedMs,
        terminal: found.operation.status !== "accepted" && found.operation.status !== "running",
      };
    },

    async claim(claim) {
      if (!uuidPattern.test(claim.operationId)) return { status: "wrong_grant" };
      const result = await persistence.claimGrant(claim.operationId, digest(claim.grant), now());
      if (result.status !== "claimed") return { status: result.status };
      const { operation } = result;
      return {
        status: "claimed",
        claimed: {
          claimed: true,
          kind: operation.kind,
          deadlineAt: operation.deadlineAt.toISOString(),
          allowanceUsd: operation.allowanceMicroUsd / 1_000_000,
          model: operation.model,
          effort: operation.effort,
          pricingVersion: operation.pricingVersion,
          contextRevision: operation.contextRevision,
        },
      };
    },

    async reconcile(operationId, body) {
      const parsed = ChatGenerationResultSchema.safeParse(body);
      const grant = parsed.success ? parsed.data.grant : grantOf(body);
      if (grant === null) return { status: "invalid" };
      if (!uuidPattern.test(operationId)) return { status: "wrong_grant" };
      const result = await persistence.reconcile(
        operationId,
        digest(grant),
        now(),
        parsed.success ? resultRecord(parsed.data) : invalidResult,
      );
      if (result.status === "reconciled" || result.status === "already") {
        return { status: result.status, operation: toOperation(result.operation) };
      }
      return { status: result.status };
    },

    async reportStatus(operationId, report): Promise<ChatStatusOutcome> {
      if (!uuidPattern.test(operationId)) return { status: "wrong_grant" };
      const result = await persistence.recordStatus({
        operationId,
        verifier: digest(report.grant),
        code: report.code,
        tool: report.tool ?? null,
        language: report.language ?? null,
        at: now(),
        limit: chatStatusMaxPerAttempt,
      });
      if (result.status === "recorded" || result.status === "skipped") {
        return { status: "reported", reported: { recorded: result.status === "recorded" } };
      }
      return { status: result.status };
    },

    async compact(caller, submission, context) {
      const recovered = async (): Promise<ChatCompactResult | null> => {
        const earlier = await persistence.findOperationByRequest(
          caller.identityId,
          submission.requestId,
        );
        if (earlier === null) return null;
        return earlier.kind === "compaction" && earlier.questionHash === compactionHash
          ? { status: "existing", operation: toOperation(earlier) }
          : { status: "conflict" };
      };
      const known = await recovered();
      if (known !== null) return known;
      const active = await persistence.findActiveOperation(caller.identityId);
      if (active !== null) return { status: "busy", operation: toOperation(active) };
      // A small context is answered locally, before any challenge, quota or spend; the admission
      // checks it again under the identity lock.
      const working = toContext(
        await persistence.workingContext(caller.conversationId, chatHistoryExchangeLimit),
      );
      if (working.exchanges.length < compactionMinimumExchanges) {
        return { status: "noop", reason: "nothing_to_compact" };
      }

      return redeemOnce<ChatCompactResult>(
        {
          identityId: caller.identityId,
          requestId: submission.requestId,
          questionHash: compactionHash,
          token: submission.challengeToken,
        },
        context,
        recovered,
        (challengeTokenHash) =>
          admitCompaction(caller, submission.requestId, challengeTokenHash, context),
        { conflict: { status: "conflict" }, challengeFailed: { status: "challenge_failed" } },
      );
    },

    async reconcileCompaction(operationId, body): Promise<ChatReconcileOutcome> {
      const parsed = ChatCompactionResultSchema.safeParse(body);
      const grant = parsed.success ? parsed.data.grant : grantOf(body);
      if (grant === null) return { status: "invalid" };
      if (!uuidPattern.test(operationId)) return { status: "wrong_grant" };
      const result = await persistence.reconcileCompaction(
        operationId,
        digest(grant),
        now(),
        parsed.success ? compactionRecord(parsed.data) : invalidCompaction,
      );
      if (result.status === "reconciled" || result.status === "already") {
        return { status: result.status, operation: toOperation(result.operation) };
      }
      return { status: result.status };
    },

    dispatchRefused(operationId) {
      return persistence.failUnclaimed(operationId, now(), {
        code: "unavailable",
        retryable: true,
      });
    },

    interruptOverdue(graceMs) {
      const at = now();
      return persistence.interruptOverdue(new Date(at.getTime() - graceMs), at, {
        code: "timeout",
        retryable: true,
      });
    },

    deleteExpired(limit) {
      const at = now();
      return persistence.deleteInactive(
        new Date(at.getTime() - config.retentionDays * dayMs),
        at,
        limit,
      );
    },

    async registerTelemetry(operationId, registration): Promise<ChatTelemetryOutcome> {
      if (!uuidPattern.test(operationId)) return { status: "wrong_grant" };
      const at = now();
      const result = await persistence.registerTelemetry({
        operationId,
        verifier: digest(registration.grant),
        traceId: registration.traceId,
        at,
        exportUntil: new Date(at.getTime() + chatTelemetryExportHorizonMs),
        expiresAt: new Date(at.getTime() + chatTelemetryRetentionDays * dayMs),
      });
      if (result.status === "recorded" || result.status === "refused") {
        const allowed = result.status === "recorded";
        return {
          status: "registered",
          registered: {
            traceId: registration.traceId,
            export: allowed ? "allowed" : "refused",
            // A refused trace's expiry is when its remote copy, should one exist, is deleted.
            expiresAt: (allowed ? result.expiresAt : result.deleteAfter).toISOString(),
          },
        };
      }
      return { status: result.status };
    },

    deleteTelemetry(run) {
      return runTelemetryDeletion(persistence, run, now());
    },

    async healthReport() {
      const at = now();
      const starts = spendWindowStarts(at);
      const since = new Date(at.getTime() - healthWindowMinutes * 60_000);
      const [dayMicroUsd, monthMicroUsd, counts] = await Promise.all([
        persistence.committedSpend("day", starts.day),
        persistence.committedSpend("month", starts.month),
        persistence.countFinishedOperations(since, at),
      ]);
      return {
        spend: { dayMicroUsd, monthMicroUsd },
        limits: {
          dayMicroUsd: policy.dailySpendLimitMicroUsd,
          monthMicroUsd: policy.monthlySpendLimitMicroUsd,
        },
        operations: { windowMinutes: healthWindowMinutes, ...counts },
      };
    },

    async usage(caller, context) {
      const at = now();
      const rules = namedQuotaRules(at);
      const windows = spendWindows(at, new Date(at.getTime() + policy.deadlineMs), policy);
      const read = await persistence.usage({
        identityId: caller?.identityId ?? null,
        conversationId: caller?.conversationId ?? null,
        fingerprint: fingerprint(context.clientAddress),
        at,
        quotas: rules.map((named) => named.rule),
        spend: windows,
        allowanceMicroUsd: policy.allowanceMicroUsd,
      });
      const counted = (reason: ChatRestrictionReason) => {
        const index = rules.findIndex((named) => named.reason === reason);
        const usage = read.quotas[index];
        const rule = rules[index]?.rule;
        if (usage === undefined || rule === undefined) throw new Error(`No ${reason} quota.`);
        const used = Math.min(usage.used, rule.limit);
        return { usage, used, limit: rule.limit, percent: (used * 100) / rule.limit };
      };
      // Every check that would refuse now; the one that holds longest decides when to retry.
      const refusals: { reason: ChatRestrictionReason; retryAt: Date }[] = [
        ...rules.flatMap((named, index) => {
          const retryAt = read.quotas[index]?.retryAt ?? null;
          return retryAt === null ? [] : [{ reason: named.reason, retryAt }];
        }),
        ...windows.flatMap((window, index) =>
          read.spendRoom[index] === false
            ? [{ reason: "service_budget" as const, retryAt: windowEnd(window) }]
            : [],
        ),
      ];
      const restriction = refusals.reduce<(typeof refusals)[number] | null>(
        (latest, refusal) =>
          latest === null || refusal.retryAt > latest.retryAt ? refusal : latest,
        null,
      );
      const twoHours = counted("two_hours");
      const day = counted("day");
      return {
        serverTime: at.toISOString(),
        model: { name: config.model, effort: config.effort },
        rollingTwoHours: {
          used: twoHours.used,
          limit: twoHours.limit,
          percent: twoHours.percent,
          nextReleaseAt: twoHours.usage.nextReleaseAt?.toISOString() ?? null,
        },
        utcDay: {
          used: day.used,
          limit: day.limit,
          percent: day.percent,
          resetsAt: nextUtcDay(at).toISOString(),
        },
        activeOperation: read.activeOperation === null ? null : toOperation(read.activeOperation),
        restriction:
          restriction === null
            ? null
            : { reason: restriction.reason, retryAt: restriction.retryAt.toISOString() },
        context:
          read.context === null
            ? { status: "unavailable" }
            : {
                status: "measured",
                operationId: read.context.operationId,
                measuredAt: read.context.measuredAt.toISOString(),
                estimatedInputTokens: read.context.estimatedInputTokens,
                reportedInputTokens: read.context.reportedInputTokens,
                capTokens: read.context.capTokens,
              },
        // Only an installed compaction measured the working context the next question carries.
        nextRequest:
          read.nextRequest === null
            ? { status: "unavailable" }
            : {
                status: "estimated",
                historyTokens: read.nextRequest.historyTokens,
                operationId: read.nextRequest.operationId,
                measuredAt: read.nextRequest.measuredAt.toISOString(),
              },
      };
    },
  };
}

const chatOff = (): never => {
  throw new Error("Visitor chat is not configured.");
};

/** The chat of a process without chat settings: every operation throws. */
export const unconfiguredChat: ChatService = {
  retentionDays: chatRetentionDaysDefault,
  open: chatOff,
  resolve: chatOff,
  conversation: chatOff,
  submit: chatOff,
  retry: chatOff,
  stop: chatOff,
  clear: chatOff,
  operation: chatOff,
  observe: chatOff,
  claim: chatOff,
  reconcile: chatOff,
  reportStatus: chatOff,
  compact: chatOff,
  reconcileCompaction: chatOff,
  dispatchRefused: chatOff,
  interruptOverdue: chatOff,
  deleteExpired: chatOff,
  registerTelemetry: chatOff,
  deleteTelemetry: chatOff,
  healthReport: chatOff,
  usage: chatOff,
};
