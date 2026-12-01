import type { CaseStudyBlock } from "../../../profile";
import { BlockFrame } from "./block-frame";
import { MetricCount } from "./metric-count";

type MetricsProps = Extract<CaseStudyBlock, { type: "metrics" }>["props"];

/**
 * Two to four headline figures in a row of columns (two per row on a phone): each figure large in
 * `type-title` above its label and a muted detail. A number counts up once when it first scrolls
 * into view; the stored value is what is read and what shows without JavaScript or motion.
 */
export function MetricsBlock({ props }: { readonly props: MetricsProps }) {
  const columns = props.items.length === 3 ? "md:grid-cols-3" : "md:grid-cols-4";
  return (
    <BlockFrame common={props} wide slot="case-study-metrics">
      <dl className={`grid grid-cols-2 gap-x-6 gap-y-8 ${props.items.length === 2 ? "" : columns}`}>
        {props.items.map((item, index) => (
          // Metrics have no identity of their own and never move, so their place is their key.
          <div key={index} className="flex min-w-0 flex-col gap-1 border-t border-border pt-4">
            <dt className="text-sm font-medium text-pretty">{item.label}</dt>
            <dd className="order-first type-title tabular-nums wrap-anywhere">
              <MetricCount value={item.value} />
            </dd>
            {item.detail === undefined ? null : (
              <dd className="text-sm text-pretty text-muted-foreground">{item.detail}</dd>
            )}
          </div>
        ))}
      </dl>
    </BlockFrame>
  );
}
