// Not implemented yet.
import type { registerWebMcpTools } from "./register-tools";

/** Not implemented yet: starts nothing. */
export function startWebMcpTools(
  doc: { readonly modelContext?: unknown },
  load: () => Promise<{ registerWebMcpTools: typeof registerWebMcpTools }>,
): () => unknown {
  return () => (doc.modelContext === load ? load : undefined);
}
