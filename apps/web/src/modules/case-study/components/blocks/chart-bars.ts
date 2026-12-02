export interface ChartInput {
  readonly unit?: string;
  readonly max: number;
  readonly series: readonly {
    readonly label: string;
    readonly value: number;
    readonly accepted?: boolean;
  }[];
  readonly threshold?: { readonly value: number; readonly label: string };
}

/** One bar as the chart draws it and its table lists it. */
export interface ChartBar {
  readonly label: string;
  /** The value in words with its unit, for example `92 %`. */
  readonly value: string;
  /** How much of the scale the bar fills, 0 to 1. */
  readonly share: number;
  readonly accepted: boolean;
  /** Whether the value reaches the threshold; `null` without a threshold. */
  readonly meetsThreshold: boolean | null;
}

/** The chart's bars in their order, and the threshold's place on the scale with its value in words. */
export function chartBars(chart: ChartInput): {
  readonly bars: readonly ChartBar[];
  readonly threshold: {
    readonly label: string;
    readonly value: string;
    readonly share: number;
  } | null;
} {
  const inWords = (value: number) => {
    const number = VALUE_FORMAT.format(value);
    return chart.unit === undefined ? number : `${number} ${chart.unit}`;
  };
  const share = (value: number) => Math.min(Math.max(value / chart.max, 0), 1);
  const { threshold } = chart;

  return {
    bars: chart.series.map((bar) => ({
      label: bar.label,
      value: inWords(bar.value),
      share: share(bar.value),
      accepted: bar.accepted ?? false,
      meetsThreshold: threshold === undefined ? null : bar.value >= threshold.value,
    })),
    threshold:
      threshold === undefined
        ? null
        : {
            label: threshold.label,
            value: inWords(threshold.value),
            share: share(threshold.value),
          },
  };
}

const VALUE_FORMAT = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
