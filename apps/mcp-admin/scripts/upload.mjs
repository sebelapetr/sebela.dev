#!/usr/bin/env node
// @ts-check

// Uploads one image or PDF from the owner's disk through MCP Admin's `upload` tool and prints the
// new media ID, so a model never carries the file's bytes in its own tool call.
//
//   node apps/mcp-admin/scripts/upload.mjs <file> [--alt <text>]
//
// Plain Node, no dependencies and no build: it runs from a checkout on the owner's machine.
//
// - `SEBELA_MCP_URL`: MCP Admin's `/mcp` address, for example the local end of the SSH tunnel.
// - `SEBELA_ADMIN_KEY_FILE`: a file holding only the owner's API key. It must be a regular file
//   owned by the current user that nobody else may read or write (`chmod 600`); anything else is
//   refused before a request is made.
//
// It sends exactly one JSON-RPC `tools/call` request and prints exactly one JSON line on stdout:
// `{"ok":true,"id":"<media ID>","record":{...}}`, or `{"ok":false,"error":{"code","message",
// "fields"?}}` with the tool's error codes (`field`, `conflict`, `unavailable`, `uncertain`, ...)
// plus `usage` and `key_file`. Exit status: 0 stored, 1 refused or failed, 2 wrong usage. The key
// is never printed: every line it writes has the key and its secret part removed first.
import { open, stat } from "node:fs/promises";
import { basename } from "node:path";

const USAGE = "Usage: node apps/mcp-admin/scripts/upload.mjs <file> [--alt <text>]";
/** How long the one request may take before the outcome is reported as uncertain. */
const TIMEOUT_MS = 120_000;
/** Network failures that prove the request never reached the server. */
const NOT_SENT = new Set(["ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "EHOSTUNREACH", "ENETUNREACH"]);

/**
 * @typedef {{ path: string, message: string }} FieldError
 * @typedef {{ code: string, message: string, fields?: FieldError[] }} UploadError
 * @typedef {{ ok: true, id: string, record: unknown } | { ok: false, error: UploadError }} Outcome
 */

/** Values that must never be printed: the key and its secret part. */
/** @type {string[]} */
const secrets = [];

class Refusal extends Error {
  /**
   * @param {UploadError} error
   * @param {number} [status]
   */
  constructor(error, status = 1) {
    super(error.message);
    this.error = error;
    this.status = status;
  }
}

/** @param {string} message */
const usage = (message) => new Refusal({ code: "usage", message: `${message} ${USAGE}` }, 2);

/** @param {string} message */
const keyFileError = (message) => new Refusal({ code: "key_file", message });

/** @param {string} message */
const fileError = (message) =>
  new Refusal({
    code: "field",
    message,
    fields: [{ path: "file", message }],
  });

/** @param {string} text */
function redact(text) {
  let clean = text;
  for (const secret of secrets) clean = clean.split(secret).join("[redacted]");
  return clean;
}

/** @param {Outcome} outcome */
function print(outcome) {
  process.stdout.write(`${redact(JSON.stringify(outcome))}\n`);
}

/** @param {string[]} args */
function parseArgs(args) {
  /** @type {string[]} */
  const files = [];
  /** @type {string | undefined} */
  let altText;
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index] ?? "";
    if (arg === "--alt") {
      const value = args[index + 1];
      if (value === undefined) throw usage("`--alt` needs a text.");
      altText = value;
      index += 1;
    } else if (arg.startsWith("--alt=")) {
      altText = arg.slice("--alt=".length);
    } else if (arg.startsWith("--")) {
      throw usage(`Unknown option ${JSON.stringify(arg)}.`);
    } else {
      files.push(arg);
    }
  }
  const [file] = files;
  if (files.length !== 1 || file === undefined) throw usage("Name exactly one file.");
  return { file, altText };
}

