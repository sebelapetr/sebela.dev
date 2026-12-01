import { CircleCheck, CircleSlash, Info, TriangleAlert } from "lucide-react";

import { verdictLabel, type Verdict } from "./pipeline-playback";

const icons = {
  pass: { Icon: CircleCheck, className: "text-success" },
  block: { Icon: CircleSlash, className: "text-destructive" },
  warn: { Icon: TriangleAlert, className: "text-warning" },
  info: { Icon: Info, className: "text-muted-foreground" },
} as const;

/**
 * A verdict as an icon and its word. The icon carries the status colour; the word says the same,
 * so the colour is never the only sign.
 */
export function VerdictTag({ verdict }: { readonly verdict: Verdict }) {
  const { Icon, className } = icons[verdict];
  return (
    <span
      data-verdict={verdict}
      className="type-tag inline-flex shrink-0 items-center gap-1 rounded-sm border border-border px-1.5"
    >
      <Icon aria-hidden="true" className={`size-3.5 ${className}`} />
      {verdictLabel[verdict]}
    </span>
  );
}
