import { describe, expect, it } from "vitest";

import { chartBars } from "./chart-bars";

describe("chartBars", () => {
  it("lists each bar with its value in words, its share of the scale and whether it passes", () => {
    const chart = chartBars({
      unit: "%",
      max: 100,
      series: [
        { label: "Run 1", value: 72.5 },
        { label: "Run 2", value: 95, accepted: true },
      ],
      threshold: { value: 90, label: "Pass mark" },
    });

    expect(chart.bars).toEqual([
      { label: "Run 1", value: "72.5 %", share: 0.725, accepted: false, meetsThreshold: false },
      { label: "Run 2", value: "95 %", share: 0.95, accepted: true, meetsThreshold: true },
    ]);
    expect(chart.threshold).toEqual({ label: "Pass mark", value: "90 %", share: 0.9 });
  });

  it("writes values without a unit and without a threshold", () => {
    const chart = chartBars({ max: 120, series: [{ label: "Cases", value: 120 }] });

    expect(chart.bars).toEqual([
      { label: "Cases", value: "120", share: 1, accepted: false, meetsThreshold: null },
    ]);
    expect(chart.threshold).toBeNull();
  });

  it("groups thousands and keeps at most two decimals", () => {
    const chart = chartBars({ max: 5000, series: [{ label: "Tokens", value: 1234.5678 }] });

    expect(chart.bars[0]?.value).toBe("1,234.57");
  });
});
