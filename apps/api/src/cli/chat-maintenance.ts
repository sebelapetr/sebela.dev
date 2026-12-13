// Maintenance adapter: deletes the visitor conversations past their retention, and the remote
// telemetry traces owed a deletion, straight through the services, in bounded batches, and
// prints the chat's health as counts, so a scheduled job can run it without a running HTTP server.
import { pathToFileURL } from "node:url";

import {
  createLangSmithTraceDeleter,
  openServices,
  readChatOptions,
  readDatabaseConfig,
  readTelemetryDeletionOptions,
  type ChatHealthReport,
  type ChatService,
  type ChatTelemetryDeletionReport,
  type ChatTraceDeleter,
} from "@sebela/services";

import type { CommandOutput } from "./api-keys.js";

const DEFAULT_BATCH_SIZE = 1_000;
const MAX_BATCH_SIZE = 10_000;
const DEFAULT_MAX_BATCHES = 100;
const MAX_BATCHES = 10_000;
/** LangSmith deletes at most 1000 traces per request. */
const MAX_TRACES_PER_REQUEST = 1_000;
const DEFAULT_MAX_REQUESTS = 10;
const MAX_REQUESTS = 1_000;

const USAGE = `Usage: chat-maintenance delete-expired [--batch-size <n>] [--max-batches <n>]
       chat-maintenance delete-telemetry [--batch-size <n>] [--max-requests <n>]
       chat-maintenance report

  delete-expired deletes the visitor identities last seen longer ago than the retention period
  (API_CHAT_RETENTION_DAYS), with their conversations, messages, operations and summaries, in at most
  --max-batches batches (default ${String(DEFAULT_MAX_BATCHES)}) of at most --batch-size
  conversations (default ${String(DEFAULT_BATCH_SIZE)}, at most ${String(MAX_BATCH_SIZE)}).
  The spend accounting and a count of each run, without content, stay.

  delete-telemetry hands the telemetry traces registered more than 30 days ago over for deletion,
  then deletes the due traces from LangSmith (API_LANGSMITH_API_URL, API_LANGSMITH_API_KEY,
  API_LANGSMITH_PROJECT) in at most --max-requests requests (default
  ${String(DEFAULT_MAX_REQUESTS)}, at most ${String(MAX_REQUESTS)}) of at most --batch-size traces
  (default ${String(DEFAULT_BATCH_SIZE)}, at most ${String(MAX_TRACES_PER_REQUEST)}), the longest due
  first. A failed request is retried later; a rate limit stops the run. Without the LangSmith
  settings it only hands expired traces over and reports how many deletions are pending.

  report prints one line of JSON with counts only: today's and this month's committed spend (UTC,
  micro-USD, active operations' reservations included), the API's daily and monthly spend limits,
  and the operations that finished in the last 60 minutes by status. Without the chat settings it
  prints "chat": "not_configured" with zeros.
`;

/** A whole number from 1 to `max`, or `null`. */
const count = (text: string | undefined, max: number): number | null => {
  if (text === undefined || !/^\d{1,6}$/.test(text)) return null;
  const value = Number(text);
  return value >= 1 && value <= max ? value : null;
};

/** Each flag's value, each a whole number from 1 to its maximum, or `null` for bad usage. */
function parseFlags(
  flags: readonly string[],
  allowed: Readonly<Record<string, { value: number; max: number }>>,
): Record<string, number> | null {
  if (flags.length % 2 !== 0) return null;
  const values: Record<string, number> = {};
  for (const [name, { value }] of Object.entries(allowed)) values[name] = value;
  for (let index = 0; index < flags.length; index += 2) {
    const name = flags[index] ?? "";
    const rule = allowed[name];
    if (rule === undefined) return null;
    const value = count(flags[index + 1], rule.max);
    if (value === null) return null;
    values[name] = value;
  }
  return values;
}

const telemetrySummary = (report: ChatTelemetryDeletionReport) =>
  report.configured
    ? `telemetry deletion: ${String(report.swept)} swept, ${String(report.sent)} sent in ` +
      `${String(report.requests)} requests, ${String(report.completed)} completed, ` +
      `${String(report.failed)} failed, ${String(report.pending)} pending` +
      `${report.rateLimited ? "; rate limited, stopped" : ""}\n`
    : `${String(report.swept)} expired telemetry references swept; ` +
      `telemetry deletion not configured; ${String(report.pending)} pending\n`;

function notConfigured(output: CommandOutput): number {
  output.err("The chat is not configured; nothing was deleted.\n");
  return 1;
}

const notConfiguredReport: ChatHealthReport = {
  spend: { dayMicroUsd: 0, monthMicroUsd: 0 },
  limits: { dayMicroUsd: 0, monthMicroUsd: 0 },
  operations: { windowMinutes: 60, completed: 0, failed: 0, interrupted: 0, cancelled: 0 },
};

/**
 * The report as one JSON line, rebuilt key by key so nothing but the fixed keys and their
 * numbers can ever reach the output.
 */
