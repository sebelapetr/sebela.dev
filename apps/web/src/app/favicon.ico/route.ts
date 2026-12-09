import { siteIconResponse } from "../../modules/seo";

/** The site icon as favicon.ico; it reads no content and is the same on every request. */
export function GET(): Response {
  return siteIconResponse("favicon.ico");
}
