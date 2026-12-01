/** The canvas a diagram is laid out on is 1000 units wide; its height follows its nodes. */
export const CANVAS_WIDTH = 1000;

export interface ArchitectureNodeInput {
  readonly id: string;
  readonly label: string;
  readonly sub?: string;
  readonly eyebrow?: string;
  readonly x: number;
  readonly y: number;
  readonly w?: number;
}

export interface ArchitectureEdgeInput {
  readonly from: string;
  readonly to: string;
  readonly label?: string;
  readonly planned?: boolean;
  readonly both?: boolean;
}

/** A node's box on the canvas. */
export interface NodeBox {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** A connection drawn between two boxes: its SVG path, where its label sits and its arrowheads. */
export interface EdgeRoute {
  readonly from: string;
  readonly to: string;
  readonly d: string;
  readonly labelAt: { readonly x: number; readonly y: number };
  readonly arrowAtStart: boolean;
}

export interface ArchitectureLayout {
  readonly height: number;
  readonly nodes: readonly NodeBox[];
  readonly edges: readonly EdgeRoute[];
}

/**
 * Lays a diagram out on the 1000-unit canvas: each node keeps its stored place and width and gets
 * the height its text needs; each connection leaves the side of its start that faces its end and
 * runs in right angles to the facing side of the end. The canvas is as tall as its lowest node
 * plus a margin.
 */
export function layoutArchitecture(
  nodes: readonly ArchitectureNodeInput[],
  edges: readonly ArchitectureEdgeInput[],
): ArchitectureLayout {
  const boxes = nodes.map((node): NodeBox => ({
    id: node.id,
    x: node.x,
    y: node.y,
    w: node.w ?? DEFAULT_NODE_WIDTH,
    h: nodeHeight(node),
  }));
  const byId = new Map(boxes.map((box) => [box.id, box]));
  const routes = edges.flatMap((edge): EdgeRoute[] => {
    const start = byId.get(edge.from);
    const end = byId.get(edge.to);
    if (start === undefined || end === undefined) return [];
    return [
      { from: edge.from, to: edge.to, ...route(start, end), arrowAtStart: edge.both ?? false },
    ];
  });
  const bottom = Math.max(0, ...boxes.map((box) => box.y + box.h));

  return { height: bottom + CANVAS_MARGIN, nodes: boxes, edges: routes };
}

/** A node without a stored width is this wide. */
const DEFAULT_NODE_WIDTH = 180;
const CANVAS_MARGIN = 40;

/**
 * The type a node is set in, in canvas units (the canvas is 1000 units wide, so 10 units are 1 %
 * of its width). The website sets node text in container units from the same numbers so the
 * estimated height holds at every width.
 */
export const NODE_TYPE = {
  padding: 18,
  eyebrow: { size: 16, line: 22 },
  label: { size: 22, line: 28 },
  sub: { size: 17, line: 24 },
  /** An average character's width as a share of the font size. */
  charWidth: 0.56,
} as const;

function lines(text: string, size: number, width: number): number {
  const perLine = Math.max(1, Math.floor(width / (size * NODE_TYPE.charWidth)));
  let count = 1;
  let used = 0;
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const length = Math.min(word.length, perLine);
    if (used > 0 && used + 1 + length > perLine) {
      count += 1;
      used = length;
    } else {
      used += used > 0 ? 1 + length : length;
    }
  }
  return count;
}

function nodeHeight(node: ArchitectureNodeInput): number {
  const inner = (node.w ?? DEFAULT_NODE_WIDTH) - NODE_TYPE.padding * 2;
  const { eyebrow, label, sub } = NODE_TYPE;
  return (
    NODE_TYPE.padding * 2 +
    (node.eyebrow === undefined ? 0 : lines(node.eyebrow, eyebrow.size, inner) * eyebrow.line) +
    lines(node.label, label.size, inner) * label.line +
    (node.sub === undefined ? 0 : lines(node.sub, sub.size, inner) * sub.line)
  );
}

function route(start: NodeBox, end: NodeBox): Pick<EdgeRoute, "d" | "labelAt"> {
  const startCx = start.x + start.w / 2;
  const endCx = end.x + end.w / 2;
  const below = end.y >= start.y + start.h;
  const above = start.y >= end.y + end.h;

  if (below || above) {
    const sy = below ? start.y + start.h : start.y;
    const ey = below ? end.y : end.y + end.h;
    const my = (sy + ey) / 2;
    return {
      d: `M ${String(startCx)} ${String(sy)} L ${String(startCx)} ${String(my)} L ${String(endCx)} ${String(my)} L ${String(endCx)} ${String(ey)}`,
      labelAt: { x: (startCx + endCx) / 2, y: my },
    };
  }

  const startCy = start.y + start.h / 2;
  const endCy = end.y + end.h / 2;
  const right = end.x >= start.x + start.w / 2;
  const sx = right ? start.x + start.w : start.x;
  const ex = right ? end.x : end.x + end.w;
  const mx = (sx + ex) / 2;
  return {
    d: `M ${String(sx)} ${String(startCy)} L ${String(mx)} ${String(startCy)} L ${String(mx)} ${String(endCy)} L ${String(ex)} ${String(endCy)}`,
    labelAt: { x: mx, y: (startCy + endCy) / 2 },
  };
}

/** The nodes and connections (by their index) a followed path lights up. */
export interface PathFocus {
  readonly nodes: ReadonlySet<string>;
  readonly edges: ReadonlySet<number>;
}

/**
 * What a path lights up: its nodes and every declared connection one of its `[from, to]` pairs
 * names, in either direction.
 */
export function pathFocus(
  path: {
    readonly nodes: readonly string[];
    /** Each a `[from, to]` pair. */
    readonly edges: readonly (readonly string[])[];
  },
  edges: readonly ArchitectureEdgeInput[],
): PathFocus {
  const named = new Set(
    path.edges.flatMap(([from = "", to = ""]) => [`${from}\u0000${to}`, `${to}\u0000${from}`]),
  );
  const lit = new Set<number>();
  edges.forEach((edge, index) => {
    if (named.has(`${edge.from}\u0000${edge.to}`)) lit.add(index);
  });
  return { nodes: new Set(path.nodes), edges: lit };
}
