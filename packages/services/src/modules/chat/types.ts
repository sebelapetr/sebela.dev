import type {
  ChatAssistantMessage,
  ChatCompactionSubmission,
  ChatContextSummary,
  ChatConversation,
  ChatConversationClear,
  ChatConversationCleared,
  ChatConversationQuery,
  ChatGrantClaim,
  ChatGrantClaimed,
  ChatMessageSubmission,
  ChatOperation,
  ChatProgressStage,
  ChatRetrySubmission,
  ChatSourceKind,
  ChatStatusReport,
  ChatStatusReported,
  ChatStreamEvent,
  ChatTelemetryRegistered,
  ChatTelemetryRegistration,
  ChatUsage,
} from "@sebela/contracts";

import type { ChatPolicy } from "./policy.js";

/**
 * Checks one bot-challenge token server-side; `false` for any failure, never throws. The visitor's
 * address is `null` when the API could not establish it.
 */
export interface ChallengeVerifier {
  verify(token: string, remoteAddress: string | null): Promise<boolean>;
}

export interface ChatConfig {
  readonly fingerprintKey: string;
  readonly retentionDays: number;
  readonly model: string;
  /** The main model's reasoning effort, bound to each admitted operation. */
  readonly effort: string;
  readonly pricingVersion: string;
}

export interface ChatOptions {
  readonly config: ChatConfig;
  readonly verifier: ChallengeVerifier;
}

export interface ChatServiceOptions extends ChatOptions {
  readonly now?: () => Date;
  readonly policy?: ChatPolicy;
}

/** The visitor a cookie resolved to; never taken from a request field. */
export interface ChatCaller {
  readonly identityId: string;
  readonly conversationId: string;
}

export interface ChatOpened {
  readonly caller: ChatCaller;
  /** A new cookie value to set, or `null` when the presented cookie resolved. */
  readonly cookie: string | null;
}

/**
 * A completed answered exchange as the AI service receives it for context: one with a language, a
 * question and an answer; any other stored exchange is left out.
 */
export interface ChatHistoryExchange {
  readonly question: string;
  readonly answer: string;
  readonly language: "en" | "cs";
  readonly sources: readonly { kind: ChatSourceKind; recordId: string; title: string }[];
}

/** Everything the AI service needs for one admitted question, grant included. */
export interface ChatDispatch {
  readonly operationId: string;
  readonly grant: string;
  readonly question: string;
  /** The summary a compaction installed before `history`; `null` when there is none. */
  readonly summary: ChatContextSummary | null;
  /** The working context's exchanges after the summary, oldest first. */
  readonly history: readonly ChatHistoryExchange[];
  /** The question's date in the site's time zone, `YYYY-MM-DD`. */
  readonly today: string;
  readonly deadlineAt: string;
  readonly contextRevision: number;
  readonly model: string;
  /** The main model's reasoning effort bound at admission. */
  readonly effort: string;
  readonly pricingVersion: string;
  readonly allowanceUsd: number;
}

export type ChatSubmitResult =
  | { status: "admitted"; operation: ChatOperation; dispatch: ChatDispatch }
  | { status: "existing"; operation: ChatOperation }
  | { status: "conflict" }
  | { status: "busy"; operation: ChatOperation }
  | { status: "challenge_failed" }
  | { status: "quota_exceeded"; retryAt: Date }
  | { status: "budget_exhausted" };

/**
 * Everything the AI service needs for one admitted compaction: the working context at
 * `contextRevision` (the summary and the exchanges after it, oldest first) and the bound terms.
 */
export interface ChatCompactionDispatch {
  readonly operationId: string;
  readonly grant: string;
  readonly summary: ChatContextSummary | null;
  readonly exchanges: readonly ChatHistoryExchange[];
  readonly deadlineAt: string;
  readonly contextRevision: number;
  readonly model: string;
  readonly effort: string;
  readonly pricingVersion: string;
  readonly allowanceUsd: number;
}

export type ChatCompactResult =
  | { status: "started"; operation: ChatOperation; dispatch: ChatCompactionDispatch }
  /** The request id already started this compaction; recovered without a challenge. */
  | { status: "existing"; operation: ChatOperation }
  /** The working context is already small: nothing was verified, counted or reserved. */
  | { status: "noop"; reason: "nothing_to_compact" }
  | Exclude<ChatSubmitResult, { status: "admitted" | "existing" }>;

