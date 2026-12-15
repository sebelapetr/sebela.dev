import { describe, expect, it } from "vitest";

import { securityTxt } from "./security-txt";

const ORIGIN = "https://site.example.test";
const NOW = new Date("2026-12-15T10:20:30.456Z");
const DAY = 24 * 60 * 60 * 1000;

function field(text: string, name: string): string[] {
  return text
    .split("\n")
    .filter((line) => line.startsWith(`${name}: `))
    .map((line) => line.slice(name.length + 2));
}

describe("securityTxt", () => {
  it("points at the private vulnerability report and the security policy (RFC 9116)", () => {
    expect(securityTxt(ORIGIN, NOW)).toBe(
      [
        "Contact: https://github.com/sebelapetr/sebela.dev/security/advisories/new",
        "Expires: 2027-06-13T10:20:30Z",
        "Preferred-Languages: en",
        "Canonical: https://site.example.test/.well-known/security.txt",
        "Policy: https://github.com/sebelapetr/sebela.dev/blob/master/SECURITY.md",
        "",
      ].join("\n"),
    );
  });

  it("expires once, less than a year after it is served and long after a CDN copy", () => {
    const expires = field(securityTxt(ORIGIN, NOW), "Expires");
    expect(expires).toHaveLength(1);
    const ahead = Date.parse(expires[0] ?? "") - NOW.getTime();
    expect(ahead).toBeGreaterThan(90 * DAY);
    expect(ahead).toBeLessThan(365 * DAY);
  });

  it("names its address on the configured origin", () => {
    expect(field(securityTxt("http://other.example.test", NOW), "Canonical")).toEqual([
      "http://other.example.test/.well-known/security.txt",
    ]);
  });

  it("has one contact and only https addresses besides the canonical one", () => {
    const text = securityTxt(ORIGIN, NOW);
    expect(field(text, "Contact")).toHaveLength(1);
    for (const name of ["Contact", "Policy"]) {
      for (const value of field(text, name)) expect(value).toMatch(/^https:\/\//u);
    }
  });
});
