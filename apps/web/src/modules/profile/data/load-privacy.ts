import type { ApiClient } from "@sebela/api-client";

import type { Contact } from "./contact";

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

export function loadPrivacy(
  client: ApiClient,
  options: LoadPrivacyOptions = {},
): Promise<PrivacyResult> {
  return Promise.reject(new Error("not implemented", { cause: { client, options } }));
}