const healthJson = (configured: boolean, report: ChatHealthReport) =>
  `${JSON.stringify({
    chat: configured ? "configured" : "not_configured",
    spend: { dayMicroUsd: report.spend.dayMicroUsd, monthMicroUsd: report.spend.monthMicroUsd },
    limits: { dayMicroUsd: report.limits.dayMicroUsd, monthMicroUsd: report.limits.monthMicroUsd },
    operations: {
      windowMinutes: report.operations.windowMinutes,
      completed: report.operations.completed,
      failed: report.operations.failed,
      interrupted: report.operations.interrupted,
      cancelled: report.operations.cancelled,
    },
  })}\n`;

/**
 * A failure in one line without its message, which may carry an address, a role or a query:
 * the error's class and, when it has a plain one, its code.
 */
function redacted(error: unknown): string {
  const name = error instanceof Error && /^[A-Za-z]{1,40}$/.test(error.name) ? error.name : "Error";
  const code: unknown =
    typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
  return typeof code === "string" && /^[A-Z0-9_]{1,32}$/.test(code) ? `${name} ${code}` : name;
}

/**
 * Runs the chat-maintenance command and returns the exit code: 0 when the run finished, also
 * when some remote deletions failed or were rate limited (they stay pending and are retried),
 * 2 for bad usage, which changes nothing. With the chat off (`chat` is `null`) the deletions
 * exit 1 and the report prints the not-configured result.
 *
 * - `delete-expired [--batch-size <n>] [--max-batches <n>]`
 * - `delete-telemetry [--batch-size <n>] [--max-requests <n>]`, sending through `deleter`, or
 *   only handing expired traces over when it is `null`.
 * - `report`: the chat's health as one line of counts-only JSON; a failure exits 1 with one
 *   redacted line.
 */
export async function runChatMaintenanceCommand(
  args: readonly string[],
  chat: Pick<ChatService, "deleteExpired" | "deleteTelemetry" | "healthReport"> | null,
  output: CommandOutput,
  deleter: ChatTraceDeleter | null = null,
): Promise<number> {
  const [command, ...flags] = args;
  if (command === "report") {
    if (flags.length > 0) {
      output.err(USAGE);
      return 2;
    }
    if (chat === null) {
      output.out(healthJson(false, notConfiguredReport));
      return 0;
    }
    let report: ChatHealthReport;
    try {
      report = await chat.healthReport();
    } catch (error) {
      output.err(`The chat health report failed (${redacted(error)}).\n`);
      return 1;
    }
    output.out(healthJson(true, report));
    return 0;
  }

  if (command === "delete-telemetry") {
    const values = parseFlags(flags, {
      "--batch-size": { value: DEFAULT_BATCH_SIZE, max: MAX_TRACES_PER_REQUEST },
      "--max-requests": { value: DEFAULT_MAX_REQUESTS, max: MAX_REQUESTS },
    });
    const batchSize = values?.["--batch-size"];
    const maxRequests = values?.["--max-requests"];
    if (batchSize === undefined || maxRequests === undefined) {
      output.err(USAGE);
      return 2;
    }
    if (chat === null) return notConfigured(output);
    output.out(telemetrySummary(await chat.deleteTelemetry({ deleter, batchSize, maxRequests })));
    return 0;
  }

  const values =
    command === "delete-expired"
      ? parseFlags(flags, {
          "--batch-size": { value: DEFAULT_BATCH_SIZE, max: MAX_BATCH_SIZE },
          "--max-batches": { value: DEFAULT_MAX_BATCHES, max: MAX_BATCHES },
        })
      : null;
  const batchSize = values?.["--batch-size"];
  const maxBatches = values?.["--max-batches"];
  if (batchSize === undefined || maxBatches === undefined) {
    output.err(USAGE);
    return 2;
  }
  if (chat === null) return notConfigured(output);

  let total = 0;
  let full = false;
  for (let batch = 0; batch < maxBatches; batch += 1) {
    const deleted = await chat.deleteExpired(batchSize);
    total += deleted;
    full = deleted === batchSize;
    if (!full) break;
  }
  output.out(`${String(total)} expired conversations deleted${full ? "; more may remain" : ""}\n`);
  return 0;
}

async function main() {
  const output: CommandOutput = {
    out: (text) => process.stdout.write(text),
    err: (text) => process.stderr.write(text),
  };
  const chat = readChatOptions(process.env);
  if (chat === null) {
    process.exitCode = await runChatMaintenanceCommand(process.argv.slice(2), null, output);
    return;
  }
  const telemetry = readTelemetryDeletionOptions(process.env);
  const deleter = telemetry === null ? null : createLangSmithTraceDeleter(telemetry);
  const services = openServices(readDatabaseConfig(process.env), { chat });
  try {
    process.exitCode = await runChatMaintenanceCommand(
      process.argv.slice(2),
      services.chat,
      output,
      deleter,
    );
  } finally {
    await services.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    // The report runs unattended and its output is forwarded, so it never prints a message.
    process.stderr.write(
      process.argv[2] === "report"
        ? `The chat health report failed (${redacted(error)}).\n`
        : `${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exitCode = 1;
  });
}
