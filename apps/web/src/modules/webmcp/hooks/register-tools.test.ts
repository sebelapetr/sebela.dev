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
});

describe("registerWebMcpTools", () => {
  it("registers every tool once, read-only, with the signal that unregisters it", () => {
    const context = recordingContext();
    const { signal } = new AbortController();
    registerWebMcpTools(context, { signal, fetch: vi.fn() });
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

  it("keeps registering the other tools when the browser refuses one", () => {
    const context = recordingContext();
    context.registerTool.mockImplementationOnce(() => {
      throw new Error("duplicate");
    });
    registerWebMcpTools(context, { signal: new AbortController().signal, fetch: vi.fn() });
    expect(context.registerTool).toHaveBeenCalledTimes(webMcpTools.length);
    expect(context.registered).toHaveLength(webMcpTools.length - 1);
  });

  it("answers a tool call with the website route's JSON, read with the tools' signal", async () => {
    const context = recordingContext();
    const { signal } = new AbortController();
    const fetch = vi.fn(() => Promise.resolve(json({ name: "Robin Example" })));
    registerWebMcpTools(context, { signal, fetch });
    const getProfile = context.registered.find(({ tool }) => tool.name === "get_profile")?.tool;
    await expect(getProfile?.execute({})).resolves.toEqual({ name: "Robin Example" });
    expect(fetch).toHaveBeenCalledWith("/api/webmcp/get_profile", {
      signal,
      headers: { Accept: "application/json" },
    });
  });

  it("sends a tool's arguments as the query", async () => {
    const context = recordingContext();
    const { signal } = new AbortController();
    const fetch = vi.fn(() => Promise.resolve(json({ kind: "project" })));
    registerWebMcpTools(context, { signal, fetch });
    const getCaseStudy = context.registered.find(
      ({ tool }) => tool.name === "get_case_study",
    )?.tool;
    await getCaseStudy?.execute({ kind: "project", slug: "route-planner" });
    expect(fetch).toHaveBeenCalledWith(
      "/api/webmcp/get_case_study?kind=project&slug=route-planner",
      {
        signal,
        headers: { Accept: "application/json" },
      },
    );
  });

  it("fails a tool call with the route's error", async () => {
    const context = recordingContext();
    const fetch = vi.fn(() =>
      Promise.resolve(json({ error: "No such case study; list_case_studies names them." }, 404)),
    );
    registerWebMcpTools(context, { signal: new AbortController().signal, fetch });
    const getCaseStudy = context.registered.find(
      ({ tool }) => tool.name === "get_case_study",
    )?.tool;
    await expect(getCaseStudy?.execute({ kind: "project", slug: "nothing" })).rejects.toThrow(
      "No such case study; list_case_studies names them.",
    );
  });

  it("fails a tool call with a plain error when the answer is not the route's JSON", async () => {
    const context = recordingContext();
    const fetch = vi.fn(() => Promise.resolve(new Response("<html>", { status: 502 })));
    registerWebMcpTools(context, { signal: new AbortController().signal, fetch });
    const getRoadmap = context.registered.find(({ tool }) => tool.name === "get_roadmap")?.tool;
    await expect(getRoadmap?.execute({})).rejects.toThrow("get_roadmap failed (502).");
  });
});
