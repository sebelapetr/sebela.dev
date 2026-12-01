import type { ApiClient } from "@sebela/api-client";

import { toContact, type Contact } from "./contact";

/** What the privacy page reads from the API: who the controller is and how to reach them. */
export interface PrivacyContent {
  readonly name: string;
  /** The published email as a mailto link, or none when the person has not published one. */
  readonly email: Contact["email"];
}

/** What the privacy page can show: its content, no profile yet, or content not readable now. */
export type PrivacyResult =
  | { readonly status: "ready"; readonly content: PrivacyContent }
  | { readonly status: "missing" }
  | { readonly status: "unavailable" };

export interface LoadPrivacyOptions {
  /** How long the request may take; 5 seconds by default. */
  readonly timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 5_000;

/**
 * Reads what the privacy page needs from the API's public routes: only the person, uncached and
 * limited in time. The policy itself is the site's own text, so no other read can make it
 * unavailable. A person that does not exist makes the page missing; any other failed read makes it
 * unavailable.
 */
export async function loadPrivacy(
  client: ApiClient,
  options: LoadPrivacyOptions = {},
): Promise<PrivacyResult> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  try {
    const read = await client.GET("/v1/person", {
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (read.data === undefined) {
      return read.response.status === 404 ? { status: "missing" } : { status: "unavailable" };
    }
    return {
      status: "ready",
      content: { name: read.data.name, email: toContact(read.data).email },
    };
  } catch {
    return { status: "unavailable" };
  }
}
