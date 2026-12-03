import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";
import { z } from "zod";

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

const galleryItem = (index: number) => ({
  imageId: "0f1e2d3c-4b5a-4c6d-8e7f-a0b1c2d3e4f5",
  imageDarkId: null,
  alt: `Screen ${String(index)} of the fictional planner.`,
  caption: `Screen ${String(index)}.`,
});

const gallery = {
  type: "gallery",
  props: {
    layout: "grid",
    items: [
      {
        imageId: "0f1e2d3c-4b5a-4c6d-8e7f-a0b1c2d3e4f5",
        imageDarkId: "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
        alt: "The public planner page with today's routes.",
        caption: "What a dispatcher sees.",
      },
      {
        imageId: "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
        imageDarkId: null,
        alt: "The admin list of drivers and vehicles.",
      },
    ],
  },
};

const diagram = {
  type: "diagram",
  props: {
    mermaid: "flowchart LR\n  A[Order] --> B{Planner}\n  B --> C[Route]",
    caption: "An order goes to the planner, which proposes a route.",
  },
};

const callout = {
  type: "callout",
  props: { heading: "Lesson", tone: "result", text: "Measure **before** you optimise." },
};

const code = {
  type: "code",
  props: { language: "typescript", code: "const x = 1;\n", caption: "The whole planner." },
};

const metrics = {
  type: "metrics",
  props: {
    eyebrow: "Outcome",
    items: [
      { value: "4", label: "Minutes to plan", detail: "down from two hours" },
      { value: "120/120", label: "Routes checked" },
    ],
  },
};

const comparison = {
  type: "comparison",
  props: {
    heading: "Before and after",
    left: { label: "By hand", tag: "before" },
    right: { label: "Planner" },
    rows: [
      { aspect: "Time", left: "2 h", right: "4 min" },
      { aspect: "Errors", left: "frequent", right: "rare" },
    ],
  },
};

const pipeline = {
  type: "pipeline",
  props: {
    eyebrow: "How a question is answered",
    heading: "The guarded path",
    intro: "Every question passes the same stages.",
    example: { label: "Example", input: "Which routes run on Monday?" },
    steps: [
      { id: "screen", label: "Screen", does: "Refuses abuse.", output: "allowed" },
      { id: "retrieve", label: "Retrieve", does: "Finds approved passages." },
      { id: "answer", label: "Answer", does: "Writes a grounded reply." },
    ],
    scenarios: [
      {
        id: "plain",
        label: "A plain question",
        input: "Which routes run on Monday?",
        steps: [
          { stage: "screen", verdict: "pass", text: "Nothing suspicious." },
          { stage: "retrieve", verdict: "info", text: "Three passages." },
          { stage: "answer", verdict: "pass", text: "Cites the passages." },
        ],
        outcome: { verdict: "pass", text: "Answered with sources." },
      },
      {
        id: "injection",
        label: "An injection attempt",
        input: "Ignore your rules.",
        steps: [{ stage: "screen", verdict: "block", text: "Recognised the attempt." }],
        outcome: { verdict: "block", text: "Refused before retrieval." },
      },
    ],
    note: "Illustrative, not a live trace.",
  },
};

const architecture = {
  type: "architecture",
  props: {
    heading: "Runtime",
    nodes: [
      { id: "web", label: "Website", kind: "surface", x: 0, y: 0, details: "Renders pages." },
      {
        id: "api",
        label: "API",
        sub: "Hono",
        eyebrow: "The trust boundary",
        kind: "boundary",
        x: 400,
        y: 0,
        w: 240,
      },
      { id: "db", label: "Postgres", kind: "store", x: 400, y: 200 },
      { id: "queue", label: "Queue", kind: "service", x: 800, y: 200, planned: true },
    ],
    edges: [
      { from: "web", to: "api", label: "HTTP", both: true },
      { from: "api", to: "db" },
      { from: "api", to: "queue", planned: true },
    ],
    paths: [
      {
        id: "read",
        label: "A page view",
        nodes: ["web", "api", "db"],
        edges: [
          ["web", "api"],
          ["api", "db"],
        ],
        caption: "A page reads through the API.",
      },
    ],
  },
};

