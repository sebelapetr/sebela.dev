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
  const match = METRIC.exec(value);
  if (match === null) return null;
  const [, prefix = "", whole = "", fraction = "", suffix = ""] = match;
  return {
    prefix,
    target: Number(`${whole.replaceAll(",", "")}${fraction}`),
    decimals: Math.max(0, fraction.length - 1),
    grouped: whole.includes(","),
    suffix,
  };
}

/**
 * Text without letters or digits, one number (`0`, digits without a leading zero, or thousands
 * groups) with optional decimals, then text without digits.
 */
const METRIC = /^([^\p{L}\p{N}]*)(0|[1-9]\d{0,2}(?:,\d{3})+|[1-9]\d*)(\.\d+)?(\P{N}*)$/u;

/** The value as shown while it counts: `current` written the way the stored value writes its number. */
export function formatMetricValue(metric: MetricNumber, current: number): string {
  const fixed = current.toFixed(metric.decimals);
  const [whole = "", fraction] = fixed.split(".");
  const written = metric.grouped ? whole.replace(/\B(?=(\d{3})+$)/g, ",") : whole;
  return `${metric.prefix}${written}${fraction === undefined ? "" : `.${fraction}`}${metric.suffix}`;
}
