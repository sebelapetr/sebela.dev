import { createAnalyticsSettings } from "./settings";

/**
 * The analytics settings of this process, read from the server environment on each call; problems
 * are logged to standard error once each.
 */
export const analyticsSettings = createAnalyticsSettings((line) => {
  process.stderr.write(`${line}\n`);
});

/**
 * Whether the website loads the analytics tracker now: true only with usable settings, the same
 * decision the root layout's tracker makes, so a page describing analytics never disagrees with it.
 */
export function analyticsEnabled(): boolean {
  return analyticsSettings(process.env) !== null;
}
