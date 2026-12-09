import { connection } from "next/server";

import { webManifestResponse } from "../../modules/seo";

/** The web app manifest on the canonical origin, which is read at runtime, never at build time. */
export async function GET(): Promise<Response> {
  await connection();
  return webManifestResponse();
}