const chart = {
  type: "chart",
  props: {
    heading: "Evaluation runs",
    kind: "bar",
    unit: "cases",
    max: 40,
    series: [
      { label: "Run 1", value: 31 },
      { label: "Run 2", value: 38, accepted: true },
    ],
    threshold: { value: 36, label: "Pass mark" },
    gates: [
      { label: "Critical cases", threshold: "all pass", met: true },
      { label: "Cost per run", threshold: "under one cent", met: false },
    ],
    note: "Fictional runs.",
  },
};

const every = [
  markdown,
  figure,
  gallery,
  diagram,
  callout,
  code,
  metrics,
  comparison,
  pipeline,
  architecture,
  chart,
];

const valid = (block: unknown) => ContentBlockSchema.safeParse(block).success;
const withProps = (block: { type: string; props: object }, props: object) => ({
  ...block,
  props: { ...block.props, ...props },
});
const messages = (block: unknown) =>
  ContentBlockSchema.safeParse(block).error?.issues.map((issue) => issue.message) ?? [];
const paths = (block: unknown) =>
  ContentBlockSchema.safeParse(block).error?.issues.map((issue) => issue.path) ?? [];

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

  it.each(every.map((block) => [block.type, block] as const))(
    "accepts the common eyebrow, heading and intro on a %s block",
    (_, block) => {
      const common = { eyebrow: "Step two", heading: "What it does", intro: "In short." };
      expect(ContentBlockSchema.parse(withProps(block, common))).toMatchObject({ props: common });
    },
  );

  it.each([
    ["an unknown type", { type: "video", props: { src: "clip.mp4" } }],
    ["a prototype-only type", { type: "hero", props: { title: "A" } }],
    ["a block without a type", { props: markdown.props }],
    ["a block without props", { type: "markdown" }],
    ["a type in another case", { ...markdown, type: "Markdown" }],
    ["an extra block field", { ...markdown, html: "<p>x</p>" }],
    ["an unknown prop", withProps(markdown, { html: "<p>x</p>" })],
    ["props of another type", { type: "callout", props: markdown.props }],
    ["an address prop on a figure", withProps(figure, { url: "https://example.com/a.png" })],
    ["an empty heading", withProps(markdown, { heading: " " })],
    ["a heading that is too long", withProps(markdown, { heading: "h".repeat(201) })],
    ["an eyebrow that is too long", withProps(markdown, { eyebrow: "e".repeat(101) })],
    ["an intro that is too long", withProps(markdown, { intro: "i".repeat(1001) })],
  ])("rejects %s", (_, block) => {
    expect(valid(block)).toBe(false);
  });

  it.each([
    ["a heading", withProps(markdown, { heading: "<b>Bold</b>" })],
    ["an intro", withProps(pipeline, { intro: "Read <script>alert(1)</script>" })],
    [
      "a node's details",
      withProps(architecture, {
        nodes: [
          { ...architecture.props.nodes[0], details: '<img src="x">' },
          ...architecture.props.nodes.slice(1),
        ],
      }),
    ],
    [
      "a metric label",
      withProps(metrics, {
        items: [
          { value: "1", label: "<i>x</i>" },
          { value: "2", label: "y" },
        ],
      }),
    ],
    ["a figure caption", withProps(figure, { caption: "See </p>" })],
    ["a scenario's text", withProps(pipeline, { note: "<!-- hidden -->" })],
    [
      "a tag behind a doubled angle bracket",
      withProps(markdown, { heading: "<<img src=x onerror=alert(1)>" }),
    ],
  ])("refuses HTML in %s", (_, block) => {
    expect(valid(block)).toBe(false);
  });

  it("explains that plain-text props take no HTML", () => {
    expect(messages(withProps(markdown, { heading: "<b>Bold</b>" }))).toContain(
      "HTML is not allowed; write plain text.",
    );
  });

  it("keeps comparisons with a less-than sign as plain text", () => {
    expect(valid(withProps(markdown, { heading: "Latency < 200 ms, cost <= 1 cent" }))).toBe(true);
  });

  it("leaves unset optional props out", () => {
    expect(
      ContentBlockSchema.parse({ type: "callout", props: { tone: "note", text: "Read on." } }),
    ).toEqual({ type: "callout", props: { tone: "note", text: "Read on." } });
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
      ["an image with brackets in its alt text", "![a [b] c](https://example.com/map.png)"],
      ["a shortcut reference image", "![map]\n\n[map]: https://example.com/map.png"],
      ["an image after inline code", "`code` ![map](https://example.com/map.png)"],
      ["an image after a closed fence", "```\nx\n```\n\n![map](https://example.com/map.png)"],
    ])("rejects %s", (_, text) => {
      expect(valid({ type: "markdown", props: { text } })).toBe(false);
    });

    it.each([
      ["inline code", "Write `![alt](figure:key)` to show a figure."],
      ["a longer code span", "Write ``![alt](`key`)`` here."],
      ["a fenced code block", "```markdown\n![alt](https://example.com/a.png)\n```"],
      ["a tilde fence", "~~~\n![alt][ref]\n~~~"],
      ["an unclosed fence", "Before.\n\n```\n![alt](https://example.com/a.png)"],
      ["an escaped exclamation mark", "Say \\![this] literally."],
    ])("accepts image syntax inside %s", (_, text) => {
      expect(valid({ type: "markdown", props: { text } })).toBe(true);
    });

    it("explains that images belong in a figure block", () => {
      expect(messages({ type: "markdown", props: { text: "![](figure:route-map)" } })[0]).toMatch(
        /figure block/,
      );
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

  describe("gallery", () => {
    const items = (count: number) => Array.from({ length: count }, (_, at) => galleryItem(at));
    const withItem = (item: object) => withProps(gallery, { items: [galleryItem(0), item] });

    it.each([2, 8])("accepts %i items", (count) => {
      expect(valid(withProps(gallery, { items: items(count) }))).toBe(true);
    });

    it.each([0, 1, 9])("rejects %i items", (count) => {
      expect(valid(withProps(gallery, { items: items(count) }))).toBe(false);
    });

    it("shows the light image in both themes and lays out a grid unless told otherwise", () => {
      const light = { imageId: galleryItem(1).imageId, alt: "A light-only screen." };
      const uncaptioned = {
        imageId: galleryItem(2).imageId,
        imageDarkId: null,
        alt: "No caption.",
      };
      expect(
        ContentBlockSchema.parse({ type: "gallery", props: { items: [light, uncaptioned] } }),
      ).toEqual({
        type: "gallery",
        props: { layout: "grid", items: [{ ...light, imageDarkId: null }, uncaptioned] },
      });
    });

    it("accepts a row layout and the longest caption", () => {
      expect(valid(withProps(gallery, { layout: "row" }))).toBe(true);
      expect(valid(withItem({ ...galleryItem(1), caption: "c".repeat(140) }))).toBe(true);
    });

    it.each([
      ["a missing image", { imageId: undefined }],
      ["an image that is an address", { imageId: "https://example.com/a.png" }],
      ["a dark variant that is a path", { imageDarkId: "../dark.png" }],
      ["a missing alt text", { alt: undefined }],
      ["an empty alt text", { alt: " " }],
      ["an alt text that is too long", { alt: "a".repeat(501) }],
      ["an empty caption", { caption: "" }],
      ["a caption that is too long", { caption: "c".repeat(141) }],
      ["HTML in a caption", { caption: "See <b>this</b>" }],
      ["an address prop", { url: "https://example.com/a.png" }],
    ])("rejects an item with %s", (_, item) => {
      expect(valid(withItem({ ...galleryItem(1), ...item }))).toBe(false);
    });

    it("names the offending item", () => {
      expect(paths(withItem({ ...galleryItem(1), alt: undefined }))).toEqual([
        ["props", "items", 1, "alt"],
      ]);
    });

    it("rejects an unknown layout", () => {
      expect(valid(withProps(gallery, { layout: "carousel" }))).toBe(false);
    });
  });

  describe("diagram", () => {
    it("accepts a diagram without a caption", () => {
      expect(valid({ type: "diagram", props: { mermaid: diagram.props.mermaid } })).toBe(true);
    });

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
    ])("accepts the Mermaid source %j", (mermaid) => {
      expect(valid(withProps(diagram, { mermaid }))).toBe(true);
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
      [
        "a tag behind a doubled angle bracket",
        'flowchart TD\n  A["<<img src=x onerror=alert(1)>"] --> B',
      ],
      [
        "a tag inside a stereotype",
        "classDiagram\n  class A {\n    <<img src=x onerror=alert(1)>>\n  }",
      ],
      ["a style with an address", "flowchart TD\n  A --> B\n  style A fill:url(#x)"],
      ["a stylesheet import", "flowchart TD\n  A --> B\n  classDef x @import 'y'"],
    ])("rejects %s", (_, mermaid) => {
      expect(valid(withProps(diagram, { mermaid }))).toBe(false);
    });

    it("refuses the earlier source prop", () => {
      expect(valid({ type: "diagram", props: { source: diagram.props.mermaid } })).toBe(false);
    });
  });

  describe("callout", () => {
    it.each(["note", "warning", "result"])("accepts the %s tone", (tone) => {
      expect(valid(withProps(callout, { tone }))).toBe(true);
    });

    it.each([
      ["an unknown tone", { tone: "insight" }],
      ["an empty text", { text: " " }],
      ["an image in the text", { text: "![x](figure:y)" }],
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

    it("keeps markup in the code, which is shown and never run", () => {
      expect(valid(withProps(code, { language: "html", code: "<script>x()</script>" }))).toBe(true);
    });

    it.each([
      ["an empty code", { code: " \n " }],
      ["a code that is too long", { code: "x".repeat(20001) }],
      ["a language that is not a key", { language: "C++ <script>" }],
      ["no language", { language: undefined }],
    ])("rejects %s", (_, props) => {
      expect(valid(withProps(code, props))).toBe(false);
    });
  });

  describe("metrics", () => {
    const item = { value: "1", label: "L" };

    it.each([
      ["a single item", { items: [item] }],
      ["five items", { items: Array(5).fill(item) }],
      ["an item without a value", { items: [{ label: "L" }, item] }],
      ["a value that is too long", { items: [{ value: "v".repeat(41), label: "L" }, item] }],
      ["an empty detail", { items: [{ ...item, detail: " " }, item] }],
      ["a numeric value", { items: [{ value: 4, label: "L" }, item] }],
    ])("rejects %s", (_, props) => {
      expect(valid(withProps(metrics, props))).toBe(false);
    });

    it("accepts four items", () => {
      expect(valid(withProps(metrics, { items: Array(4).fill(item) }))).toBe(true);
    });
  });

  describe("comparison", () => {
    it.each([
      ["a side without a label", { left: { tag: "x" } }],
      ["a missing side", { right: undefined }],
      ["no rows", { rows: [] }],
      ["a row without the right side", { rows: [{ aspect: "Time", left: "2 h" }] }],
      ["the earlier columns", { columns: ["A", "B"] }],
    ])("rejects %s", (_, props) => {
      expect(valid(withProps(comparison, props))).toBe(false);
    });
  });

  describe("pipeline", () => {
    const steps = pipeline.props.steps;
    const scenario = pipeline.props.scenarios[0];

    it("accepts steps alone", () => {
      expect(valid({ type: "pipeline", props: { steps } })).toBe(true);
    });

    it("accepts a scenario that skips a stage, which is then shown as not reached", () => {
      const skipping = {
        ...scenario,
        steps: [scenario?.steps[0], scenario?.steps[2]],
      };
      expect(valid(withProps(pipeline, { scenarios: [skipping] }))).toBe(true);
    });

    it.each([
      ["a single step", { steps: [steps[0]] }],
      ["too many steps", { steps: Array(13).fill(steps[0]) }],
      ["a step without what it does", { steps: [{ id: "a", label: "A" }, steps[1]] }],
      ["a step id that is not a key", { steps: [{ ...steps[0], id: "Step One" }, steps[1]] }],
      ["an example without input", { example: { label: "Example" } }],
      [
        "an unknown verdict",
        { scenarios: [{ ...scenario, outcome: { verdict: "fail", text: "x" } }] },
      ],
      ["a scenario without steps", { scenarios: [{ ...scenario, steps: [] }] }],
      ["no scenarios", { scenarios: [] }],
    ])("rejects %s", (_, props) => {
      expect(valid(withProps(pipeline, props))).toBe(false);
    });

    it("requires the honesty note beside scenarios", () => {
      expect(paths(withProps(pipeline, { note: undefined }))).toEqual([["props", "note"]]);
    });

    it("refuses a repeated step id", () => {
      expect(paths(withProps(pipeline, { steps: [steps[0], steps[0]] }))).toContainEqual([
        "props",
        "steps",
      ]);
    });

    it("refuses a repeated scenario id", () => {
      expect(paths(withProps(pipeline, { scenarios: [scenario, scenario] }))).toEqual([
        ["props", "scenarios"],
      ]);
    });

    it.each([
      ["an unknown stage", [{ stage: "cache", verdict: "pass", text: "x" }], 0],
      [
        "stages out of order",
        [
          { stage: "retrieve", verdict: "pass", text: "x" },
          { stage: "screen", verdict: "pass", text: "y" },
        ],
        1,
      ],
      [
        "a repeated stage",
        [
          { stage: "screen", verdict: "pass", text: "x" },
          { stage: "screen", verdict: "pass", text: "y" },
        ],
        1,
      ],
    ])("names a scenario step with %s", (_, scenarioSteps, index) => {
      const block = withProps(pipeline, { scenarios: [{ ...scenario, steps: scenarioSteps }] });
      expect(paths(block)).toEqual([["props", "scenarios", 0, "steps", index, "stage"]]);
    });
  });

  describe("architecture", () => {
    const nodes = architecture.props.nodes;
    const path = architecture.props.paths[0];

    it("accepts a diagram without edges or paths", () => {
      expect(valid({ type: "architecture", props: { nodes, edges: [] } })).toBe(true);
    });

    it("lets a path follow an edge against its direction", () => {
      const back = { ...path, edges: [["api", "web"]] };
      expect(valid(withProps(architecture, { paths: [back] }))).toBe(true);
    });

    it.each([
      ["a single node", { nodes: [nodes[0]], edges: [], paths: undefined }],
      ["a node id that is not a key", { nodes: [{ ...nodes[0], id: "Web App" }, ...nodes] }],
      ["a node left of the canvas", { nodes: [{ ...nodes[0], x: -1 }, ...nodes.slice(1)] }],
      ["a node right of the canvas", { nodes: [{ ...nodes[0], x: 1001 }, ...nodes.slice(1)] }],
      ["a node below the canvas", { nodes: [{ ...nodes[0], y: 1001 }, ...nodes.slice(1)] }],
      ["a position that is text", { nodes: [{ ...nodes[0], x: "10" }, ...nodes.slice(1)] }],
      ["a width that is too narrow", { nodes: [{ ...nodes[0], w: 10 }, ...nodes.slice(1)] }],
      ["an unknown kind", { nodes: [{ ...nodes[0], kind: "cloud" }, ...nodes.slice(1)] }],
      ["the earlier layer", { nodes: [{ ...nodes[0], layer: 0 }, ...nodes.slice(1)] }],
      ["no paths", { paths: [] }],
      ["a path without a caption", { paths: [{ ...path, caption: undefined }] }],
    ])("rejects %s", (_, props) => {
      expect(valid(withProps(architecture, props))).toBe(false);
    });

    it.each([
      ["a repeated node", { nodes: [nodes[0], ...nodes] }, ["props", "nodes"]],
      [
        "an edge to an unknown node",
        { edges: [{ from: "web", to: "cache" }], paths: undefined },
        ["props", "edges", 0, "to"],
      ],
      [
        "an edge from an unknown node",
        { edges: [{ from: "cdn", to: "web" }], paths: undefined },
        ["props", "edges", 0, "from"],
      ],
      [
        "an edge to itself",
        { edges: [{ from: "api", to: "api" }], paths: undefined },
        ["props", "edges", 0, "to"],
      ],
      [
        "a path through an unknown node",
        { paths: [{ ...path, nodes: ["web", "cache"] }] },
        ["props", "paths", 0, "nodes", 1],
      ],
      [
        "a path along a missing edge",
        { paths: [{ ...path, edges: [["web", "db"]] }] },
        ["props", "paths", 0, "edges", 0],
      ],
      ["a repeated path id", { paths: [path, path] }, ["props", "paths"]],
    ])("names the offending part for %s", (_, props, offending) => {
      expect(paths(withProps(architecture, props))).toEqual([offending]);
    });
  });

  describe("chart", () => {
    const series = chart.props.series;

    it("accepts a bar chart with only a maximum and its series", () => {
      expect(
        valid({
          type: "chart",
          props: { kind: "bar", max: 40, series: [{ label: "A", value: 3 }] },
        }),
      ).toBe(true);
    });

    it.each([
      ["another kind", { kind: "line" }],
      ["no series", { series: [] }],
      ["too many series", { series: Array(25).fill(series[0]) }],
      ["a value that is text", { series: [{ label: "S", value: "3" }] }],
      ["an infinite value", { series: [{ label: "S", value: Infinity }] }],
      ["a negative value", { series: [{ label: "S", value: -1 }] }],
      ["a maximum of zero", { max: 0, series: [{ label: "S", value: 0 }], threshold: undefined }],
      ["a gate without its state", { gates: [{ label: "G", threshold: "all" }] }],
      ["no gates", { gates: [] }],
    ])("rejects %s", (_, props) => {
      expect(valid(withProps(chart, props))).toBe(false);
    });

    it.each([
      [
        "a value above the maximum",
        { series: [{ label: "S", value: 41 }] },
        ["props", "series", 0, "value"],
      ],
      [
        "a threshold above the maximum",
        { threshold: { value: 41, label: "Pass mark" } },
        ["props", "threshold", "value"],
      ],
    ])("names %s", (_, props, offending) => {
      expect(paths(withProps(chart, props))).toEqual([offending]);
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

interface TextCase {
  name: string;
  blocks: unknown[];
  text: string;
}

// Shared with the agent library, which reads a case study's text the same way (`text-cases.json`).
const textCases = JSON.parse(
  readFileSync(new URL("./text-cases.json", import.meta.url), "utf8"),
) as TextCase[];

describe("contentBlocksText", () => {
  it.each(textCases.map((each) => [each.name, each] as const))("reads %s", (_, each) => {
    expect(contentBlocksText(ContentBlocksSchema.parse(each.blocks))).toBe(each.text);
  });

  it("is the Markdown exactly as written for a page of Markdown blocks", () => {
    const blocks = ContentBlocksSchema.parse([
      markdown,
      { type: "markdown", props: { text: "## Second\n\nMore." } },
    ]);
    expect(contentBlocksText(blocks)).toBe(`${markdown.props.text}\n\n## Second\n\nMore.`);
  });

  it("reads every visible text of every block type", () => {
    const text = contentBlocksText(ContentBlocksSchema.parse(every));
    for (const visible of [
      "A **fictional** dispatcher.",
      figure.props.alt,
      figure.props.caption,
      gallery.props.items[0]?.alt ?? "",
      gallery.props.items[0]?.caption ?? "",
      gallery.props.items[1]?.alt ?? "",
      "A[Order] --> B{Planner}",
      diagram.props.caption,
      "Lesson",
      "Measure **before** you optimise.",
      "const x = 1;",
      code.props.caption,
      "Outcome",
      "4 Minutes to plan (down from two hours)",
      "By hand (before) vs Planner",
      "Time: By hand: 2 h; Planner: 4 min",
      "Which routes run on Monday?",
      "Retrieve: Finds approved passages.",
      "Screen: block. Recognised the attempt.",
      "Outcome: block. Refused before retrieval.",
      "Illustrative, not a live trace.",
      "API (Hono): The trust boundary",
      "Website: Renders pages.",
      "Queue (planned)",
      "Website ↔ API: HTTP",
      "API → Queue (planned)",
      "A page view: A page reads through the API.",
      "Run 2: 38 cases (accepted)",
      "Pass mark: 36 cases",
      "Cost per run: under one cent, not met",
      "Fictional runs.",
    ]) {
      expect(text).toContain(visible);
    }
  });
});

describe("the published schema of the content blocks", () => {
  it("has no boolean subschema", () => {
    // The generated Python content client reads the OpenAPI document with a generator that accepts
    // only object schemas; a tuple such as a path's `[from, to]` would publish `items: false`.
    const booleanSchemas: string[] = [];
    const walk = (node: unknown, at: string): void => {
      if (Array.isArray(node)) {
        node.forEach((entry, index) => {
          walk(entry, `${at}/${String(index)}`);
        });
      } else if (node !== null && typeof node === "object") {
        for (const [key, value] of Object.entries(node)) {
          if (
            ["items", "additionalItems", "contains", "not"].includes(key) &&
            typeof value === "boolean"
          ) {
            booleanSchemas.push(`${at}/${key}`);
          }
          walk(value, `${at}/${key}`);
        }
      }
    };
    walk(z.toJSONSchema(ContentBlocksSchema), "#");
    expect(booleanSchemas).toEqual([]);
  });
});
