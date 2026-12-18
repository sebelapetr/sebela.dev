import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { toolInputSchemas } from "../data/tool-inputs";
import { registerWebMcpTools, webMcpTools, type ModelContextTool } from "./register-tools";

/** A model context that records what is registered and with which options. */
function recordingContext() {
  const registered: { tool: ModelContextTool; signal: AbortSignal | undefined }[] = [];
  return {
    registered,
    registerTool: vi.fn((tool: ModelContextTool, options?: { signal?: AbortSignal }) => {
      registered.push({ tool, signal: options?.signal });
    }),
  };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("webMcpTools", () => {
  it("declares exactly the tools the website's route answers", () => {
    expect(webMcpTools.map(({ name }) => name).toSorted()).toEqual(
      Object.keys(toolInputSchemas).toSorted(),
    );
  });

  it("declares each input as the JSON Schema of the input the route validates", () => {
    for (const tool of webMcpTools) {
      const { $schema, ...expected } = z.toJSONSchema(toolInputSchemas[tool.name]);
      expect($schema, tool.name).toBe("https://json-schema.org/draft/2020-12/schema");
      expect(tool.inputSchema, tool.name).toEqual(expected);
    }
  });

  it("names each tool within WebMCP's name rule and describes it", () => {
    for (const tool of webMcpTools) {
      expect(tool.name).toMatch(/^[A-Za-z0-9_.-]{1,128}$/);
      expect(tool.description.length, tool.name).toBeGreaterThan(20);
    }
  });

  it("describes what each tool is for and when to use it, leaving fields to the schemas", () => {
    for (const tool of webMcpTools) {
      expect(tool.description, tool.name).toMatch(/\bUse it\b/);
      expect(tool.description, tool.name).not.toContain(":");
      const parameters = Object.keys(toolInputSchemas[tool.name].shape);
      for (const parameter of parameters) {
        expect(tool.description, tool.name).not.toMatch(new RegExp(`\\b${parameter}\\b`));
      }
    }
  });
});

describe("registerWebMcpTools", () => {
  it("registers every tool once, read-only, with the signal that unregisters it", async () => {
    const context = recordingContext();
    const { signal } = new AbortController();
    await registerWebMcpTools(context, { signal, fetch: vi.fn() });
    expect(context.registered.map(({ tool }) => tool.name)).toEqual(
      webMcpTools.map(({ name }) => name),
    );
    for (const { tool, signal: given } of context.registered) {
      expect(tool.annotations, tool.name).toEqual({ readOnlyHint: true });
      expect(given, tool.name).toBe(signal);
      expect(tool.inputSchema).toEqual(
        webMcpTools.find(({ name }) => name === tool.name)?.inputSchema,
      );
    }
  });

  it("keeps registering the other tools when the browser refuses one", async () => {
    const context = recordingContext();
    context.registerTool.mockImplementationOnce(() => {
      throw new Error("duplicate");
    });
    await registerWebMcpTools(context, { signal: new AbortController().signal, fetch: vi.fn() });
    expect(context.registerTool).toHaveBeenCalledTimes(webMcpTools.length);
    expect(context.registered).toHaveLength(webMcpTools.length - 1);
  });

  it("answers a tool call with the website route's JSON, read with the tools' signal", async () => {
    const context = recordingContext();
    const { signal } = new AbortController();
    const fetch = vi.fn(() => Promise.resolve(json({ name: "Robin Example" })));
    await registerWebMcpTools(context, { signal, fetch });
    const getProfile = context.registered.find(({ tool }) => tool.name === "get_profile")?.tool;
    await expect(getProfile?.execute({})).resolves.toEqual({ name: "Robin Example" });
    expect(fetch).toHaveBeenCalledWith("/api/webmcp/get_profile", {
      signal: expect.any(AbortSignal) as unknown,
      headers: { Accept: "application/json" },
    });
  });

  it("sends a tool's arguments as the query", async () => {
    const context = recordingContext();
    const { signal } = new AbortController();
    const fetch = vi.fn(() => Promise.resolve(json({ kind: "project" })));
    await registerWebMcpTools(context, { signal, fetch });
    const getCaseStudy = context.registered.find(
      ({ tool }) => tool.name === "get_case_study",
    )?.tool;
    await getCaseStudy?.execute({ kind: "project", slug: "route-planner" });
    expect(fetch).toHaveBeenCalledWith(
      "/api/webmcp/get_case_study?kind=project&slug=route-planner",
      {
        signal: expect.any(AbortSignal) as unknown,
        headers: { Accept: "application/json" },
      },
    );
  });

  it("answers a tool call the route refuses with the route's error as a result", async () => {
    const context = recordingContext();
    const fetch = vi.fn(() =>
      Promise.resolve(json({ error: "No such case study; list_case_studies names them." }, 404)),
    );
    await registerWebMcpTools(context, { signal: new AbortController().signal, fetch });
    const getCaseStudy = context.registered.find(
      ({ tool }) => tool.name === "get_case_study",
    )?.tool;
    await expect(getCaseStudy?.execute({ kind: "project", slug: "nothing" })).resolves.toEqual({
      error: "No such case study; list_case_studies names them.",
    });
  });

  it("answers a plain error result when the answer is not the route's JSON", async () => {
    const context = recordingContext();
    const fetch = vi.fn(() => Promise.resolve(new Response("<html>", { status: 502 })));
    await registerWebMcpTools(context, { signal: new AbortController().signal, fetch });
    const getRoadmap = context.registered.find(({ tool }) => tool.name === "get_roadmap")?.tool;
    await expect(getRoadmap?.execute({})).resolves.toEqual({ error: "get_roadmap failed (502)." });
  });

  it("answers a plain error result when the website cannot be reached", async () => {
    const context = recordingContext();
    const fetch = vi.fn(() => Promise.reject(new TypeError("Failed to fetch")));
    await registerWebMcpTools(context, { signal: new AbortController().signal, fetch });
    const getRoadmap = context.registered.find(({ tool }) => tool.name === "get_roadmap")?.tool;
    await expect(getRoadmap?.execute({})).resolves.toEqual({
      error: "get_roadmap could not reach the website; try again later.",
    });
  });

  it("reads with a signal that the call's own signal aborts, and throws when it does", async () => {
    const context = recordingContext();
    let seen: AbortSignal | undefined;
    const fetch = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          seen = init.signal ?? undefined;
          seen?.addEventListener("abort", () => {
            reject(seen?.reason instanceof Error ? seen.reason : new Error("aborted"));
          });
        }),
    );
    await registerWebMcpTools(context, { signal: new AbortController().signal, fetch });
    const getProfile = context.registered.find(({ tool }) => tool.name === "get_profile")?.tool;
    const call = new AbortController();
    const result = getProfile?.execute({}, { signal: call.signal });
    expect(seen?.aborted).toBe(false);
    call.abort(new DOMException("The agent cancelled.", "AbortError"));
    await expect(result).rejects.toThrow("The agent cancelled.");
    expect(seen?.aborted).toBe(true);
  });

  it("reads with a signal that unregistering the tools aborts, and throws when it does", async () => {
    const context = recordingContext();
    let seen: AbortSignal | undefined;
    const fetch = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          seen = init.signal ?? undefined;
          seen?.addEventListener("abort", () => {
            reject(seen?.reason instanceof Error ? seen.reason : new Error("aborted"));
          });
        }),
    );
    const tools = new AbortController();
    await registerWebMcpTools(context, { signal: tools.signal, fetch });
    const getProfile = context.registered.find(({ tool }) => tool.name === "get_profile")?.tool;
    const result = getProfile?.execute({}, { signal: new AbortController().signal });
    tools.abort(new DOMException("Unregistered.", "AbortError"));
    await expect(result).rejects.toThrow("Unregistered.");
    expect(seen?.aborted).toBe(true);
  });

  it("settles without an unhandled rejection when the browser's registerTool rejects", async () => {
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);
    try {
      // A plain function rather than a mock: a mock would itself observe the rejected promise.
      const names: string[] = [];
      let calls = 0;
      const context = {
        registerTool(tool: ModelContextTool): unknown {
          calls += 1;
          if (calls === 1) return Promise.reject(new Error("duplicate"));
          if (calls === 2) throw new Error("refused");
          names.push(tool.name);
          return Promise.resolve();
        },
      };
      await expect(
        registerWebMcpTools(context, { signal: new AbortController().signal, fetch: vi.fn() }),
      ).resolves.toBeUndefined();
      await new Promise((done) => setImmediate(done));
      expect(calls).toBe(webMcpTools.length);
      expect(names).toHaveLength(webMcpTools.length - 2);
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off("unhandledRejection", unhandled);
    }
  });
});