/** A retry is a submission keyed by its own id, of an attempt that must exist and have failed. */
export type ChatRetryOutcome =
  | ChatSubmitResult
  | { status: "not_found" }
  /** Not a retryable failure of the conversation's latest question. */
  | { status: "not_retryable" };

export type ChatStopOutcome =
  /** `running` tells whether a generation claimed the grant and must be told to stop. */
  | { status: "stopped"; operation: ChatOperation; running: boolean }
  /** It had already ended; returned unchanged. */
  | { status: "finished"; operation: ChatOperation };

export interface ChatClearOutcome {
  readonly cleared: ChatConversationCleared;
  /** The operations that were active and are cancelled; the AI service is told to stop them. */
  readonly cancelled: readonly string[];
}

export interface ChatObservation {
  readonly operation: ChatOperation;
  readonly assistant: ChatAssistantMessage;
  /** The stored answer as stream events, identical on every call. */
  readonly events: ChatStreamEvent[];
  readonly stage: ChatProgressStage;
  readonly elapsedMs: number;
  readonly terminal: boolean;
}

export type ChatClaimOutcome =
  | { status: "claimed"; claimed: ChatGrantClaimed }
  | { status: "refused" }
  | { status: "wrong_grant" };

export type ChatReconcileOutcome =
  | { status: "reconciled" | "already"; operation: ChatOperation }
  /** Its conversation was cleared; nothing was stored but the measured cost. */
  | { status: "deleted" }
  | { status: "not_claimed" }
  | { status: "wrong_grant" }
  | { status: "invalid" };

export type ChatStatusOutcome =
  /** `recorded: false` when the answer is over, already `done` or at the per-attempt cap. */
  | { status: "reported"; reported: ChatStatusReported }
  | { status: "not_claimed" }
  /** Another grant, an unknown operation or a compaction. */
  | { status: "wrong_grant" };

export type ChatTelemetryOutcome =
  | { status: "registered"; registered: ChatTelemetryRegistered }
  | { status: "not_claimed" }
  | { status: "wrong_grant" }
  /** The trace id is already registered for another operation. */
  | { status: "trace_conflict" };

/** How the trace store answered one deletion request. */
export type ChatTraceDeletionResult =
  | { status: "accepted" }
  /** `retryAfterMs` is `null` when the answer named no usable `Retry-After`. */
  | { status: "rate_limited"; retryAfterMs: number | null }
  | { status: "failed" };

/** Deletes traces from the remote trace store; at most 1000 ids per call. */
export interface ChatTraceDeleter {
  deleteTraces(traceIds: readonly string[]): Promise<ChatTraceDeletionResult>;
}

export interface ChatTelemetryDeletionRun {
  /** `null` when remote deletion is not configured: expiry is still swept, nothing is sent. */
  deleter: ChatTraceDeleter | null;
  /** Traces per deletion request, at most 1000. */
  batchSize: number;
  /** Deletion requests in this run at most. */
  maxRequests: number;
}

/**
 * The chat's health for an operator, counts only: the committed spend of the current UTC day and
 * month against the policy's limits, and how the operations of the last `windowMinutes` ended.
 */
export interface ChatHealthReport {
  spend: { dayMicroUsd: number; monthMicroUsd: number };
  limits: { dayMicroUsd: number; monthMicroUsd: number };
  operations: {
    windowMinutes: number;
    completed: number;
    failed: number;
    interrupted: number;
    cancelled: number;
  };
}

export interface ChatTelemetryDeletionReport {
  configured: boolean;
  /** Expired references handed over for deletion. */
  swept: number;
  requests: number;
  sent: number;
  completed: number;
  failed: number;
  /** Deletions still owed after the run, due or not. */
  pending: number;
  /** The trace store refused with 429; the run stopped. */
  rateLimited: boolean;
}

