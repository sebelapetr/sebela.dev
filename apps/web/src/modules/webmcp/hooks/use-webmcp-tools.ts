"use client";

// Offers the website's read-only WebMCP tools to an AI agent in the visitor's browser, when the
// browser supports WebMCP. Without `document.modelContext` nothing is loaded or registered.
import { useEffect } from "react";

import type { ModelContext, registerWebMcpTools } from "./register-tools";

/** Loads the tools' registration on demand. */
type LoadRegistration = () => Promise<{ registerWebMcpTools: typeof registerWebMcpTools }>;

function hasModelContext(modelContext: unknown): modelContext is ModelContext {
  return (
    typeof modelContext === "object" &&
    modelContext !== null &&
    "registerTool" in modelContext &&
    typeof modelContext.registerTool === "function"
  );
}

/**
 * Registers the tools with `doc.modelContext` (the document's, in the browser) once `load` has loaded their registration, and
 * returns the cleanup that unregisters them (or stops a registration still loading). Without a
 * model context it loads nothing and the cleanup does nothing. A failed load leaves the site as it
 * is.
 */
export function startWebMcpTools(doc: object, load: LoadRegistration): () => void {
  const modelContext = "modelContext" in doc ? doc.modelContext : undefined;
  if (!hasModelContext(modelContext)) return () => undefined;
  const controller = new AbortController();
  const { signal } = controller;
  load().then(
    ({ registerWebMcpTools: register }) => {
      if (!signal.aborted) {
        void register(modelContext, { signal, fetch: (url, init) => fetch(url, init) });
      }
    },
    () => undefined,
  );
  return () => {
    controller.abort();
  };
}

/** Offers the tools for as long as the component calling it is mounted (the whole site). */
export function useWebMcpTools(): void {
  useEffect(() => startWebMcpTools(document, () => import("./register-tools")), []);
}
