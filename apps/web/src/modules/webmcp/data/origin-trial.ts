// The WebMCP origin-trial token, from `WEB_WEBMCP_ORIGIN_TRIAL_TOKEN`. Chrome enables `document.modelContext`
// on a page only with a valid token for its origin while WebMCP is an origin trial; the token is
// public (it appears in every page) and tied to the production origin, so it is optional and unset
// everywhere else. Unset or blank renders nothing.

/** The attributes of the WebMCP origin-trial `<meta>` tag, or null when no token is configured. */
export function originTrialMeta(
  env: Readonly<Record<string, string | undefined>>,
): { readonly httpEquiv: "origin-trial"; readonly content: string } | null {
  const token = env["WEB_WEBMCP_ORIGIN_TRIAL_TOKEN"]?.trim() ?? "";
  return token === "" ? null : { httpEquiv: "origin-trial", content: token };
}
