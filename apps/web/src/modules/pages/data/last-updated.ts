import { formatDate } from "../../_shared";

/** A page's last change as a Prague calendar day: the `<time>` value and its words. */
export interface LastUpdated {
  /** `YYYY-MM-DD`. */
  readonly dateTime: string;
  readonly text: string;
}

// `en-CA` writes a date as `YYYY-MM-DD`.
const PRAGUE_DAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Prague",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The calendar day in Prague of the instant a page last changed, for example `November 30th, 2026`. */
export function lastUpdated(instant: string): LastUpdated {
  const dateTime = PRAGUE_DAY.format(new Date(instant));
  return { dateTime, text: formatDate(dateTime) };
}
