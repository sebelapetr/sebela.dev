import { describe, expect, it } from "vitest";

import { layoutArchitecture, pathFocus } from "./architecture-layout";

const NODES = [
  { id: "site", label: "Website", x: 100, y: 40 },
  {
    id: "api",
    label: "API",
    sub: "The trust boundary",
    eyebrow: "Boundary",
    x: 100,
    y: 300,
    w: 240,
  },
  { id: "store", label: "Database", x: 600, y: 300 },
];

describe("layoutArchitecture", () => {
  it("keeps each node's place and width and gives it a height for its text", () => {
    const layout = layoutArchitecture(NODES, []);
    const [site, api, store] = layout.nodes;

    expect(site).toMatchObject({ id: "site", x: 100, y: 40, w: 180 });
    expect(api).toMatchObject({ id: "api", x: 100, y: 300, w: 240 });
    expect(store).toMatchObject({ id: "store", x: 600, y: 300 });
    // A node with an eyebrow and a sub line is taller than one with its label alone.
    expect(api?.h).toBeGreaterThan(site?.h ?? Infinity);
  });

  it("gives a long label more lines in a narrow node", () => {
    const short = layoutArchitecture([{ id: "a", label: "API", x: 0, y: 0, w: 120 }], []);
    const long = layoutArchitecture(
      [{ id: "a", label: "The service that answers every public question", x: 0, y: 0, w: 120 }],
      [],
    );

    expect(long.nodes[0]?.h).toBeGreaterThan(short.nodes[0]?.h ?? Infinity);
  });

  it("makes the canvas as tall as its lowest node and a margin", () => {
    const layout = layoutArchitecture(NODES, []);
    const bottom = Math.max(...layout.nodes.map((node) => node.y + node.h));

    expect(layout.height).toBeGreaterThan(bottom);
    expect(layout.height).toBeLessThanOrEqual(bottom + 80);
  });

  it("runs a connection to a node below from the bottom of its start to the top of its end", () => {
    const layout = layoutArchitecture(NODES, [{ from: "site", to: "api" }]);
    const site = layout.nodes[0];
    const api = layout.nodes[1];
    const edge = layout.edges[0];
    if (site === undefined || api === undefined || edge === undefined) throw new Error("missing");

    const startX = site.x + site.w / 2;
    const endX = api.x + api.w / 2;
    expect(edge.d.startsWith(`M ${String(startX)} ${String(site.y + site.h)}`)).toBe(true);
    expect(edge.d.endsWith(`${String(endX)} ${String(api.y)}`)).toBe(true);
    expect(edge.arrowAtStart).toBe(false);
  });

  it("runs a connection to a node beside it from side to side", () => {
    const layout = layoutArchitecture(NODES, [{ from: "store", to: "api", both: true }]);
    const api = layout.nodes[1];
    const store = layout.nodes[2];
    const edge = layout.edges[0];
    if (api === undefined || store === undefined || edge === undefined) throw new Error("missing");

    expect(edge.d.startsWith(`M ${String(store.x)} ${String(store.y + store.h / 2)}`)).toBe(true);
    expect(edge.d.endsWith(`${String(api.x + api.w)} ${String(api.y + api.h / 2)}`)).toBe(true);
    expect(edge.arrowAtStart).toBe(true);
    expect(edge.labelAt.x).toBeGreaterThan(api.x + api.w);
    expect(edge.labelAt.x).toBeLessThan(store.x);
  });
});

describe("pathFocus", () => {
  const EDGES = [
    { from: "site", to: "api" },
    { from: "api", to: "store" },
    { from: "site", to: "store", planned: true },
  ];

  it("lights a path's nodes and the connections it names in either direction", () => {
    const focus = pathFocus(
      {
        nodes: ["site", "api", "store"],
        edges: [
          ["site", "api"],
          ["store", "api"],
        ],
      },
      EDGES,
    );

    expect([...focus.nodes]).toEqual(["site", "api", "store"]);
    expect([...focus.edges].sort()).toEqual([0, 1]);
  });

  it("lights nothing it does not name", () => {
    const focus = pathFocus({ nodes: ["api"], edges: [] }, EDGES);

    expect([...focus.nodes]).toEqual(["api"]);
    expect(focus.edges.size).toBe(0);
  });
});
