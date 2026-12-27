import * as fc from "fast-check";
import { describe, expect, it } from "vitest";

import { formatMetricValue, parseMetricValue } from "./metric-value";

describe("parseMetricValue", () => {
  it.each([
    ["4", { prefix: "", target: 4, decimals: 0, grouped: false, suffix: "" }],
    ["94 %", { prefix: "", target: 94, decimals: 0, grouped: false, suffix: " %" }],
    ["2.1 s", { prefix: "", target: 2.1, decimals: 1, grouped: false, suffix: " s" }],
    ["−38 %", { prefix: "−", target: 38, decimals: 0, grouped: false, suffix: " %" }],
    ["~1,200 users", { prefix: "~", target: 1200, decimals: 0, grouped: true, suffix: " users" }],
    ["0.75", { prefix: "", target: 0.75, decimals: 2, grouped: false, suffix: "" }],
    ["3×", { prefix: "", target: 3, decimals: 0, grouped: false, suffix: "×" }],
  ])("counts %s up to its number", (value, expected) => {
    expect(parseMetricValue(value)).toEqual(expected);
  });

  it.each([
    ["two numbers", "120/120"],
    ["no number", "Weekly"],
    ["letters before the number", "v2"],
    ["a leading zero", "007"],
    ["commas that are not thousands", "1,20"],
  ])("shows a value with %s as it is", (_case, value) => {
    expect(parseMetricValue(value)).toBeNull();
  });
});

describe("formatMetricValue", () => {
  it("writes a count the way the value writes its number", () => {
    const metric = parseMetricValue("~1,200.50 users");
    expect(metric).not.toBeNull();
    if (metric === null) return;

    expect(formatMetricValue(metric, 0)).toBe("~0.00 users");
    expect(formatMetricValue(metric, 1034.456)).toBe("~1,034.46 users");
  });

  it("gives back every countable value exactly at its target", async () => {
    const digits = fc.stringMatching(/^(0|[1-9][0-9]{0,6})(\.[0-9]{1,3})?$/);
    const affix = fc.constantFrom("", " %", " s", "×", " ms", "+");
    const lead = fc.constantFrom("", "−", "~", "+", "$");
    await fc.assert(
      fc.property(lead, digits, affix, (prefix, number, suffix) => {
        const value = `${prefix}${number}${suffix}`;
        const metric = parseMetricValue(value);
        expect(metric).not.toBeNull();
        if (metric !== null) expect(formatMetricValue(metric, metric.target)).toBe(value);
      }),
    );
  });
});
