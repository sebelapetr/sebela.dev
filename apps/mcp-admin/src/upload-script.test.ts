// The owner's local upload script (`scripts/upload.mjs`) against a fake MCP endpoint on a real
// socket: it reads the key only from a file nobody else may read, never prints the key (not even
// when the server echoes it back), sends exactly one `upload` tool call and reports a body the
// server refuses as too large as a `field` error on the file. Every key and file is fictional.
import { spawn } from "node:child_process";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { networkInterfaces } from "node:os";
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { KEY_A, secretOf } from "./test-support/index.js";

const script = fileURLToPath(new URL("../scripts/upload.mjs", import.meta.url));
const scratchRoot = fileURLToPath(new URL("../../../.tmp/", import.meta.url));

/** A fictional 2x2 PNG. */
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAADklEQVR4nGNoAAMGCAUAKg4GARWeQtcAAAAASUVORK5CYII=",
  "base64",
);

interface Received {
  method: string | undefined;
  url: string | undefined;
  headers: IncomingMessage["headers"];
  body: string;
}

type Reply = (response: ServerResponse, received: Received) => void;

let scratch = "";
let keyFile = "";
let photo = "";
let server: Server | undefined;
let baseUrl = "";
let received: Received[] = [];
let reply: Reply = () => undefined;

/** The loopback address of this machine, read from its interfaces rather than written down. */
function loopback(): string {
  for (const interfaces of Object.values(networkInterfaces())) {
    for (const info of interfaces ?? []) {
      if (info.internal && info.family === "IPv4") return info.address;
    }
  }
  throw new Error("No loopback interface");
}

const json = (response: ServerResponse, status: number, body: unknown) => {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
};

/** A tool result as MCP Admin returns it: one text block holding the JSON outcome. */
const toolResult = (outcome: unknown, isError = false) => ({
  jsonrpc: "2.0",
  id: 1,
  result: {
    content: [{ type: "text", text: JSON.stringify(outcome) }],
    ...(isError ? { isError: true } : {}),
  },
});

const MEDIA_ID = "6f1d2c3b-4a59-4e1f-9a2b-3c4d5e6f7a8b";
const created = {
  entity: "media",
  id: MEDIA_ID,
  action: "created",
  record: { id: MEDIA_ID, mediaType: "image/png", altText: "A fictional portrait." },
};

beforeAll(async () => {
  await mkdir(scratchRoot, { recursive: true });
  scratch = await mkdtemp(join(scratchRoot, "mcp-admin-upload-script-"));
  keyFile = join(scratch, "admin.key");
  photo = join(scratch, "portrait.png");
  await writeFile(photo, PNG);
  server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      const entry = {
        method: request.method,
        url: request.url,
        headers: request.headers,
        body: Buffer.concat(chunks).toString("utf8"),
      };
      received.push(entry);
      reply(response, entry);
    });
  });
  const listening = server;
  await new Promise<void>((resolve) => {
    listening.listen(0, loopback(), resolve);
  });
  const { port } = listening.address() as AddressInfo;
  baseUrl = `http://${loopback()}:${String(port)}`;
});

afterEach(() => {
  received = [];
  reply = () => undefined;
});

afterAll(async () => {
  await new Promise<void>((resolve) => {
    if (!server) {
      resolve();
      return;
    }
    server.close(() => {
      resolve();
    });
  });
  await rm(scratch, { recursive: true, force: true });
});

async function writeKey(mode: number, content = `${KEY_A}\n`) {
  // A previous case may have left the file read-only; replace it rather than writing into it.
  await rm(keyFile, { force: true });
  await writeFile(keyFile, content);
  await chmod(keyFile, mode);
}

interface Run {
  status: number | null;
  stdout: string;
  stderr: string;
}

function run(args: string[], env: Record<string, string | undefined> = {}): Promise<Run> {
  const environment: NodeJS.ProcessEnv = {
    PATH: process.env["PATH"],
    SEBELA_MCP_URL: `${baseUrl}/mcp`,
    SEBELA_ADMIN_KEY_FILE: keyFile,
  };
  for (const [name, value] of Object.entries(env)) {
    if (value === undefined) Reflect.deleteProperty(environment, name);
    else environment[name] = value;
  }
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script, ...args], { env: environment });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk: Buffer) => (stdout += chunk.toString("utf8")));
    child.stderr.on("data", (chunk: Buffer) => (stderr += chunk.toString("utf8")));
    child.on("error", reject);
    child.on("close", (status) => {
      resolve({ status, stdout, stderr });
    });
  });
}

/** The one JSON line the script prints, after checking that it printed exactly one. */
function outcome(result: Run): Record<string, unknown> {
  const lines = result.stdout.split("\n").filter((line) => line.length > 0);
  expect(lines).toHaveLength(1);
  return JSON.parse(lines[0] ?? "") as Record<string, unknown>;
}

/** Neither the key nor its secret part appears anywhere the script writes. */
function expectNoKey(result: Run) {
  for (const stream of [result.stdout, result.stderr]) {
    expect(stream).not.toContain(KEY_A);
    expect(stream).not.toContain(secretOf(KEY_A));
  }
}

