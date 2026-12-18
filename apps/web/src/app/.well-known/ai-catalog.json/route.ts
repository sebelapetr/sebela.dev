import { connection } from "next/server";

import { ardResponse } from "../../../modules/seo";

/** The ARD manifest on the canonical origin, which is read at runtime, never at build time. */
export async function GET(): Promise<Response> {
  await connection();
  return ardResponse();
}
