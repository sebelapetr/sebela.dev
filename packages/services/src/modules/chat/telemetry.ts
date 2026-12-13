import type { ChatPersistence } from "@sebela/db";

import type {
  ChatTelemetryDeletionReport,
  ChatTelemetryDeletionRun,
  ChatTraceDeleter,
  ChatTraceDeletionResult,
} from "./types.js";

/** LangSmith accepts at most this many trace ids in one deletion request. */
const maxTracesPerRequest = 1000;

/** The first wait after a failed deletion; it doubles with each further failure. */
const failureBackoffMs = 15 * 60 * 1000;

/** The longest wait between two attempts of one deletion. */
const maxFailureBackoffMs = 24 * 60 * 60 * 1000;

/**
 * How long a run holds the deletions it took; a run that dies meanwhile leaves them due again
 * after this, as if the attempt had failed once without being counted.
 */
const leaseMs = 15 * 60 * 1000;

/** How long one deletion request may take. */
const defaultTimeoutMs = 30_000;

/** The tracing project names the AI service accepts (`AI_SERVICE_LANGSMITH_PROJECT`). */
const projectName = /^[A-Za-z0-9._-]{1,100}$/;

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface LangSmithDeletionOptions {
  readonly apiUrl: string;
  readonly apiKey: string;
  readonly project: string;
}

export interface LangSmithTraceDeleterOptions extends LangSmithDeletionOptions {
  readonly fetch?: typeof fetch;
  readonly timeoutMs?: number;
  readonly now?: () => Date;
}

/**
 * Reads remote telemetry deletion settings: `API_LANGSMITH_API_URL`, `API_LANGSMITH_API_KEY`
 * and `API_LANGSMITH_PROJECT`. Any of them missing or blank turns remote deletion off (`null`).
 * An unusable API address or project name throws; the error never contains the key.
 */
export function readTelemetryDeletionOptions(
  env: Readonly<Record<string, string | undefined>>,
): LangSmithDeletionOptions | null {
  const apiUrl = env["API_LANGSMITH_API_URL"]?.trim() ?? "";
  const apiKey = env["API_LANGSMITH_API_KEY"]?.trim() ?? "";
  const project = env["API_LANGSMITH_PROJECT"]?.trim() ?? "";
  if (apiUrl === "" || apiKey === "" || project === "") return null;
  let parsed: URL;
  try {
    parsed = new URL(apiUrl);
  } catch {
    throw new Error("API_LANGSMITH_API_URL is not an absolute http(s) address.");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("API_LANGSMITH_API_URL is not an absolute http(s) address.");
  }
  if (!projectName.test(project)) {
    throw new Error("API_LANGSMITH_PROJECT must be at most 100 letters, digits, `.`, `-` or `_`.");
  }
  return { apiUrl: withoutTrailingSlashes(apiUrl), apiKey, project };
}

/** `value` without its trailing slashes, in linear time (a regular expression here backtracks). */
function withoutTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value[end - 1] === "/") end -= 1;
  return value.slice(0, end);
}

/** Milliseconds a `Retry-After` value asks to wait, or `null` when it names nothing usable. */
function retryAfterMs(value: string | null, now: Date): number | null {
  if (value === null) return null;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed) * 1000;
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) return null;
  return Math.max(0, date - now.getTime());
}

