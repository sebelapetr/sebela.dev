"use client";

import { useId, useState } from "react";
import { Info } from "lucide-react";

import type { CaseStudyBlock } from "../../../profile";
import { useEnhanced } from "../../hooks/use-enhanced";
import {
  CANVAS_WIDTH,
  layoutArchitecture,
  NODE_TYPE,
  pathFocus,
  type NodeBox,
} from "./architecture-layout";
import { BlockFrame, blockName } from "./block-frame";
import { ToggleChip } from "./toggle-chip";

type ArchitectureProps = Extract<CaseStudyBlock, { type: "architecture" }>["props"];
type ArchitectureNode = ArchitectureProps["nodes"][number];
type Focus = { readonly kind: "node" | "path"; readonly id: string } | null;

/** Canvas units as container units: the canvas is 1000 units wide, so 10 units are 1 cqw. */
const cqw = (units: number) => `${String(units / 10)}cqw`;
const percent = (part: number, whole: number) => `${String((part / whole) * 100)}%`;

/** An edge label's size on the canvas, in canvas units. */
const EDGE_LABEL_SIZE = 15;
const ARROW_SIZE = 10;

const KIND_CLASS: Record<NonNullable<ArchitectureNode["kind"]> | "none", string> = {
  none: "rounded-md border border-border bg-background",
  surface: "rounded-md border border-border bg-background",
  boundary: "rounded-md border-2 border-foreground bg-background",
  service: "rounded-md border border-border bg-card",
  store: "rounded-2xl border border-border bg-card",
};

/** The eyebrow a node shows, with "planned" added for a planned node so it never reads as built. */
function eyebrowOf(node: ArchitectureNode): string | undefined {
  if (node.planned !== true) return node.eyebrow;
  return node.eyebrow === undefined ? "planned" : `${node.eyebrow} · planned`;
}

/**
 * An architecture diagram. From `md` its components stand on a canvas laid out from their stored
 * places, joined by right-angled connections with arrowheads and labels; planned parts are dashed
 * and labelled "planned", and the kind of a component sets its border. Below `md`, and for
 * assistive technology, the same diagram reads as lists of components, connections and paths.
 *
 * With JavaScript a component with details is a toggle that shows them in the caption, and
 * "Follow:" chips light up one path and set the others back while its caption shows. Without it
 * the lists show from `md` too, so the details and paths are never lost.
 */
