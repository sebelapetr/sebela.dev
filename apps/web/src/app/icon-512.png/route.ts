import { siteIconResponse } from "../../modules/seo";

/** The site icon as icon-512.png; it reads no content and is the same on every request. */
export function GET(): Response {
  return siteIconResponse("icon-512.png");
}
