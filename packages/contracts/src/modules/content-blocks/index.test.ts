import { describe, expect, it } from "vitest";

import {
  ContentBlockSchema,
  ContentBlocksSchema,
  contentBlockTypes,
  contentBlocksMaxCount,
  contentBlocksMaxLength,
  contentBlocksText,
} from "./index.js";

const markdown = { type: "markdown", props: { text: "## Context\n\nA **fictional** dispatcher." } };

const figure = {
  type: "figure",
  props: {
    imageId: "0f1e2d3c-4b5a-4c6d-8e7f-a0b1c2d3e4f5",
    imageDarkId: "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
    alt: "A fictional map with three planned delivery routes.",
    caption: "Routes the fictional planner proposed for one morning.",
  },
};

const diagram = {
  type: "diagram",
  props: {
    source: "flowchart LR\n  A[Order] --> B{Planner}\n  B --> C[Route]",
    description: "An order goes to the planner, which proposes a route.",
    caption: "The planning flow.",
  },
};

const metrics = {
  type: "metrics",
  props: {
    title: "Outcome",
    items: [
      { label: "Planning time", value: "4 min", note: "down from two hours" },
      { label: "Routes per day", value: "120", note: null },
    ],
  },
};

const pipeline = {
  type: "pipeline",
  props: {
    title: "Ingest",
    steps: [
      { label: "Fetch", description: "Read the orders." },
      { label: "Embed", description: null },
      { label: "Store", description: "Write the vectors." },
    ],
  },
};

const architecture = {
  type: "architecture",
  props: {
    title: "Runtime",
    nodes: [
      { id: "web", label: "Website", layer: 0, description: "Renders pages." },
      { id: "api", label: "API", layer: 1, description: null },
      { id: "db", label: "Postgres", layer: 2, description: null },
    ],
    edges: [
      { from: "web", to: "api", label: "HTTP" },
      { from: "api", to: "db", label: null },
    ],
  },
};

const chart = {
  type: "chart",
  props: {
    title: "Latency",
    kind: "bar",
    xAxis: { label: "Month", categories: ["Jan", "Feb", "Mar"] },
    yAxis: { label: "Latency", unit: "ms" },
    series: [
      { name: "Before", values: [420, 410, null] },
      { name: "After", values: [120, 95.5, 90] },
    ],
    caption: null,
  },
};

const comparison = {
  type: "comparison",
  props: {
    title: "Options",
    columns: ["Manual", "Planner"],
    rows: [
      { label: "Time", cells: ["2 h", "4 min"] },
      { label: "Errors", cells: ["frequent", "rare"] },
    ],
    caption: "A fictional comparison.",
  },
};

const callout = {
  type: "callout",
  props: { tone: "insight", title: "Lesson", text: "Measure **before** you optimise." },
};

const code = {
  type: "code",
  props: { language: "typescript", code: "const x = 1;\n", caption: null },
};

const every = [
  markdown,
  figure,
  diagram,
  metrics,
  pipeline,
  architecture,
  chart,
  comparison,
  callout,
  code,
];

const valid = (block: unknown) => ContentBlockSchema.safeParse(block).success;
const withProps = (block: { type: string; props: object }, props: object) => ({
  ...block,
  props: { ...block.props, ...props },
});

