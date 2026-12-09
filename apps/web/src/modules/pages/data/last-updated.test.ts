import { describe, expect, it } from "vitest";

import { lastUpdated } from "./last-updated";

describe("lastUpdated", () => {
  it("gives the calendar day in Prague as the date and its words", () => {
    expect(lastUpdated("2026-11-30T10:00:00.000Z")).toEqual({
      dateTime: "2026-11-30",
      text: "November 30th, 2026",
    });
  });

  it("moves a late evening in UTC to the next day in Prague, in winter and in summer", () => {
    expect(lastUpdated("2026-12-31T23:30:00.000Z")).toEqual({
      dateTime: "2027-01-01",
      text: "January 1st, 2027",
    });
    expect(lastUpdated("2026-06-30T22:30:00.000Z").dateTime).toBe("2026-07-01");
    expect(lastUpdated("2026-06-30T21:30:00.000Z").dateTime).toBe("2026-06-30");
  });
});
