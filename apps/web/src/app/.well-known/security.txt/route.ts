import { connection } from "next/server";

import { securityTxtResponse } from "../../../modules/seo";

/** security.txt on the canonical origin, with an expiry counted from each request. */
export async function GET(): Promise<Response> {
  await connection();
  return securityTxtResponse();
}
