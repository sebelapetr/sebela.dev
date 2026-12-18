import { connection } from "next/server";

import { originTrialMeta } from "../data/origin-trial";

/**
 * The WebMCP origin-trial token, read from the server environment on every request: a
 * `<meta http-equiv="origin-trial">` tag, which React hoists into the document head, or nothing
 * when `WEB_WEBMCP_ORIGIN_TRIAL_TOKEN` is unset.
 */
export async function WebMcpOriginTrial() {
  await connection();
  const meta = originTrialMeta(process.env);
  if (meta === null) return null;
  return <meta httpEquiv={meta.httpEquiv} content={meta.content} />;
}
