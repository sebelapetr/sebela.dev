const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/**
 * A calendar date (`YYYY-MM-DD`, as the API stores it) in words: the month, an ordinal day and the
 * year, for example `October 1st, 2023`. Read as a calendar date, never shifted by a time zone.
 */
export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const monthName = MONTHS[(month ?? 0) - 1];
  if (year === undefined || monthName === undefined || day === undefined || Number.isNaN(day)) {
    throw new RangeError("Not a calendar date (YYYY-MM-DD).");
  }
  return `${monthName} ${ordinal(day)}, ${String(year)}`;
}

/** A calendar date's month and year only, for example `December 2018`. */
export function formatMonth(isoDate: string): string {
  const [year, month] = isoDate.split("-").map(Number);
  const monthName = MONTHS[(month ?? 0) - 1];
  if (year === undefined || Number.isNaN(year) || monthName === undefined) {
    throw new RangeError("Not a calendar date (YYYY-MM-DD).");
  }
  return `${monthName} ${String(year)}`;
}

/**
 * The period of an experience: both dates with an en dash between them, `present` for one that is
 * ongoing (`endedOn` is null), and a single date when it started and ended on the same day.
 */
export function formatPeriod(startedOn: string, endedOn: string | null): string {
  if (endedOn === startedOn) return formatDate(startedOn);
  return `${formatDate(startedOn)} – ${endedOn === null ? "present" : formatDate(endedOn)}`;
}

function ordinal(day: number): string {
  const teen = day % 100 >= 11 && day % 100 <= 13;
  const suffix = teen ? "th" : (["th", "st", "nd", "rd"][day % 10] ?? "th");
  return `${String(day)}${suffix}`;
}

/**
 * A period by months, short: `Feb – May 2026` within a year, `Nov 2025 – Feb 2026` across years,
 * `Jan 2024 – present` while ongoing (`endedOn` is null) and `May 2026` within one month.
 */
export function formatMonthPeriod(startedOn: string, endedOn: string | null): string {
  const start = shortMonth(startedOn);
  if (endedOn === null) return `${start.month} ${start.year} – present`;
  const end = shortMonth(endedOn);
  if (start.year !== end.year) return `${start.month} ${start.year} – ${end.month} ${end.year}`;
  if (start.month === end.month) return `${end.month} ${end.year}`;
  return `${start.month} – ${end.month} ${end.year}`;
}

function shortMonth(isoDate: string): { readonly month: string; readonly year: string } {
  const [year, month] = isoDate.split("-").map(Number);
  const monthName = MONTHS[(month ?? 0) - 1];
  if (year === undefined || Number.isNaN(year) || monthName === undefined) {
    throw new RangeError("Not a calendar date (YYYY-MM-DD).");
  }
  return { month: monthName.slice(0, 3), year: String(year) };
}
