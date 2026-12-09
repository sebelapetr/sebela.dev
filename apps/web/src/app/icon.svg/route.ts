import { siteIconResponse } from "../../modules/seo";

/** The site icon as icon.svg; it reads no content and is the same on every request. */
export function GET(): Response {
  return siteIconResponse("icon.svg");
}