describe("ContentBlockSchema", () => {
  it("names every block type once", () => {
    expect([...contentBlockTypes].sort()).toEqual(every.map((block) => block.type).sort());
  });

  it.each(every.map((block) => [block.type, block] as const))(
    "accepts a %s block as written",
    (_, block) => {
      expect(ContentBlockSchema.parse(block)).toEqual(block);
    },
  );

  it.each([
    ["an unknown type", { type: "video", props: { src: "clip.mp4" } }],
    ["a block without a type", { props: markdown.props }],
    ["a block without props", { type: "markdown" }],
    ["a type in another case", { ...markdown, type: "Markdown" }],
    ["an extra block field", { ...markdown, html: "<p>x</p>" }],
    ["an unknown prop", withProps(markdown, { html: "<p>x</p>" })],
    ["props of another type", { type: "callout", props: markdown.props }],
    ["an address prop on a figure", withProps(figure, { url: "https://example.com/a.png" })],
  ])("rejects %s", (_, block) => {
    expect(valid(block)).toBe(false);
  });

  it("fills unset optional props with null", () => {
    expect(
      ContentBlockSchema.parse({ type: "callout", props: { tone: "note", text: "Read on." } }),
    ).toEqual({ type: "callout", props: { tone: "note", title: null, text: "Read on." } });
    expect(
      ContentBlockSchema.parse({
        type: "figure",
        props: { imageId: figure.props.imageId, alt: "A map.", caption: "Routes." },
      }),
    ).toMatchObject({ props: { imageDarkId: null } });
  });

  it("trims texts", () => {
    expect(ContentBlockSchema.parse({ type: "markdown", props: { text: "\n Body \n" } })).toEqual({
      type: "markdown",
      props: { text: "Body" },
    });
  });

  describe("markdown", () => {
    it("keeps inline HTML and links as text, without rendering them", () => {
      const text = "<b>bold</b> and [a link](https://example.com)";
      expect(valid({ type: "markdown", props: { text } })).toBe(true);
    });

    it("accepts the longest text", () => {
      expect(valid({ type: "markdown", props: { text: "b".repeat(50000) } })).toBe(true);
    });

    it.each([
      ["an empty text", ""],
      ["a text that is too long", "b".repeat(50001)],
      ["an outside image", "See ![map](https://example.com/map.png)."],
      ["a figure reference", "![](figure:route-map)"],
      ["a reference-style image", "![map][1]\n\n[1]: https://example.com/map.png"],
    ])("rejects %s", (_, text) => {
      expect(valid({ type: "markdown", props: { text } })).toBe(false);
    });

    it("explains that images belong in a figure block", () => {
      const result = ContentBlockSchema.safeParse({
        type: "markdown",
        props: { text: "![](figure:route-map)" },
      });
      expect(result.error?.issues[0]?.message).toMatch(/figure block/);
    });
  });

  describe("figure", () => {
    it.each([
      ["a missing image", { imageId: undefined }],
      ["an image that is an address", { imageId: "https://example.com/a.png" }],
      ["a dark variant that is a path", { imageDarkId: "../dark.png" }],
      ["an empty alt text", { alt: " " }],
      ["an alt text that is too long", { alt: "a".repeat(501) }],
      ["an empty caption", { caption: "" }],
      ["a caption that is too long", { caption: "c".repeat(1001) }],
    ])("rejects %s", (_, props) => {
      expect(valid(withProps(figure, props))).toBe(false);
    });
  });

  describe("diagram", () => {
    it.each([
      "graph TD\n  A --> B",
      "sequenceDiagram\n  Alice->>Bob: Hello",
      "classDiagram\n  class Planner {\n    <<interface>>\n  }",
      "stateDiagram-v2\n  [*] --> Idle",
      "erDiagram\n  ORDER ||--o{ LINE : contains",
      "%% A comment first\nflowchart TD\n  A --> B",
      "timeline\n  2024 : Start",
      "gantt\n  title Plan\n  section A\n  Task :a1, 2024-01-01, 3d",
      'pie\n  "A" : 40\n  "B" : 60',
      "mindmap\n  root((Planner))",
      "quadrantChart\n  title Effort",
      "gitGraph\n  commit",
      "journey\n  title Day",
      "flowchart LR\n  A -- a < b --> B\n  classDef hot fill:#f96,stroke:#333",
    ])("accepts the Mermaid source %j", (source) => {
      expect(valid(withProps(diagram, { source }))).toBe(true);
    });

    it.each([
      ["an empty source", ""],
      ["a source that is too long", `flowchart TD\n${"  A --> B\n".repeat(1200)}`],
      ["an unknown diagram type", "sankey-beta\n  A,B,10"],
      ["prose instead of a diagram", "Here is my diagram:\nflowchart TD"],
      ["front matter configuration", "---\nconfig:\n  theme: dark\n---\nflowchart TD\n  A --> B"],
      ["an init directive", "%%{init: {'securityLevel': 'loose'}}%%\nflowchart TD\n  A --> B"],
      ["a later directive", "flowchart TD\n  %%{ init: {} }%%\n  A --> B"],
      ["a click interaction", 'flowchart TD\n  A --> B\n  click A href "https://example.com"'],
      ["a callback", "flowchart TD\n  A --> B\n  click A call alert()"],
      ["a script address", "flowchart TD\n  A[javascript:alert(1)] --> B"],
      ["an outside address", 'flowchart TD\n  A["https://example.com/x.png"] --> B'],
      ["a protocol-relative address", 'flowchart TD\n  A["//example.com/x.png"] --> B'],
      ["node metadata", 'flowchart TD\n  A@{ img: "x.png" } --> B'],
      ["an HTML label", 'flowchart TD\n  A["<img src=x onerror=alert(1)>"] --> B'],
      ["a closing HTML tag", 'flowchart TD\n  A["x</b>"] --> B'],
      ["a style with an address", "flowchart TD\n  A --> B\n  style A fill:url(#x)"],
      ["a stylesheet import", "flowchart TD\n  A --> B\n  classDef x @import 'y'"],
    ])("rejects %s", (_, source) => {
      expect(valid(withProps(diagram, { source }))).toBe(false);
    });

    it("requires a text alternative", () => {
      expect(valid(withProps(diagram, { description: undefined }))).toBe(false);
      expect(valid(withProps(diagram, { description: " " }))).toBe(false);
    });
  });

  describe("metrics", () => {
    it.each([
      ["no items", { items: [] }],
      ["too many items", { items: Array(9).fill({ label: "L", value: "1", note: null }) }],
      ["an item without a value", { items: [{ label: "L", note: null }] }],
      ["a value that is too long", { items: [{ label: "L", value: "v".repeat(41) }] }],
    ])("rejects %s", (_, props) => {
      expect(valid(withProps(metrics, props))).toBe(false);
    });
  });

  describe("pipeline", () => {
    it.each([
      ["a single step", { steps: [{ label: "Only", description: null }] }],
      ["too many steps", { steps: Array(13).fill({ label: "Step", description: null }) }],
      ["a step without a label", { steps: [{ description: "x" }, { label: "B" }] }],
    ])("rejects %s", (_, props) => {
      expect(valid(withProps(pipeline, props))).toBe(false);
    });
  });

  describe("architecture", () => {
    it("accepts a diagram without edges", () => {
      expect(valid(withProps(architecture, { edges: [] }))).toBe(true);
    });

    it.each([
      ["a single node", { nodes: [architecture.props.nodes[0]], edges: [] }],
      [
        "a repeated node",
        { nodes: [architecture.props.nodes[0], architecture.props.nodes[0]], edges: [] },
      ],
      ["a node id that is not a key", { nodes: [{ id: "Web App", label: "W", layer: 0 }] }],
      [
        "a layer out of range",
        { nodes: [...architecture.props.nodes, { id: "x", label: "X", layer: 6 }] },
      ],
      [
        "a fractional layer",
        { nodes: [...architecture.props.nodes, { id: "x", label: "X", layer: 1.5 }] },
      ],
      ["an edge to an unknown node", { edges: [{ from: "web", to: "cache", label: null }] }],
      ["an edge from an unknown node", { edges: [{ from: "cdn", to: "web", label: null }] }],
      ["an edge to itself", { edges: [{ from: "api", to: "api", label: null }] }],
    ])("rejects %s", (_, props) => {
      expect(valid(withProps(architecture, props))).toBe(false);
    });

    it("names the offending edge", () => {
      const result = ContentBlockSchema.safeParse(
        withProps(architecture, { edges: [{ from: "web", to: "cache", label: null }] }),
      );
      expect(result.error?.issues.map((issue) => issue.path)).toEqual([
        ["props", "edges", 0, "to"],
      ]);
    });
  });

  describe("chart", () => {
    it("accepts a line chart without a unit", () => {
      expect(valid(withProps(chart, { kind: "line", yAxis: { label: "Count", unit: null } }))).toBe(
        true,
      );
    });

    it.each([
      ["an unknown kind", { kind: "pie" }],
      ["no categories", { xAxis: { label: "Month", categories: [] } }],
      ["no series", { series: [] }],
      ["too many series", { series: Array(7).fill({ name: "S", values: [1, 2, 3] }) }],
      ["a series of another length", { series: [{ name: "Short", values: [1, 2] }] }],
      ["a value that is text", { series: [{ name: "S", values: [1, "2", 3] }] }],
      ["an infinite value", { series: [{ name: "S", values: [1, Infinity, 3] }] }],
    ])("rejects %s", (_, props) => {
      expect(valid(withProps(chart, props))).toBe(false);
    });
  });

  describe("comparison", () => {
    it.each([
      ["a single column", { columns: ["Only"], rows: [{ label: "A", cells: ["x"] }] }],
      ["no rows", { rows: [] }],
      ["a row with a missing cell", { rows: [{ label: "Time", cells: ["2 h"] }] }],
      ["a row with an extra cell", { rows: [{ label: "Time", cells: ["a", "b", "c"] }] }],
    ])("rejects %s", (_, props) => {
      expect(valid(withProps(comparison, props))).toBe(false);
    });
  });

  describe("callout", () => {
    it.each([
      ["an unknown tone", { tone: "danger" }],
      ["an empty text", { text: " " }],
    ])("rejects %s", (_, props) => {
      expect(valid(withProps(callout, props))).toBe(false);
    });
  });

  describe("code", () => {
    it("keeps the code exactly as written", () => {
      const source = "  indented();\n\n";
      expect(ContentBlockSchema.parse(withProps(code, { code: source }))).toMatchObject({
        props: { code: source },
      });
    });

    it.each([
      ["an empty code", { code: " \n " }],
      ["a code that is too long", { code: "x".repeat(20001) }],
      ["a language that is not a key", { language: "C++ <script>" }],
    ])("rejects %s", (_, props) => {
      expect(valid(withProps(code, props))).toBe(false);
    });
  });
});