export interface ChatService {
  readonly retentionDays: number;
  /**
   * Resolves the presented cookie, or creates a new identity and its conversation with a new
   * cookie value when it is missing, unknown or malformed. Only an explicit chat action (a
   * question, a compaction or a clear) opens; a read resolves.
   */
  open(cookie: string | null): Promise<ChatOpened>;
  /**
   * Resolves the presented cookie to its caller and refreshes its last activity; `null` for a
   * missing, unknown or malformed cookie. Never creates an identity.
   */
  resolve(cookie: string | null): Promise<ChatCaller | null>;
  /** The caller's conversation; a caller without an identity (`null`) reads it empty, without an ID. */
  conversation(caller: ChatCaller | null, query: ChatConversationQuery): Promise<ChatConversation>;
  submit(
    caller: ChatCaller,
    submission: ChatMessageSubmission,
    context: { clientAddress: string | null },
  ): Promise<ChatSubmitResult>;
  /**
   * Retries a failed attempt as a new attempt of the same request: a used `retryId` and an
   * active or completed attempt are recovered before the challenge; then the same gates as a
   * submission apply.
   */
  retry(
    caller: ChatCaller,
    operationId: string,
    submission: ChatRetrySubmission,
    context: { clientAddress: string | null },
  ): Promise<ChatRetryOutcome>;
  /** Stops the caller's active operation; `null` for another identity's or an unknown one. */
  stop(caller: ChatCaller, operationId: string): Promise<ChatStopOutcome | null>;
  /**
   * Clears the caller's conversation when `conversationId` names it: cancels active work, deletes
   * the messages and starts a fresh conversation; quotas and spend stay. Another id clears nothing.
   */
  clear(caller: ChatCaller, request: ChatConversationClear): Promise<ChatClearOutcome>;
  operation(caller: ChatCaller, operationId: string): Promise<ChatOperation | null>;
  observe(caller: ChatCaller, operationId: string): Promise<ChatObservation | null>;
  claim(claim: ChatGrantClaim): Promise<ChatClaimOutcome>;
  reconcile(operationId: string, body: unknown): Promise<ChatReconcileOutcome>;
  /**
   * Records one stage of a claimed, running answer under its grant, stamped with the service's
   * clock, for the visitor's stream. Never changes the answer, its deadline or its cost.
   */
  reportStatus(operationId: string, report: ChatStatusReport): Promise<ChatStatusOutcome>;
  /**
   * Compacts the caller's working context. A request id already used is recovered and an active
   * operation refuses before any challenge; a context of fewer than three exchanges is a local
   * no-op. Otherwise the same challenge, quota and spend gates as a question apply, and no
   * message is appended. Never retried automatically.
   */
  compact(
    caller: ChatCaller,
    submission: ChatCompactionSubmission,
    context: { clientAddress: string | null },
  ): Promise<ChatCompactResult>;
  /**
   * Stores a compaction's result once: a valid `compacted` one installs its summary at the
   * operation's context revision; an invalid body with a grant is stored as a failure. The prior
   * working context stays for anything else. An answer's operation is `wrong_grant`.
   */
  reconcileCompaction(operationId: string, body: unknown): Promise<ChatReconcileOutcome>;
  dispatchRefused(operationId: string): Promise<boolean>;
  interruptOverdue(graceMs: number): Promise<string[]>;
  deleteExpired(limit: number): Promise<number>;
  /**
   * Registers one trace of a claimed operation before the AI service exports it, under the
   * operation's grant. An unknown, deleted or cleared operation's trace is `refused` and owed a
   * remote deletion once the export horizon has passed. Repeated registrations answer alike.
   */
  registerTelemetry(
    operationId: string,
    registration: ChatTelemetryRegistration,
  ): Promise<ChatTelemetryOutcome>;
  /**
   * Hands expired trace references over for deletion, then sends the due deletions oldest first
   * in bounded requests: failures back off, a rate limit stops the run.
   */
  deleteTelemetry(run: ChatTelemetryDeletionRun): Promise<ChatTelemetryDeletionReport>;
  /** The chat's spend against its limits and the last hour's outcomes, counts only. */
  healthReport(): Promise<ChatHealthReport>;
  /**
   * The caller's own usage and policy snapshot; never another visitor's or the global spend. A
   * caller without an identity (`null`) has empty meters, though its network and the spend may
   * still restrict a first question.
   */
  usage(caller: ChatCaller | null, context: { clientAddress: string | null }): Promise<ChatUsage>;
}