export function ArchitectureBlock({ props }: { readonly props: ArchitectureProps }) {
  const enhanced = useEnhanced();
  const markerId = `arrow-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const { nodes, edges, paths = [] } = props;
  const [focus, setFocus] = useState<Focus>(null);
  const layout = layoutArchitecture(
    nodes.map((node) => {
      const eyebrow = eyebrowOf(node);
      return eyebrow === undefined ? node : { ...node, eyebrow };
    }),
    edges,
  );
  const boxes = new Map(layout.nodes.map((box) => [box.id, box]));
  const labels = new Map(nodes.map((node) => [node.id, node.label]));
  const followed = focus?.kind === "path" ? paths.find((path) => path.id === focus.id) : undefined;
  const lit = followed === undefined ? null : pathFocus(followed, edges);
  const selected = focus?.kind === "node" ? nodes.find((node) => node.id === focus.id) : undefined;
  const caption =
    selected?.details !== undefined
      ? `${selected.label}: ${selected.details}`
      : (followed?.caption ?? "");
  const name = blockName(props, undefined, "Architecture diagram");

  function toggle(kind: "node" | "path", id: string, pressed: boolean) {
    setFocus(pressed ? { kind, id } : null);
  }

  return (
    <BlockFrame common={props} wide slot="case-study-architecture">
      {enhanced && paths.length > 0 ? (
        <div role="group" aria-label="Follow a path" className="flex flex-wrap gap-2">
          {paths.map((path) => (
            <ToggleChip
              key={path.id}
              pressed={followed?.id === path.id}
              onPressedChange={(pressed) => {
                toggle("path", path.id, pressed);
              }}
            >
              <span className="type-label">Follow:</span> {path.label}
            </ToggleChip>
          ))}
        </div>
      ) : null}
      <div
        role="region"
        aria-label={`${name}: diagram`}
        tabIndex={0}
        data-slot="architecture-canvas"
        className="hidden max-w-full overflow-x-auto md:block"
      >
        <div
          className="@container relative min-w-[640px]"
          style={{ aspectRatio: `${String(CANVAS_WIDTH)} / ${String(layout.height)}` }}
        >
          <svg
            aria-hidden="true"
            viewBox={`0 0 ${String(CANVAS_WIDTH)} ${String(layout.height)}`}
            className="absolute inset-0 size-full text-muted-foreground"
          >
            <defs>
              <marker
                id={markerId}
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth={ARROW_SIZE}
                markerHeight={ARROW_SIZE}
                markerUnits="userSpaceOnUse"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 9 5 L 0 9 z" fill="currentColor" />
              </marker>
            </defs>
            {layout.edges.map((route, index) => {
              const edge = edges[index];
              const on = lit === null || lit.edges.has(index);
              return (
                <path
                  key={`${route.from}-${route.to}-${String(index)}`}
                  d={route.d}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={lit?.edges.has(index) === true ? 2 : 1.25}
                  strokeDasharray={edge?.planned === true ? "6 5" : undefined}
                  vectorEffect="non-scaling-stroke"
                  markerEnd={`url(#${markerId})`}
                  markerStart={route.arrowAtStart ? `url(#${markerId})` : undefined}
                  className={`transition-opacity ${on ? "" : "opacity-25"} ${
                    lit?.edges.has(index) === true ? "text-foreground" : ""
                  }`}
                />
              );
            })}
            {layout.edges.map((route, index) => {
              const label = edges[index]?.label;
              if (label === undefined) return null;
              const on = lit === null || lit.edges.has(index);
              return (
                <text
                  key={`${route.from}-${route.to}-label-${String(index)}`}
                  x={route.labelAt.x}
                  y={route.labelAt.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={EDGE_LABEL_SIZE}
                  className={`fill-foreground font-mono transition-opacity ${on ? "" : "opacity-25"}`}
                  style={{
                    paintOrder: "stroke",
                    stroke: "var(--background)",
                    strokeWidth: 6,
                    strokeLinejoin: "round",
                  }}
                >
                  {label}
                </text>
              );
            })}
          </svg>
          {nodes.map((node) => {
            const box = boxes.get(node.id);
            if (box === undefined) return null;
            return (
              <CanvasNode
                key={node.id}
                node={node}
                box={box}
                height={layout.height}
                interactive={enhanced && node.details !== undefined}
                pressed={selected?.id === node.id}
                lit={lit === null ? null : lit.nodes.has(node.id)}
                onPressedChange={(pressed) => {
                  toggle("node", node.id, pressed);
                }}
              />
            );
          })}
        </div>
      </div>
      {enhanced ? (
        <p
          aria-live="polite"
          data-slot="architecture-caption"
          className="flex items-start gap-2 text-sm text-pretty empty:hidden"
        >
          {caption === "" ? null : (
            <>
              <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <span>{caption}</span>
            </>
          )}
        </p>
      ) : null}
      <div
        data-slot="architecture-list"
        className={`flex flex-col gap-6 ${enhanced ? "md:sr-only" : ""}`}
      >
        <div className="flex flex-col gap-2">
          <p className="type-label">Components</p>
          <ul className="flex flex-col">
            {nodes.map((node) => (
              <li
                key={node.id}
                className={`flex flex-col gap-1 border-t py-3 ${
                  node.planned === true ? "border-dashed border-border" : "border-border"
                }`}
              >
                <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="font-semibold text-pretty">{node.label}</span>
                  {node.sub === undefined ? null : <span className="type-label">{node.sub}</span>}
                  {node.planned === true ? (
                    <span className="type-tag rounded-sm border border-dashed border-border px-1.5">
                      planned
                    </span>
                  ) : null}
                </span>
                {node.eyebrow === undefined ? null : (
                  <span className="text-sm text-muted-foreground">{node.eyebrow}</span>
                )}
                {node.details === undefined ? null : (
                  <span className="text-sm text-pretty">{node.details}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
        {edges.length === 0 ? null : (
          <div className="flex flex-col gap-2">
            <p className="type-label">Connections</p>
            <ul className="flex flex-col text-sm">
              {edges.map((edge, index) => (
                // Connections have no identity of their own and never move.
                <li key={index} className="border-t border-border py-2 text-pretty">
                  {labels.get(edge.from) ?? edge.from}{" "}
                  <span aria-hidden="true">{edge.both === true ? "↔" : "→"}</span>
                  <span className="sr-only">{edge.both === true ? "to and from" : "to"}</span>{" "}
                  {labels.get(edge.to) ?? edge.to}
                  {edge.label === undefined ? null : (
                    <span className="text-muted-foreground">: {edge.label}</span>
                  )}
                  {edge.planned === true ? (
                    <span className="type-tag ml-2 rounded-sm border border-dashed border-border px-1.5">
                      planned
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        )}
        {paths.length === 0 ? null : (
          <div className="flex flex-col gap-2">
            <p className="type-label">Paths</p>
            <dl className="flex flex-col">
              {paths.map((path) => (
                <div key={path.id} className="flex flex-col gap-1 border-t border-border py-3">
                  <dt className="font-semibold text-pretty">{path.label}</dt>
                  <dd className="text-sm text-pretty text-muted-foreground">{path.caption}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
    </BlockFrame>
  );
}

/** A component on the canvas, placed and sized in canvas units, its text in container units. */
function CanvasNode({
  node,
  box,
  height,
  interactive,
  pressed,
  lit,
  onPressedChange,
}: {
  readonly node: ArchitectureNode;
  readonly box: NodeBox;
  readonly height: number;
  readonly interactive: boolean;
  readonly pressed: boolean;
  /** Whether a followed path includes it; `null` while no path is followed. */
  readonly lit: boolean | null;
  readonly onPressedChange: (pressed: boolean) => void;
}) {
  const eyebrow = eyebrowOf(node);
  const { eyebrow: eyebrowType, label, sub } = NODE_TYPE;
  const className = [
    "absolute flex flex-col overflow-hidden text-left transition-colors",
    KIND_CLASS[node.kind ?? "none"],
    node.planned === true ? "border-dashed" : "",
    lit === false ? "text-muted-foreground" : "",
    lit === true || pressed ? "border-foreground" : "",
    pressed ? "ring-2 ring-foreground" : "",
    interactive
      ? "cursor-pointer outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
      : "",
  ].join(" ");
  const style = {
    left: percent(box.x, CANVAS_WIDTH),
    top: percent(box.y, height),
    width: percent(box.w, CANVAS_WIDTH),
    height: percent(box.h, height),
    padding: cqw(NODE_TYPE.padding),
  };
  const content = (
    <>
      {eyebrow === undefined ? null : (
        <span
          className="block font-mono text-muted-foreground"
          style={{ fontSize: cqw(eyebrowType.size), lineHeight: cqw(eyebrowType.line) }}
        >
          {eyebrow}
        </span>
      )}
      <span
        className="block font-semibold"
        style={{ fontSize: cqw(label.size), lineHeight: cqw(label.line) }}
      >
        {node.label}
      </span>
      {node.sub === undefined ? null : (
        <span
          className="block text-muted-foreground"
          style={{ fontSize: cqw(sub.size), lineHeight: cqw(sub.line) }}
        >
          {node.sub}
        </span>
      )}
    </>
  );
  return interactive ? (
    <button
      type="button"
      data-node={node.id}
      aria-pressed={pressed}
      onClick={() => {
        onPressedChange(!pressed);
      }}
      className={className}
      style={style}
    >
      {content}
    </button>
  ) : (
    <div data-node={node.id} className={className} style={style}>
      {content}
    </div>
  );
}