describe("the owner's upload script", () => {
  it("sends one upload call with the file's bytes and the key, and prints the media ID", async () => {
    await writeKey(0o600);
    reply = (response) => {
      json(response, 200, toolResult(created));
    };

    const result = await run([photo, "--alt", "A fictional portrait."]);

    expect(result.status).toBe(0);
    expect(outcome(result)).toEqual({ ok: true, id: MEDIA_ID, record: created.record });
    expectNoKey(result);
    expect(received).toHaveLength(1);
    const [request] = received;
    expect(request?.method).toBe("POST");
    expect(request?.url).toBe("/mcp");
    expect(request?.headers.authorization).toBe(`Bearer ${KEY_A}`);
    expect(request?.headers.accept).toContain("application/json");
    expect(request?.headers.accept).toContain("text/event-stream");
    expect(JSON.parse(request?.body ?? "")).toMatchObject({
      jsonrpc: "2.0",
      method: "tools/call",
      params: {
        name: "upload",
        arguments: {
          fileName: "portrait.png",
          contentBase64: PNG.toString("base64"),
          altText: "A fictional portrait.",
        },
      },
    });
  });

  it("reads a tool result streamed as server-sent events", async () => {
    await writeKey(0o400);
    reply = (response) => {
      response.writeHead(200, { "content-type": "text/event-stream" });
      response.end(`event: message\ndata: ${JSON.stringify(toolResult(created))}\n\n`);
    };

    const result = await run([photo]);

    expect(result.status).toBe(0);
    expect(outcome(result)).toMatchObject({ ok: true, id: MEDIA_ID });
    expect(JSON.parse(received[0]?.body ?? "")).not.toHaveProperty("params.arguments.altText");
  });

  it.each([0o644, 0o640, 0o604, 0o660])(
    "refuses a key file with mode %o before sending anything",
    async (mode) => {
      await writeKey(mode);

      const result = await run([photo]);

      expect(result.status).toBe(1);
      const printed = outcome(result);
      expect(printed).toMatchObject({ ok: false, error: { code: "key_file" } });
      expect(JSON.stringify(printed)).toMatch(/chmod 600/);
      expectNoKey(result);
      expect(received).toHaveLength(0);
    },
  );

  it("refuses a key file that is missing, empty or not a file, without sending anything", async () => {
    await writeKey(0o600, "  \n");
    const empty = await run([photo]);
    const missing = await run([photo], { SEBELA_ADMIN_KEY_FILE: join(scratch, "nowhere.key") });
    const folder = await run([photo], { SEBELA_ADMIN_KEY_FILE: scratch });
    const unset = await run([photo], { SEBELA_ADMIN_KEY_FILE: undefined });

    for (const result of [empty, missing, folder, unset]) {
      expect(result.status).toBe(1);
      expect(outcome(result)).toMatchObject({ ok: false, error: { code: "key_file" } });
    }
    expect(received).toHaveLength(0);
  });

  it("never prints the key, even when the server echoes it back", async () => {
    await writeKey(0o600);
    const echoes: Reply[] = [
      (response, request) => {
        json(response, 401, {
          error: {
            code: "unauthorized",
            message: `Unknown ${request.headers.authorization ?? ""}`,
          },
        });
      },
      (response) => {
        json(response, 200, {
          ...toolResult({ error: { code: "field", message: `bad ${secretOf(KEY_A)}` } }, true),
        });
      },
      (response) => {
        response.writeHead(502, { "content-type": "text/plain" });
        response.end(`upstream said ${KEY_A}`);
      },
      (response) => {
        json(response, 200, { jsonrpc: "2.0", id: 1, error: { code: -32602, message: KEY_A } });
      },
    ];

    for (const echo of echoes) {
      reply = echo;
      const result = await run([photo]);
      expect(result.status).toBe(1);
      expect(outcome(result)).toMatchObject({ ok: false });
      expectNoKey(result);
    }
    expect(received).toHaveLength(echoes.length);
  });

  it("reports a body the server refuses as too large as a field error on the file", async () => {
    await writeKey(0o600);
    reply = (response) => {
      json(response, 413, {
        error: { code: "payload_too_large", message: "The request body is too large." },
      });
    };

    const result = await run([photo]);

    expect(result.status).toBe(1);
    const printed = outcome(result);
    expect(printed).toMatchObject({
      ok: false,
      error: { code: "field", fields: [{ path: "file" }] },
    });
    expect(JSON.stringify(printed)).toMatch(/413/);
    expect(JSON.stringify(printed)).toMatch(/MCP_ADMIN_BODY_LIMIT_BYTES/);
    expect(JSON.stringify(printed)).toMatch(/nothing (was )?stored/i);
  });

  it("passes a refusal from the tool through unchanged", async () => {
    await writeKey(0o600);
    const refusal = {
      error: {
        code: "field",
        message: "The file was refused.",
        fields: [{ path: "file", message: "Not a PNG, JPEG, WebP or PDF." }],
      },
    };
    reply = (response) => {
      json(response, 200, toolResult(refusal, true));
    };

    const result = await run([photo]);

    expect(result.status).toBe(1);
    expect(outcome(result)).toEqual({ ok: false, ...refusal });
  });

  it("reports an unreachable server as unavailable", async () => {
    await writeKey(0o600);
    const closed = createServer();
    await new Promise<void>((resolve) => {
      closed.listen(0, loopback(), resolve);
    });
    const { port } = closed.address() as AddressInfo;
    await new Promise<void>((resolve) => {
      closed.close(() => {
        resolve();
      });
    });

    const result = await run([photo], {
      SEBELA_MCP_URL: `http://${loopback()}:${String(port)}/mcp`,
    });

    expect(result.status).toBe(1);
    expect(outcome(result)).toMatchObject({ ok: false, error: { code: "unavailable" } });
    expectNoKey(result);
  });

  it("reports an answer lost after the request was sent as uncertain, never as nothing stored", async () => {
    await writeKey(0o600);
    reply = (response) => {
      response.writeHead(200, { "content-type": "application/json", "content-length": "500" });
      response.write('{"jsonrpc":"2.0","id":1,');
      setTimeout(() => response.socket?.destroy(), 20);
    };

    const result = await run([photo]);

    expect(result.status).toBe(1);
    const printed = outcome(result);
    expect(printed).toMatchObject({ ok: false, error: { code: "uncertain" } });
    expect(JSON.stringify(printed)).not.toMatch(/nothing (was )?stored/i);
    expect(received).toHaveLength(1);
    expectNoKey(result);
  });

  it("reports a successful answer that names no media ID as uncertain", async () => {
    await writeKey(0o600);
    reply = (response) => {
      json(response, 200, toolResult({ entity: "media", action: "created" }));
    };

    const result = await run([photo]);

    expect(result.status).toBe(1);
    expect(outcome(result)).toMatchObject({ ok: false, error: { code: "uncertain" } });
  });

  it("never follows a redirect, so the key reaches no second address", async () => {
    await writeKey(0o600);
    reply = (response, request) => {
      if (request.url === "/mcp") {
        response.writeHead(307, { location: "/elsewhere" });
        response.end();
      } else {
        json(response, 200, toolResult(created));
      }
    };

    const result = await run([photo]);

    expect(result.status).toBe(1);
    expect(outcome(result)).toMatchObject({ ok: false, error: { code: "unavailable" } });
    expect(received.map((request) => request.url)).toEqual(["/mcp"]);
    expectNoKey(result);
  });

  it.each([500, 502, 504])(
    "reports HTTP %i, which may come after the tool ran, as uncertain",
    async (status) => {
      await writeKey(0o600);
      reply = (response) => {
        json(response, status, { error: { code: "internal", message: "Something failed." } });
      };

      const result = await run([photo]);

      expect(result.status).toBe(1);
      const printed = outcome(result);
      expect(printed).toMatchObject({ ok: false, error: { code: "uncertain" } });
      expect(JSON.stringify(printed)).not.toMatch(/nothing (was )?stored/i);
    },
  );

  it.each([
    [401, "unauthorized"],
    [429, "rate_limited"],
    [503, "busy"],
  ])("reports HTTP %i as a refusal that stored nothing", async (status, code) => {
    await writeKey(0o600);
    reply = (response) => {
      json(response, status, { error: { code, message: "Refused." } });
    };

    const result = await run([photo]);

    expect(result.status).toBe(1);
    const printed = outcome(result) as { error: { code: string; message: string } };
    expect(printed.error.code).toBe(code);
    expect(printed.error.message).toMatch(/Nothing was stored\.$/);
    expect(printed.error.message).not.toContain("..");
  });

  it("refuses a missing or unreadable file before reading the key or sending anything", async () => {
    await writeKey(0o644);
    const empty = join(scratch, "empty.png");
    await writeFile(empty, "");

    for (const file of [join(scratch, "missing.png"), empty, scratch]) {
      const result = await run([file]);
      expect(result.status).toBe(1);
      expect(outcome(result)).toMatchObject({
        ok: false,
        error: { code: "field", fields: [{ path: "file" }] },
      });
    }
    expect(received).toHaveLength(0);
  });

  it("refuses wrong arguments and an unusable address with a usage error", async () => {
    await writeKey(0o600);
    const runs = [
      await run([]),
      await run([photo, photo]),
      await run([photo, "--alt"]),
      await run([photo, "--colour", "red"]),
      await run([photo], { SEBELA_MCP_URL: undefined }),
      await run([photo], { SEBELA_MCP_URL: "not an address" }),
      await run([photo], { SEBELA_MCP_URL: "ftp://mcp-admin.test/mcp" }),
      await run([photo], { SEBELA_MCP_URL: "https://owner:secret@mcp-admin.test/mcp" }),
    ];

    for (const result of runs) {
      expect(result.status).toBe(2);
      expect(outcome(result)).toMatchObject({ ok: false, error: { code: "usage" } });
    }
    expect(received).toHaveLength(0);
  });
});