/** @param {string | undefined} value */
function parseUrl(value) {
  if (!value) throw usage("Set SEBELA_MCP_URL to MCP Admin's /mcp address.");
  /** @type {URL} */
  let url;
  try {
    url = new URL(value);
  } catch {
    throw usage("SEBELA_MCP_URL is not an address.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw usage("SEBELA_MCP_URL must be an http or https address.");
  }
  if (url.username || url.password || url.search || url.hash) {
    throw usage("SEBELA_MCP_URL must not carry credentials, a query or a fragment.");
  }
  return url;
}

/** @param {string} path */
async function readUpload(path) {
  /** @type {import("node:fs").Stats} */
  let info;
  try {
    info = await stat(path);
  } catch {
    throw fileError("The file cannot be read; nothing was sent.");
  }
  if (!info.isFile()) throw fileError("The path is not a regular file; nothing was sent.");
  if (info.size === 0) throw fileError("The file is empty; nothing was sent.");
  const handle = await open(path, "r").catch(() => {
    throw fileError("The file cannot be read; nothing was sent.");
  });
  try {
    return await handle.readFile();
  } finally {
    await handle.close();
  }
}

/**
 * Reads the key from a regular file owned by this user that nobody else may read or write. The
 * checks run on the opened file, so the file cannot be swapped between the check and the read.
 *
 * @param {string | undefined} path
 */
async function readKey(path) {
  if (!path) throw keyFileError("Set SEBELA_ADMIN_KEY_FILE to a file holding only your API key.");
  const uid = process.getuid?.();
  if (uid === undefined) {
    throw keyFileError("This platform cannot check the key file's permissions; nothing was sent.");
  }
  /** @type {import("node:fs/promises").FileHandle} */
  let handle;
  try {
    handle = await open(path, "r");
  } catch {
    throw keyFileError("The key file cannot be opened; nothing was sent.");
  }
  try {
    const info = await handle.stat();
    if (!info.isFile()) throw keyFileError("The key file is not a regular file; nothing was sent.");
    if (info.uid !== uid) {
      throw keyFileError("The key file must belong to you; nothing was sent.");
    }
    if ((info.mode & 0o077) !== 0) {
      throw keyFileError(
        "Others may read or write the key file; run `chmod 600` on it first. Nothing was sent.",
      );
    }
    const key = (await handle.readFile("utf8")).trim();
    if (key.length === 0) throw keyFileError("The key file is empty; nothing was sent.");
    secrets.push(key);
    const secret = /^sebela_[0-9a-f]{16}_(.+)$/.exec(key)?.[1];
    if (secret) secrets.push(secret);
    return key;
  } finally {
    await handle.close();
  }
}

/**
 * The JSON-RPC message answering request 1 from a JSON or server-sent-events body.
 *
 * @param {string} contentType
 * @param {string} body
 * @returns {unknown}
 */
function readMessage(contentType, body) {
  if (!contentType.includes("text/event-stream")) return JSON.parse(body);
  /** @type {unknown} */
  let answer;
  for (const event of body.split(/\r?\n\r?\n/)) {
    const data = event
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice("data:".length).trimStart())
      .join("\n");
    if (!data) continue;
    const message = /** @type {unknown} */ (JSON.parse(data));
    if (isRecord(message) && message["id"] === 1) answer = message;
  }
  if (answer === undefined) throw new Error("The stream held no answer.");
  return answer;
}

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** @param {unknown} value */
const text = (value) => (typeof value === "string" ? value : "");

/** The outcome when the request may have reached the tool and its answer is unknown. */
const UNCERTAIN = /** @type {const} */ ({
  ok: false,
  error: {
    code: "uncertain",
    message:
      "The request may have reached MCP Admin, but its answer was lost or cannot be read; the " +
      "outcome is unknown. Read the recent changes before trying again.",
  },
});

/** Statuses that may come after the tool ran (a server error, a failed or slow upstream). */
const MAYBE_RAN = new Set([500, 502, 504]);

/**
 * A non-200 answer. A redirect is never followed. 500, 502 and 504 may come after the tool ran,
 * so they are uncertain; every other status is a refusal before the tool ran, with the server's
 * own `{ error: { code, message } }` when it sent one.
 *
 * @param {number} status
 * @param {string} body
 * @returns {Outcome}
 */
