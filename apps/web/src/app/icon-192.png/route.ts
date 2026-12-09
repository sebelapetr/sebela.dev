import { siteIconResponse } from "../../modules/seo";

/** The site icon as icon-192.png; it reads no content and is the same on every request. */
export function GET(): Response {
  return siteIconResponse("icon-192.png");
}
