// The site's Agentic Resource Discovery manifest (ARD 1.0): what an agent can read on the site.
// Stub: the implementation follows in the next commit.

/** One entry of the manifest, as `ArdEntry` of the pinned schema describes it. */
export interface ArdEntry {
  readonly identifier: string;
  readonly displayName: string;
  readonly description: string;
  readonly type: string;
  readonly url: string;
  readonly representativeQueries: readonly string[];
  readonly updatedAt: string;
}

/** The manifest, as `ArdManifest` of the pinned schema describes it. */
export interface ArdManifest {
  readonly specVersion: string;
  readonly entries: readonly ArdEntry[];
}

/** The manifest of the site on `origin`. */
export function ardManifest(origin: string): ArdManifest {
  throw new Error("not implemented", { cause: origin });
}
