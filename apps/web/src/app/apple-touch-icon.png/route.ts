import { siteIconResponse } from "../../modules/seo";

/** The site icon as apple-touch-icon.png; it reads no content and is the same on every request. */
export function GET(): Response {
  return siteIconResponse("apple-touch-icon.png");
}
