import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  contentBlocksMaxLength,
  ExplorationCaseStudySchema,
  ExplorationSchema,
} from "@sebela/contracts";

import type { WriteEvent } from "./app.js";
import {
  anyText,
  bearer,
  connection,
  json,
  openTestBackend,
  testConfig,
  type TestBackend,
} from "./test-support.js";

/** The fictional narrative of a fictional exploration. */
const narrative = {
  role: "Sole builder of a weekend prototype.",
  blocks: [
    {
      type: "markdown",
      props: {
        text: "## Question\n\nCan a **fictional** agent plan its own evaluation loop?\n\n<b>kept as written</b>",
      },
    },
  ],
};

/** Markdown blocks whose JSON is `length` characters, written in three-byte "€" characters. */
function longestBlocks(length: number) {
  const first = { type: "markdown", props: { text: "€".repeat(30_000) } };
  const rest = JSON.stringify([first, { type: "markdown", props: { text: "" } }]).length;
  return [first, { type: "markdown", props: { text: "€".repeat(length - rest) } }];
}

/**
 * The documented request-body limit (`.env.example`), so the longest allowed narrative is proven
 * to fit what a deployment accepts; the shared test limit is smaller.
 */
const documented = parseEnv(
  readFileSync(new URL("../../../.env.example", import.meta.url), "utf8"),
);
const config = testConfig({ bodyLimitBytes: Number(documented["API_BODY_LIMIT_BYTES"]) });

const ADDRESS = "/v1/explorations/agent-lab/case-study";
const MISSING = "/v1/explorations/missing/case-study";

