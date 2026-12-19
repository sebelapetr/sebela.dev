"use client";

// Offers the website's read-only WebMCP tools to an AI agent in the visitor's browser, when the
// browser supports WebMCP. Without `document.modelContext` nothing is loaded or registered.
import { useEffect } from "react";

import type { ModelContext, registerWebMcpTools } from "./register-tools";

/** Loads the tools' registration on demand. */
type LoadRegistration = () => Promise<{ registerWebMcpTools: typeof registerWebMcpTools }>;

/** The model context, and its optional way to make agents wait for tools still registering. */
type WaitingModelContext = ModelContext & {
  readonly waitForToolsUntil?: (promise: Promise<unknown>) => unknown;
};

function hasModelContext(modelContext: unknown): modelContext is WaitingModelContext {
  return (
    typeof modelContext === "object" &&
    modelContext !== null &&
    "registerTool" in modelContext &&
    typeof modelContext.registerTool === "function"
  );
}

/**
 * Registers the tools with `doc.modelContext` (the document's, in the browser) once `load` has
 * loaded their registration, and returns the cleanup that unregisters them (or stops a
 * registration still loading). Where the browser offers `waitForToolsUntil`, agents are told to
 * wait until the registration has settled. Without a model context it loads nothing and the
 * cleanup does nothing. A failed load leaves the site as it is.
 */
export function startWebMcpTools(doc: object, load: LoadRegistration): () => void {
  const modelContext = "modelContext" in doc ? doc.modelContext : undefined;
  if (!hasModelContext(modelContext)) return () => undefined;
  const controller = new AbortController();
  const { signal } = controller;
  const registration = load()
    .then(({ registerWebMcpTools: register }) =>
      signal.aborted
        ? undefined
        : register(modelContext, { signal, fetch: (url, init) => fetch(url, init) }),
    )
    .then(
      () => undefined,
      () => undefined,
    );
  try {
    // Whether it throws or answers a promise that rejects, the browser would not wait; the tools
    // still register.
    Promise.resolve(modelContext.waitForToolsUntil?.(registration)).catch(() => undefined);
  } catch {
    // As above.
  }
  return () => {
    controller.abort();
  };
}

/** Offers the tools for as long as the component calling it is mounted (the whole site). */
export function useWebMcpTools(): void {
  useEffect(() => startWebMcpTools(document, () => import("./register-tools")), []);
}
