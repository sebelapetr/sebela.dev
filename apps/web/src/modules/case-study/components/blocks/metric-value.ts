/**
 * A metric's value as a number that can count up: the text before and after the one number in
 * it, the number itself and how it is written (decimals, thousands commas). Formatting the target
 * gives back the value exactly as it was stored.
 */
export interface MetricNumber {
  readonly prefix: string;
  readonly target: number;
  readonly decimals: number;
  readonly grouped: boolean;
  readonly suffix: string;
}

/**
 * The number a metric's value counts up to, or `null` when the value is shown as it is: more or
 * fewer than one number (`120/120`), letters before the number (`v2`), a leading zero, or
 * commas that are not thousands groups.
 */
export function parseMetricValue(value: string): MetricNumber | null {
  throw new Error(`not implemented: ${String([value])}`);
}

/** The value as shown while it counts: `current` written the way the stored value writes its number. */
export function formatMetricValue(metric: MetricNumber, current: number): string {
  throw new Error(`not implemented: ${String([metric.target, current])}`);
}