describe("the exploration case-study API", () => {
  let backend: TestBackend;
  let auth: Record<string, string>;

  beforeAll(async () => {
    backend = await openTestBackend();
    auth = bearer((await backend.services.apiKeys.createKey("exploration case studies")).key);
  });

  afterAll(async () => {
    await backend.close();
  });

  beforeEach(async () => {
    const { profile } = backend.services;
    for (const { slug, caseStudy } of await profile.listExplorations()) {
      if (caseStudy) await profile.deleteExplorationCaseStudy(slug);
      await profile.deleteExploration(slug);
    }
    for (const [position, slug] of ["agent-lab", "vector-notes"].entries()) {
      await profile.createExploration({
        slug,
        name: slug,
        summary: "A fictional exploration.",
        status: "tested",
        concepts: [],
        startedOn: "2025-01-01",
        endedOn: null,
        position,
        technologies: [],
        topics: [],
        selectedForHomepage: false,
        homepagePosition: null,
        coverId: null,
        coverDarkId: null,
        homepageCard: null,
      });
    }
  });

  const request = async (path: string, method = "GET", init: RequestInit = {}) =>
    backend.api({ config }).app.request(path, { method, ...init }, connection());
  const create = (body: object, path = ADDRESS) => request(path, "POST", json(body, auth));

  it("creates the case study at its exploration's address and reads it publicly", async () => {
    const created = await create(narrative);

    expect(created.status).toBe(201);
    expect(created.headers.get("location")).toBe(ADDRESS);
    const body = ExplorationCaseStudySchema.parse(await created.json());
    // The markdown is stored and returned as written; nothing is rendered.
    expect(body).toMatchObject({ exploration: "agent-lab", ...narrative });
    expect(Object.keys(body).sort()).toEqual(
      ["id", "exploration", "role", "blocks", "createdAt", "updatedAt"].sort(),
    );

    const read = await request(ADDRESS);
    expect(read.status).toBe(200);
    expect(await read.json()).toEqual(body);
  });

  it("accepts the longest narrative written in multi-byte characters", async () => {
    const response = await create({
      role: "€".repeat(500),
      blocks: longestBlocks(contentBlocksMaxLength),
    });

    expect(response.status).toBe(201);
  });

  it("delivers the case study with its exploration and in the exploration list", async () => {
    const caseStudy = ExplorationCaseStudySchema.parse(await (await create(narrative)).json());

    const exploration = ExplorationSchema.parse(
      await (await request("/v1/explorations/agent-lab")).json(),
    );
    expect(exploration.caseStudy).toEqual(caseStudy);
    const other = ExplorationSchema.parse(
      await (await request("/v1/explorations/vector-notes")).json(),
    );
    expect(other.caseStudy).toBeNull();
    const listed = (await (await request("/v1/explorations")).json()) as { caseStudy: unknown }[];
    expect(listed.map((entry) => entry.caseStudy)).toEqual([caseStudy, null]);
  });

  it("refuses a second case study of the same exploration with a conflict", async () => {
    const first = ExplorationCaseStudySchema.parse(await (await create(narrative)).json());

    const second = await create({ ...narrative, role: "Another role" });

    expect(second.status).toBe(409);
    expect(await second.json()).toEqual({ error: { code: "conflict", message: anyText } });
    expect(await (await request(ADDRESS)).json()).toEqual(first);
  });

  it("keeps exactly one of competing creates", async () => {
    const responses = await Promise.all(
      Array.from({ length: 4 }, (_, index) =>
        create({ ...narrative, role: `Role ${String(index)}` }),
      ),
    );

    expect(responses.map((response) => response.status).sort()).toEqual([201, 409, 409, 409]);
  });

  it("answers an unknown exploration or a missing case study with not found", async () => {
    for (const response of [
      await request(ADDRESS),
      await request(MISSING),
      await create(narrative, MISSING),
      await request(ADDRESS, "PATCH", json({ role: "X" }, auth)),
      await request(MISSING, "PATCH", json({ role: "X" }, auth)),
      await request(ADDRESS, "DELETE", { headers: auth }),
      await request(MISSING, "DELETE", { headers: auth }),
    ]) {
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ error: { code: "not_found", message: anyText } });
    }
  });

  it.each([
    ["a missing role", { blocks: narrative.blocks }, "role"],
    ["no blocks", { ...narrative, blocks: [] }, "blocks"],
    [
      "an overlong Markdown block",
      { ...narrative, blocks: [{ type: "markdown", props: { text: "x".repeat(50_001) } }] },
      "blocks.0.props.text",
    ],
    [
      "blocks longer in total than allowed",
      { ...narrative, blocks: longestBlocks(contentBlocksMaxLength + 1) },
      "blocks",
    ],
    ["a body instead of blocks", { role: narrative.role, body: "## Question" }, "body"],
    ["an overlong role", { ...narrative, role: "x".repeat(501) }, "role"],
    ["an unknown field", { ...narrative, html: "<p>x</p>" }, "html"],
    ["an exploration in the body", { ...narrative, exploration: "vector-notes" }, "exploration"],
  ])("refuses %s with the field and stores nothing", async (_, body, field) => {
    const response = await create(body);

    expect(response.status).toBe(400);
    const { error } = (await response.json()) as {
      error: { code: string; fields?: { path: string; message: string }[] };
    };
    expect(error.code).toBe("validation_failed");
    expect(
      error.fields?.some(({ path, message }) => path === field || message.includes(`"${field}"`)),
    ).toBe(true);
    expect((await request(ADDRESS)).status).toBe(404);
  });

  it("refuses a malformed exploration slug in the path with the field", async () => {
    for (const response of [
      await request("/v1/explorations/Not%20A%20Slug/case-study"),
      await request("/v1/explorations/UPPER/case-study", "POST", json(narrative, auth)),
      await request("/v1/explorations/agent.lab/case-study", "PATCH", json({ role: "X" }, auth)),
      await request("/v1/explorations/UPPER/case-study", "DELETE", { headers: auth }),
    ]) {
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({
        error: {
          code: "validation_failed",
          message: anyText,
          fields: [expect.objectContaining({ path: "slug" })],
        },
      });
    }
  });

  it("checks the key before the path and the body, and writes nothing", async () => {
    expect((await request(ADDRESS, "POST", json(narrative))).status).toBe(401);
    expect((await request("/v1/explorations/UPPER/case-study", "POST", json({}))).status).toBe(401);
    await create(narrative);
    expect((await request(ADDRESS, "PATCH", json({ role: "X" }))).status).toBe(401);
    expect((await request(ADDRESS, "DELETE")).status).toBe(401);
    await expect(
      backend.services.profile.getExplorationCaseStudy("agent-lab"),
    ).resolves.toMatchObject(narrative);
  });

  it("updates only the given fields with PATCH and advances updatedAt", async () => {
    const created = ExplorationCaseStudySchema.parse(await (await create(narrative)).json());

    const shorter = [{ type: "markdown", props: { text: "Shorter." } }];
    const response = await request(ADDRESS, "PATCH", json({ blocks: shorter }, auth));

    expect(response.status).toBe(200);
    const updated = ExplorationCaseStudySchema.parse(await response.json());
    expect(updated).toEqual({
      ...created,
      blocks: shorter,
      updatedAt: expect.any(String) as unknown,
    });
    expect(Date.parse(updated.updatedAt)).toBeGreaterThan(Date.parse(created.updatedAt));
  });

  it("refuses an empty or unknown update with the field and changes nothing", async () => {
    const created = ExplorationCaseStudySchema.parse(await (await create(narrative)).json());

    for (const body of [{}, { role: "" }, { exploration: "vector-notes" }]) {
      const response = await request(ADDRESS, "PATCH", json(body, auth));
      expect(response.status).toBe(400);
      expect(((await response.json()) as { error: { code: string } }).error.code).toBe(
        "validation_failed",
      );
    }
    expect(await (await request(ADDRESS)).json()).toEqual(created);
  });

  it("refuses to delete an exploration with a case study, and keeps both", async () => {
    const caseStudy = ExplorationCaseStudySchema.parse(await (await create(narrative)).json());

    const response = await request("/v1/explorations/agent-lab", "DELETE", { headers: auth });

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: { code: "conflict", message: anyText } });
    expect(await (await request(ADDRESS)).json()).toEqual(caseStudy);
  });

  it("deletes the case study with the key, keeps the exploration, and reports each write", async () => {
    const events: WriteEvent[] = [];
    const { app } = backend.api({
      config,
      onWrite: (event) => {
        events.push(event);
        return Promise.resolve();
      },
    });
    await app.request(ADDRESS, { method: "POST", ...json(narrative, auth) }, connection());
    await app.request(
      ADDRESS,
      { method: "PATCH", ...json({ role: "Builder" }, auth) },
      connection(),
    );

    const deleted = await app.request(ADDRESS, { method: "DELETE", headers: auth }, connection());

    expect(deleted.status).toBe(204);
    expect(await deleted.text()).toBe("");
    const change = (action: string) => ({
      domain: "exploration-case-study",
      record: "agent-lab",
      action,
    });
    expect(events).toEqual([
      {
        operationId: "createExplorationCaseStudy",
        method: "POST",
        path: ADDRESS,
        change: change("created"),
      },
      {
        operationId: "updateExplorationCaseStudy",
        method: "PATCH",
        path: ADDRESS,
        change: change("updated"),
      },
      {
        operationId: "deleteExplorationCaseStudy",
        method: "DELETE",
        path: ADDRESS,
        change: change("deleted"),
      },
    ]);
    expect((await request(ADDRESS)).status).toBe(404);
    expect((await request("/v1/explorations/agent-lab", "DELETE", { headers: auth })).status).toBe(
      204,
    );
  });
});
