import { describe, expect, it, vi } from "vitest";

import { startWebMcpTools } from "./use-webmcp-tools";

describe("startWebMcpTools", () => {
  it("loads and registers nothing when the browser has no model context", () => {
    const load = vi.fn();
    for (const doc of [{}, { modelContext: undefined }, { modelContext: {} }]) {
      const stop = startWebMcpTools(doc, load);
      stop();
    }
    expect(load).not.toHaveBeenCalled();
  });

  it("loads the registration and registers the tools with a signal the cleanup aborts", async () => {
    const modelContext = { registerTool: vi.fn() };
    const registerWebMcpTools = vi.fn();
    const stop = startWebMcpTools({ modelContext }, () => Promise.resolve({ registerWebMcpTools }));
    await vi.waitFor(() => {
      expect(registerWebMcpTools).toHaveBeenCalledTimes(1);
    });
    const [context, options] = registerWebMcpTools.mock.calls[0] as [
      unknown,
      { signal: AbortSignal; fetch: unknown },
    ];
    expect(context).toBe(modelContext);
    expect(options.signal.aborted).toBe(false);
    expect(typeof options.fetch).toBe("function");
    stop();
    expect(options.signal.aborted).toBe(true);
  });

  it("registers nothing when cleaned up before the registration has loaded", async () => {
    const modelContext = { registerTool: vi.fn() };
    const registerWebMcpTools = vi.fn();
    let resolve: (module: { registerWebMcpTools: typeof registerWebMcpTools }) => void = () =>
      undefined;
    const loaded = new Promise<{ registerWebMcpTools: typeof registerWebMcpTools }>((done) => {
      resolve = done;
    });
    const stop = startWebMcpTools({ modelContext }, () => loaded);
    stop();
    resolve({ registerWebMcpTools });
    await loaded;
    await new Promise((done) => setImmediate(done));
    expect(registerWebMcpTools).not.toHaveBeenCalled();
  });

  it("stays quiet when the registration cannot be loaded", async () => {
    const modelContext = { registerTool: vi.fn() };
    const load = vi.fn(() => Promise.reject(new Error("chunk failed")));
    const stop = startWebMcpTools({ modelContext }, load);
    await new Promise((done) => setImmediate(done));
    expect(load).toHaveBeenCalledTimes(1);
    stop();
  });

  it("tells the browser to wait for the tools until their registration has settled", async () => {
    let finish: () => void = () => undefined;
    const registered = new Promise<void>((done) => {
      finish = done;
    });
    const waitForToolsUntil = vi.fn();
    const modelContext = { registerTool: vi.fn(), waitForToolsUntil };
    const registerWebMcpTools = vi.fn(() => registered);
    const stop = startWebMcpTools({ modelContext }, () => Promise.resolve({ registerWebMcpTools }));
    expect(waitForToolsUntil).toHaveBeenCalledTimes(1);
    const [waited] = waitForToolsUntil.mock.calls[0] as [Promise<unknown>];
    let settled = false;
    void waited.then(() => {
      settled = true;
    });
    await vi.waitFor(() => {
      expect(registerWebMcpTools).toHaveBeenCalledTimes(1);
    });
    await new Promise((done) => setImmediate(done));
    expect(settled).toBe(false);
    finish();
    await waited;
    expect(settled).toBe(true);
    stop();
  });

  it("still registers when the browser's waitForToolsUntil throws, and resolves what it waits on when loading fails", async () => {
    const modelContext = {
      registerTool: vi.fn(),
      waitForToolsUntil: vi.fn(() => {
        throw new Error("not now");
      }),
    };
    const registerWebMcpTools = vi.fn(() => Promise.resolve());
    const stop = startWebMcpTools({ modelContext }, () => Promise.resolve({ registerWebMcpTools }));
    await vi.waitFor(() => {
      expect(registerWebMcpTools).toHaveBeenCalledTimes(1);
    });
    stop();

    const waitForToolsUntil = vi.fn();
    startWebMcpTools({ modelContext: { registerTool: vi.fn(), waitForToolsUntil } }, () =>
      Promise.reject(new Error("chunk failed")),
    );
    const [waited] = waitForToolsUntil.mock.calls[0] as [Promise<unknown>];
    await expect(waited).resolves.toBeUndefined();
  });
});