describe("ContentBlocksSchema", () => {
  it("keeps the blocks in their order", () => {
    expect(ContentBlocksSchema.parse([callout, markdown, figure])).toEqual([
      callout,
      markdown,
      figure,
    ]);
  });

  it("rejects an empty list and too many blocks", () => {
    expect(ContentBlocksSchema.safeParse([]).success).toBe(false);
    expect(
      ContentBlocksSchema.safeParse(Array(contentBlocksMaxCount + 1).fill(markdown)).success,
    ).toBe(false);
    expect(ContentBlocksSchema.safeParse(Array(contentBlocksMaxCount).fill(markdown)).success).toBe(
      true,
    );
  });

  it("caps the blocks' total size, measured as their JSON, so the longest page fits a request", () => {
    const of = (length: number) => {
      // Two Markdown blocks whose JSON is exactly `length` characters long.
      const first = { type: "markdown", props: { text: "€".repeat(30_000) } };
      const rest = JSON.stringify([first, { type: "markdown", props: { text: "" } }]).length;
      return [first, { type: "markdown", props: { text: "€".repeat(length - rest) } }];
    };
    const longest = of(contentBlocksMaxLength);
    expect(JSON.stringify(longest)).toHaveLength(contentBlocksMaxLength);

    expect(ContentBlocksSchema.safeParse(longest).success).toBe(true);
    const result = ContentBlocksSchema.safeParse(of(contentBlocksMaxLength + 1));
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual([]);
    expect(result.error?.issues[0]?.message).toContain(String(contentBlocksMaxLength));
  });

  it("counts every block and the escaping of its text toward the total size", () => {
    const quoted = { type: "markdown", props: { text: '"'.repeat(20_000) } };
    expect(ContentBlocksSchema.safeParse([quoted]).success).toBe(true);
    expect(ContentBlocksSchema.safeParse([quoted, quoted]).success).toBe(false);
  });

  it("names the offending block", () => {
    const result = ContentBlocksSchema.safeParse([markdown, { type: "video", props: {} }]);
    expect(result.error?.issues[0]?.path[0]).toBe(1);
  });
});

describe("contentBlocksText", () => {
  it("is the text of the Markdown blocks in their order, a blank line apart", () => {
    const blocks = ContentBlocksSchema.parse([
      { type: "markdown", props: { text: "First." } },
      figure,
      metrics,
      { type: "markdown", props: { text: "## Second\n\nMore." } },
    ]);
    expect(contentBlocksText(blocks)).toBe("First.\n\n## Second\n\nMore.");
  });

  it("is the Markdown exactly as written for a single Markdown block", () => {
    const blocks = ContentBlocksSchema.parse([markdown]);
    expect(contentBlocksText(blocks)).toBe(markdown.props.text);
  });

  it("is empty when no block is Markdown", () => {
    expect(contentBlocksText(ContentBlocksSchema.parse([callout, figure]))).toBe("");
  });
});