/** The registered trace id (32 hexadecimal digits) as LangSmith's UUID of the trace's root run. */
function runId(traceId: string): string {
  if (!/^[0-9a-f]{32}$/i.test(traceId)) {
    throw new Error("A trace id is not 32 hexadecimal digits.");
  }
  const hex = traceId.toLowerCase();
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

/** The id of the project named exactly `project` in a sessions answer, or `null`. */
function projectIdIn(body: unknown, project: string): string | null {
  if (typeof body !== "object" || body === null || !("items" in body)) return null;
  if (!Array.isArray(body.items)) return null;
  for (const item of body.items as unknown[]) {
    if (typeof item !== "object" || item === null) continue;
    if (!("name" in item) || item.name !== project || !("id" in item)) continue;
    return typeof item.id === "string" && uuidPattern.test(item.id) ? item.id : null;
  }
  return null;
}

type Answer = { readonly response: Response } | { readonly result: ChatTraceDeletionResult };

/**
 * Deletes traces from LangSmith. The tracing project's id is looked up once by its exact name
 * (`GET /api/v2/sessions?name=`) and kept; each call then sends one `POST /api/v1/runs/delete`
 * with the traces' root run ids, which are the registered trace ids as UUIDs. Both requests carry
 * the API key in `x-api-key`. A 2xx answer is `accepted`: LangSmith deletes asynchronously. A 429
 * on either request reports the wait `Retry-After` asks for; any other non-success answer, a
 * lookup without a project of that name, a timeout or a network error is `failed`, and a failed
 * lookup is tried again on the next call. Neither the key nor the trace ids are logged.
 */
export function createLangSmithTraceDeleter(
  options: LangSmithTraceDeleterOptions,
): ChatTraceDeleter {
  const send = options.fetch ?? fetch;
  const now = options.now ?? (() => new Date());
  const apiUrl = withoutTrailingSlashes(options.apiUrl);
  const sessionsUrl = `${apiUrl}/api/v2/sessions?${new URLSearchParams({ name: options.project }).toString()}`;
  const deleteUrl = `${apiUrl}/api/v1/runs/delete`;
  const timeoutMs = options.timeoutMs ?? defaultTimeoutMs;
  let projectId: string | null = null;

  async function request(url: string, init: RequestInit): Promise<Answer> {
    let response: Response;
    try {
      response = await send(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
    } catch {
      return { result: { status: "failed" } };
    }
    if (response.status === 429) {
      return {
        result: {
          status: "rate_limited",
          retryAfterMs: retryAfterMs(response.headers.get("retry-after"), now()),
        },
      };
    }
    if (!response.ok) return { result: { status: "failed" } };
    return { response };
  }

  async function project(): Promise<string | ChatTraceDeletionResult> {
    if (projectId !== null) return projectId;
    const answer = await request(sessionsUrl, {
      method: "GET",
      headers: { "x-api-key": options.apiKey, accept: "application/json" },
    });
    if ("result" in answer) return answer.result;
    let body: unknown;
    try {
      body = await answer.response.json();
    } catch {
      return { status: "failed" };
    }
    const id = projectIdIn(body, options.project);
    if (id === null) return { status: "failed" };
    projectId = id;
    return id;
  }

  return {
    async deleteTraces(traceIds): Promise<ChatTraceDeletionResult> {
      if (traceIds.length > maxTracesPerRequest) {
        throw new Error(`At most ${String(maxTracesPerRequest)} traces are deleted per request.`);
      }
      const runIds = traceIds.map(runId);
      const session = await project();
      if (typeof session !== "string") return session;
      const answer = await request(deleteUrl, {
        method: "POST",
        headers: { "x-api-key": options.apiKey, "content-type": "application/json" },
        body: JSON.stringify({ trace_ids: runIds, session_id: session }),
      });
      if ("result" in answer) return answer.result;
      await answer.response.body?.cancel();
      return { status: "accepted" };
    },
  };
}

/**
 * One bounded maintenance run at `at`: hands at most `maxRequests` batches of expired references
 * over, then, when a deleter is configured, sends at most `maxRequests` requests of due deletions,
 * the longest due first. A failure or error backs that batch off and the run goes on; a rate limit
 * waits as told (or backs off) and stops the run.
 */
export async function runTelemetryDeletion(
  persistence: ChatPersistence,
  run: ChatTelemetryDeletionRun,
  at: Date,
): Promise<ChatTelemetryDeletionReport> {
  const batchSize = Math.min(Math.max(1, Math.floor(run.batchSize)), maxTracesPerRequest);
  const maxRequests = Math.max(1, Math.floor(run.maxRequests));
  const report: ChatTelemetryDeletionReport = {
    configured: run.deleter !== null,
    swept: 0,
    requests: 0,
    sent: 0,
    completed: 0,
    failed: 0,
    pending: 0,
    rateLimited: false,
  };

  for (let batch = 0; batch < maxRequests; batch += 1) {
    const moved = await persistence.sweepExpiredTelemetry(at, batchSize);
    report.swept += moved;
    if (moved < batchSize) break;
  }

  const { deleter } = run;
  while (deleter !== null && report.requests < maxRequests) {
    const taken = await persistence.claimDueTelemetryDeletions(
      at,
      batchSize,
      new Date(at.getTime() + leaseMs),
    );
    if (taken.length === 0) break;
    const traceIds = taken.map((deletion) => deletion.traceId);
    report.requests += 1;
    report.sent += traceIds.length;
    let result: ChatTraceDeletionResult;
    try {
      result = await deleter.deleteTraces(traceIds);
    } catch {
      result = { status: "failed" };
    }
    if (result.status === "accepted") {
      await persistence.settleTelemetryDeletions({ outcome: "completed", traceIds, at });
      report.completed += traceIds.length;
    } else {
      const retryAt =
        result.status === "rate_limited" && result.retryAfterMs !== null
          ? new Date(at.getTime() + result.retryAfterMs)
          : null;
      await persistence.settleTelemetryDeletions({
        outcome: "retry",
        traceIds,
        at,
        retryAt,
        backoffMs: failureBackoffMs,
        maxBackoffMs: maxFailureBackoffMs,
      });
      report.failed += traceIds.length;
      if (result.status === "rate_limited") {
        report.rateLimited = true;
        break;
      }
    }
    if (taken.length < batchSize) break;
  }

  report.pending = await persistence.telemetryDeletionBacklog();
  return report;
}
