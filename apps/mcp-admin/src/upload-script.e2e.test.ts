// The owner's upload script end to end: `scripts/upload.mjs` -> MCP Admin with the production body
// limit (2 MiB) -> the real API on a temporary database seeded from the fictional S02 fixture. A
// generated 1.5 MB PNG is stored; a file whose base64 body passes the limit is refused with a
// `field` error and nothing is stored. The key comes from a mode-0600 file and is never printed.
import { spawn } from "node:child_process";
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateSync } from "node:zlib";
import { randomBytes } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { fixtureFolder, startApi } from "../evals/fixture.js";

import { startMcpAdminServer } from "./app.js";
import { readMcpAdminConfig } from "./config.js";
import { secretOf } from "./test-support/index.js";

type RunningApi = Awaited<ReturnType<typeof startApi>>;

const script = fileURLToPath(new URL("../scripts/upload.mjs", import.meta.url));
const scratchRoot = fileURLToPath(new URL("../../../.tmp/", import.meta.url));
/** The production limit `infra/production/.env.example` documents. */
const PRODUCTION_BODY_LIMIT = "2097152";

let api: RunningApi | undefined;
let mcp: { url: string; close: () => Promise<void> } | undefined;
let scratch = "";
let keyFile = "";

/** One PNG chunk with its length and checksum. */
function chunk(type: string, data: Buffer): Buffer {
  const typed = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(typed));
  return Buffer.concat([length, typed, checksum]);
}

/** A valid RGB PNG of random (incompressible) pixels, so its size follows its pixel count. */
function noisePng(side: number): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(side, 0);
  header.writeUInt32BE(side, 4);
  header.writeUInt8(8, 8); // bit depth
  header.writeUInt8(2, 9); // RGB
  const rows: Buffer[] = [];
  for (let row = 0; row < side; row += 1) rows.push(Buffer.from([0]), randomBytes(side * 3));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.concat(rows))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

beforeAll(async () => {
  api = await startApi({
    seedFolder: fixtureFolder("s02"),
    keyNames: ["owner"],
    env: { API_RATE_LIMIT_PRIVATE: "1000/60", API_RATE_LIMIT_KEY: "1000/60" },
  });
  const config = readMcpAdminConfig({
    ...process.env,
    MCP_ADMIN_PORT: "0",
    MCP_ADMIN_API_URL: api.url,
    MCP_ADMIN_BODY_LIMIT_BYTES: PRODUCTION_BODY_LIMIT,
    MCP_ADMIN_RATE_LIMIT_PREAUTH: "1000/60",
    MCP_ADMIN_RATE_LIMIT_KEY: "1000/60",
  });
  mcp = await startMcpAdminServer({ config, log: () => undefined });
  await mkdir(scratchRoot, { recursive: true });
  scratch = await mkdtemp(join(scratchRoot, "mcp-admin-upload-e2e-"));
  keyFile = join(scratch, "admin.key");
  const owner = api.keys["owner"];
  if (!owner) throw new Error("The fixture issued no owner key.");
  await writeFile(keyFile, `${owner.key}\n`);
  await chmod(keyFile, 0o600);
});

afterAll(async () => {
  try {
    await mcp?.close();
  } finally {
    await api?.stop();
    if (scratch) await rm(scratch, { recursive: true, force: true });
  }
});

interface Run {
  status: number | null;
  stdout: string;
  stderr: string;
}

function upload(args: string[]): Promise<Run> {
  if (!mcp) throw new Error("The fixture did not start.");
  const env: NodeJS.ProcessEnv = {
    PATH: process.env["PATH"],
    SEBELA_MCP_URL: `${mcp.url}/mcp`,
    SEBELA_ADMIN_KEY_FILE: keyFile,
  };
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script, ...args], { env });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (data: Buffer) => (stdout += data.toString("utf8")));
    child.stderr.on("data", (data: Buffer) => (stderr += data.toString("utf8")));
    child.on("error", reject);
    child.on("close", (status) => {
      resolve({ status, stdout, stderr });
    });
  });
}

function printed(result: Run): Record<string, unknown> {
  const lines = result.stdout.split("\n").filter((line) => line.length > 0);
  expect(lines).toHaveLength(1);
  return JSON.parse(lines[0] ?? "") as Record<string, unknown>;
}

function expectNoKey(result: Run) {
  const key = api?.keys["owner"]?.key ?? "";
  for (const stream of [result.stdout, result.stderr]) {
    expect(stream).not.toContain(key);
    expect(stream).not.toContain(secretOf(key));
  }
}

const listedMedia = async (): Promise<unknown> =>
  (await fetch(`${api?.url ?? ""}/v1/media`)).json();

describe("the upload script against MCP Admin and the real API", () => {
  it("stores a 1.5 MB PNG from disk and prints its media ID", async () => {
    const png = noisePng(707);
    expect(png.length).toBeGreaterThanOrEqual(1_500_000);
    const file = join(scratch, "large-portrait.png");
    await writeFile(file, png);

    const result = await upload([file, "--alt", "A fictional large portrait."]);

    expect(result.status).toBe(0);
    const outcome = printed(result);
    expect(outcome).toMatchObject({
      ok: true,
      record: {
        mediaType: "image/png",
        byteSize: png.length,
        width: 707,
        height: 707,
        altText: "A fictional large portrait.",
      },
    });
    const { id, record } = outcome as { id: string; record: { key: string } };
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expectNoKey(result);

    const stored = await fetch(`${api?.url ?? ""}/v1/media/files/${record.key}`);
    expect(stored.status).toBe(200);
    expect(Buffer.from(await stored.arrayBuffer()).equals(png)).toBe(true);
  });

  it("refuses a file over the body limit with a field error and stores nothing", async () => {
    const png = noisePng(900);
    const file = join(scratch, "too-large.png");
    await writeFile(file, png);
    const before = JSON.stringify(await listedMedia());

    const result = await upload([file]);

    expect(result.status).toBe(1);
    const outcome = printed(result);
    expect(outcome).toMatchObject({
      ok: false,
      error: { code: "field", fields: [{ path: "file" }] },
    });
    expect(JSON.stringify(outcome)).toMatch(/413/);
    expectNoKey(result);
    expect(JSON.stringify(await listedMedia())).toBe(before);
  });
});
