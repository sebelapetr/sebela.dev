"use client";

import { useState } from "react";
import { CircleCheck, CircleSlash, Info } from "lucide-react";

import type { CaseStudyBlock } from "../../../profile";
import { useEnhanced } from "../../hooks/use-enhanced";
import { BlockFrame, blockName } from "./block-frame";
import { chartBars } from "./chart-bars";
import { ToggleChip } from "./toggle-chip";

type ChartProps = Extract<CaseStudyBlock, { type: "chart" }>["props"];

const percent = (share: number) => `${String(share * 100)}%`;

/**
 * A bar chart: each bar with its label and value in words, the accepted run tagged with an icon
 * and a word, the threshold as a dashed line with its name, then the gates as a checklist and the
 * note. The bars are a picture for sighted readers; the table carries the same numbers and is
 * always there for assistive technology. Without JavaScript the table shows too; with it, the
 * "Show table" toggle shows it.
 */
export function ChartBlock({ props }: { readonly props: ChartProps }) {
  const enhanced = useEnhanced();
  const [table, setTable] = useState(false);
  const { bars, threshold } = chartBars(props);
  const { gates = [], note } = props;
  const name = blockName(props, undefined, "Chart");
  const showTable = !enhanced || table;

  return (
    <BlockFrame common={props} wide slot="case-study-chart">
      <div className="flex flex-col gap-3" data-slot="chart-bars">
        {/* One grid for every bar, so all tracks share a width and the threshold lines up. */}
        <div
          className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)_auto] gap-3 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto]"
          aria-hidden="true"
        >
          {bars.map((bar, index) => (
            // Bars have no identity of their own and never move.
            <div key={index} className="col-span-3 grid grid-cols-subgrid items-center">
              <span className="truncate text-sm">{bar.label}</span>
              <span className="relative h-5 rounded-sm bg-muted">
                <span
                  className={`absolute inset-y-0 left-0 rounded-sm ${
                    bar.accepted ? "bg-foreground" : "bg-muted-foreground"
                  }`}
                  style={{ width: percent(bar.share) }}
                />
                {threshold === null ? null : (
                  <span
                    className="absolute -inset-y-1 border-l-2 border-dashed border-foreground"
                    style={{ left: percent(threshold.share) }}
                  />
                )}
              </span>
              <span className="flex items-center gap-2 text-sm font-medium tabular-nums">
                {bar.value}
                {bar.accepted ? <AcceptedTag /> : null}
              </span>
            </div>
          ))}
        </div>
        {threshold === null ? null : (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <span aria-hidden="true" className="h-4 border-l-2 border-dashed border-foreground" />
            <span>
              {threshold.label}: {threshold.value}
            </span>
          </p>
        )}
      </div>
      {enhanced ? (
        <div>
          <ToggleChip pressed={table} onPressedChange={setTable}>
            Show table
          </ToggleChip>
        </div>
      ) : null}
      <div
        role="region"
        aria-label={`${name}: table`}
        tabIndex={showTable ? 0 : undefined}
        data-slot="chart-table"
        data-shown={showTable ? "" : undefined}
        className={showTable ? "max-w-full overflow-x-auto" : "sr-only"}
      >
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border">
              <th scope="col" className="py-2 pr-4 font-semibold">
                Run
              </th>
              <th scope="col" className="py-2 pr-4 font-semibold">
                Value
              </th>
              {threshold === null ? null : (
                <th scope="col" className="py-2 pr-4 font-semibold">
                  {threshold.label} ({threshold.value})
                </th>
              )}
              <th scope="col" className="py-2 font-semibold">
                Accepted
              </th>
            </tr>
          </thead>
          <tbody>
            {bars.map((bar, index) => (
              <tr key={index} className="border-b border-border">
                <th scope="row" className="py-2 pr-4 font-normal">
                  {bar.label}
                </th>
                <td className="py-2 pr-4 tabular-nums">{bar.value}</td>
                {bar.meetsThreshold === null ? null : (
                  <td className="py-2 pr-4">{bar.meetsThreshold ? "Reached" : "Not reached"}</td>
                )}
                <td className="py-2">{bar.accepted ? "Accepted" : "No"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {gates.length === 0 ? null : (
        <div className="flex flex-col gap-2">
          <p className="type-label">Gates</p>
          <ul aria-label="Gates" className="flex flex-col">
            {gates.map((gate, index) => (
              <li
                key={index}
                className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-border py-2"
              >
                {gate.met ? (
                  <span className="type-tag inline-flex items-center gap-1 self-center rounded-sm border border-border px-1.5">
                    <CircleCheck aria-hidden="true" className="size-3.5 text-success" />
                    Met
                  </span>
                ) : (
                  <span className="type-tag inline-flex items-center gap-1 self-center rounded-sm border border-border px-1.5">
                    <CircleSlash aria-hidden="true" className="size-3.5 text-destructive" />
                    Not met
                  </span>
                )}
                <span className="text-sm font-medium text-pretty">{gate.label}</span>
                <span className="text-sm text-pretty text-muted-foreground">{gate.threshold}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {note === undefined ? null : (
        <p className="flex items-start gap-2 text-sm text-pretty text-muted-foreground">
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{note}</span>
        </p>
      )}
    </BlockFrame>
  );
}

function AcceptedTag() {
  return (
    <span className="type-tag inline-flex items-center gap-1 rounded-sm border border-border px-1.5 font-normal">
      <CircleCheck aria-hidden="true" className="size-3.5 text-success" />
      accepted
    </span>
  );
}
