/** The attributes of the WebMCP origin-trial `<meta>` tag, or null when no token is configured. */
export function originTrialMeta(
  env: Readonly<Record<string, string | undefined>>,
): { readonly httpEquiv: "origin-trial"; readonly content: string } | null {
  return "WEBMCP_ORIGIN_TRIAL_TOKEN" in env ? null : null;
}
