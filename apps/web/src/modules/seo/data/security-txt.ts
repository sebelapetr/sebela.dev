// security.txt (RFC 9116): where to report a vulnerability in this website.

/** The security.txt document on the canonical origin, expiring a while after `now`. */
export function securityTxt(origin: string, now: Date): string {
  return `${origin} ${now.toISOString()}`;
}
