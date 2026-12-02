"use client";

import { useState } from "react";

import type { CaseStudyBlock } from "../../../profile";
import { useEnhanced } from "../../hooks/use-enhanced";
import { BlockFrame, blockName } from "./block-frame";
import { ToggleChip } from "./toggle-chip";

type ComparisonProps = Extract<CaseStudyBlock, { type: "comparison" }>["props"];
type Side = "left" | "right";

// A muted side keeps readable contrast: it steps down to the muted colour instead of fading out.
const MUTED = "text-muted-foreground transition-colors";
const SHOWN = "transition-colors";

function SideName({ side }: { readonly side: ComparisonProps["left"] }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span>{side.label}</span>
      {side.tag === undefined ? null : (
        <span className="type-tag rounded-sm border border-border px-1.5 font-medium">
          {side.tag}
        </span>
      )}
    </span>
  );
}

/**
 * Two options side by side, row by row: a table from `md`, and below it each row as its aspect
 * with both sides under their names. With JavaScript two toggles highlight one side, which sets
 * the other in the muted colour; nothing is hidden, so the comparison reads the same without them.
 */
export function ComparisonBlock({ props }: { readonly props: ComparisonProps }) {
  const enhanced = useEnhanced();
  const [highlighted, setHighlighted] = useState<Side | null>(null);
  const tone = (side: Side) => (highlighted === null || highlighted === side ? SHOWN : MUTED);
  const name = blockName(props, undefined, "Comparison");

  return (
    <BlockFrame common={props} wide slot="case-study-comparison">
      {enhanced ? (
        <div role="group" aria-label="Highlight" className="flex flex-wrap gap-2">
          {(["left", "right"] as const).map((side) => (
            <ToggleChip
              key={side}
              pressed={highlighted === side}
              onPressedChange={(pressed) => {
                setHighlighted(pressed ? side : null);
              }}
            >
              Highlight: {props[side].label}
            </ToggleChip>
          ))}
        </div>
      ) : null}
      <div
        role="region"
        aria-label={`${name}: table`}
        tabIndex={0}
        className="hidden max-w-full overflow-x-auto md:block"
      >
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr>
              <th scope="col" className="w-1/5 border-b border-border px-3 py-2 align-bottom">
                <span className="sr-only">Aspect</span>
              </th>
              {(["left", "right"] as const).map((side) => (
                <th
                  key={side}
                  scope="col"
                  data-side={side}
                  className={`border-b border-border px-3 py-2 align-bottom font-semibold ${tone(side)}`}
                >
                  <SideName side={props[side]} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {props.rows.map((row, index) => (
              // Rows have no identity of their own and never move, so their place is their key.
              <tr key={index}>
                <th
                  scope="row"
                  className="type-label border-b border-border px-3 py-3 align-top font-normal"
                >
                  {row.aspect}
                </th>
                {(["left", "right"] as const).map((side) => (
                  <td
                    key={side}
                    data-side={side}
                    className={`border-b border-border px-3 py-3 align-top text-pretty ${tone(side)}`}
                  >
                    {row[side]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="flex flex-col md:hidden">
        {props.rows.map((row, index) => (
          <div key={index} className="flex flex-col gap-3 border-t border-border py-4">
            <dt className="type-label">{row.aspect}</dt>
            {(["left", "right"] as const).map((side) => (
              <dd key={side} data-side={side} className={`flex flex-col gap-1 ${tone(side)}`}>
                <span className="text-sm font-semibold">
                  <SideName side={props[side]} />
                </span>
                <span className="text-pretty">{row[side]}</span>
              </dd>
            ))}
          </div>
        ))}
      </dl>
    </BlockFrame>
  );
}
