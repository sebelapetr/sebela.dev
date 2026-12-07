/** A page's last change as a Prague calendar day: the `<time>` value and its words. */
export interface LastUpdated {
  /** `YYYY-MM-DD`. */
  readonly dateTime: string;
  readonly text: string;
}

export function lastUpdated(instant: string): LastUpdated {
  throw new Error("not implemented", { cause: instant });
}
