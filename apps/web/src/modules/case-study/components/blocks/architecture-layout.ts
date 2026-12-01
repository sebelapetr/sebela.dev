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
  throw new Error(`not implemented: ${String([nodes.length, edges.length])}`);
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
    readonly edges: readonly (readonly [string, string])[];
  },
  edges: readonly ArchitectureEdgeInput[],
): PathFocus {
  throw new Error(`not implemented: ${String([path.nodes.length, edges.length])}`);
}
