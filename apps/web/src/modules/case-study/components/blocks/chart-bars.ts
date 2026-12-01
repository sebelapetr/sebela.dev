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
  throw new Error(`not implemented: ${String([JSON.stringify(chart)])}`);
}