function httpRefusal(status, body) {
  if (status === 413) {
    const message =
      "MCP Admin refused the request as too large (HTTP 413): the file's base64 body exceeds " +
      "MCP_ADMIN_BODY_LIMIT_BYTES (base64 adds a third). Nothing was stored.";
    return { ok: false, error: { code: "field", message, fields: [{ path: "file", message }] } };
  }
  if (MAYBE_RAN.has(status)) return UNCERTAIN;
  if (status >= 300 && status < 400) {
    return {
      ok: false,
      error: {
        code: "unavailable",
        message: `MCP Admin answered with a redirect (HTTP ${String(status)}), which is not followed. Nothing was stored.`,
      },
    };
  }
  /** @type {unknown} */
  let parsed;
  try {
    parsed = JSON.parse(body);
  } catch {
    parsed = undefined;
  }
  const error = isRecord(parsed) && isRecord(parsed["error"]) ? parsed["error"] : undefined;
  const code = text(error?.["code"]);
  const reason = text(error?.["message"])
    .trim()
    .replace(/[.\s]+$/, "");
  return {
    ok: false,
    error: {
      code: /^[a-z_]{1,40}$/.test(code) ? code : "unavailable",
      message: `MCP Admin answered HTTP ${String(status)}${reason ? `: ${reason}` : ""}. Nothing was stored.`,
    },
  };
}

/**
 * @param {unknown} message
 * @returns {Outcome}
 */
function toolOutcome(message) {
  if (!isRecord(message)) throw new Error("The answer is not a JSON-RPC message.");
  if (isRecord(message["error"])) {
    return {
      ok: false,
      error: {
        code: message["error"]["code"] === -32602 ? "field" : "unavailable",
        message: `MCP Admin refused the call: ${text(message["error"]["message"])}`,
      },
    };
  }
  const result = message["result"];
  if (!isRecord(result) || !Array.isArray(result["content"])) {
    throw new Error("The answer holds no tool result.");
  }
  const [block] = /** @type {unknown[]} */ (result["content"]);
  const payload = /** @type {unknown} */ (JSON.parse(isRecord(block) ? text(block["text"]) : ""));
  if (!isRecord(payload)) throw new Error("The tool result is not an object.");
  if (result["isError"] === true) {
    const error = isRecord(payload["error"]) ? payload["error"] : {};
    return {
      ok: false,
      error: /** @type {UploadError} */ ({
        ...error,
        code: text(error["code"]) || "unavailable",
        message: text(error["message"]),
      }),
    };
  }
  const id = text(payload["id"]);
  if (!id) throw new Error("The tool result names no media ID.");
  return { ok: true, id, record: payload["record"] };
}

/**
 * @param {URL} url
 * @param {string} key
 * @param {Record<string, unknown>} args
 * @returns {Promise<Outcome>}
 */
async function callUpload(url, key, args) {
  /** @type {Response} */
  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        authorization: `Bearer ${key}`,
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        "mcp-protocol-version": "2025-06-18",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name: "upload", arguments: args },
      }),
    });
  } catch (error) {
    const cause = error instanceof Error && isRecord(error.cause) ? error.cause : {};
    const notSent = NOT_SENT.has(text(cause["code"]));
    return notSent
      ? {
          ok: false,
          error: { code: "unavailable", message: "MCP Admin cannot be reached; nothing was sent." },
        }
      : UNCERTAIN;
  }
  // From here on the request was sent: anything that goes wrong while reading the answer (a
  // dropped connection, the timeout, an unreadable body) leaves the outcome unknown.
  try {
    const body = await response.text();
    if (response.status !== 200) return httpRefusal(response.status, body);
    return toolOutcome(readMessage(response.headers.get("content-type") ?? "", body));
  } catch {
    return UNCERTAIN;
  }
}

async function main() {
  const { file, altText } = parseArgs(process.argv.slice(2));
  const url = parseUrl(process.env["SEBELA_MCP_URL"]);
  const bytes = await readUpload(file);
  const key = await readKey(process.env["SEBELA_ADMIN_KEY_FILE"]);
  const outcome = await callUpload(url, key, {
    fileName: basename(file),
    contentBase64: bytes.toString("base64"),
    ...(altText === undefined ? {} : { altText }),
  });
  print(outcome);
  return outcome.ok ? 0 : 1;
}

try {
  process.exitCode = await main();
} catch (error) {
  if (error instanceof Refusal) {
    print({ ok: false, error: error.error });
    process.exitCode = error.status;
  } else {
    // Every failure after the request was sent is handled in `callUpload`; this is a failure
    // before it (reading a file), or an unforeseen one, so the outcome is not claimed either way.
    print({
      ok: false,
      error: {
        code: "uncertain",
        message: "The upload failed unexpectedly; read the recent changes before trying again.",
      },
    });
    process.exitCode = 1;
  }
}
