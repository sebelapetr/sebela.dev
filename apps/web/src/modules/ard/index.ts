// The ard module. Stub: the implementation follows in the next commit.
import { ardManifest } from "./data/manifest";

/** The manifest's media type. */
export const ARD_MEDIA_TYPE = "application/ai-catalog+json";

/** The manifest of the site on `origin`, serialised the same way on every call. */
export function ardDocument(origin: string): string {
  return JSON.stringify(ardManifest(origin));
}
