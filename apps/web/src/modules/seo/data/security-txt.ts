// security.txt (RFC 9116): where to report a vulnerability in this website. The contact is the
// repository's private vulnerability reporting and the policy is its SECURITY.md, both public, so
// the document names no address of its own. It reads nothing from the API.
import { repositoryUrl } from "../../_shared";

/** The document's own address below the canonical origin. */
export const SECURITY_TXT_PATH = "/.well-known/security.txt";

/**
 * How long the document stays valid after it is served: well under the year RFC 9116 recommends
 * as the maximum, and far beyond a CDN's day-long stale copy, so it is never served expired.
 */
const VALID_DAYS = 180;

const DAY_MS = 24 * 60 * 60 * 1000;

/** The security.txt document on the canonical origin, expiring `VALID_DAYS` after `now`. */
export function securityTxt(origin: string, now: Date): string {
  // RFC 3339 in UTC, to the second.
  const expires = new Date(now.getTime() + VALID_DAYS * DAY_MS)
    .toISOString()
    .replace(/\.\d+Z$/u, "Z");
  return [
    `Contact: ${repositoryUrl}/security/advisories/new`,
    `Expires: ${expires}`,
    "Preferred-Languages: en",
    `Canonical: ${origin}${SECURITY_TXT_PATH}`,
    `Policy: ${repositoryUrl}/blob/master/SECURITY.md`,
    "",
  ].join("\n");
}
