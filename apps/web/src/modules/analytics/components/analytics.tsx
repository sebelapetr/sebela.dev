import { connection } from "next/server";

import { analyticsSettings } from "../data/server-settings";
import { PageViews } from "./page-views";

/**
 * The optional analytics integration, read from the server environment on every request: nothing
 * at all without usable settings, otherwise the tracker and its page views.
 */
export async function Analytics() {
  await connection();
  const config = analyticsSettings(process.env);
  if (config === null) return null;
  return <PageViews scriptUrl={config.scriptUrl} websiteId={config.websiteId} />;
}
