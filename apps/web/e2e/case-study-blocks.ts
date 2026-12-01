// The fictional route planner's case study for the browser tests, composed of every block type.
// A seed cannot name uploaded images, so the figure takes the images as arguments: the spec reads
// an organization's logo and its dark variant from the API and stores these blocks before the
// website starts.

export const figure = {
  eyebrow: "The map",
  heading: "Where the trucks go",
  intro: "One fictional month of replayed routes on a single map.",
  alt: "A fictional diagram: a ring around a dot, standing in for the route map.",
  caption: "The replayed routes of one fictional month.",
};

export const diagram = {
  heading: "How a plan is made",
  caption: "From the morning's orders to the drivers' routes.",
  mermaid: [
    "flowchart LR",
    "  orders[Orders] --> planner[Planner]",
    "  planner --> review{Dispatcher review}",
    "  review -->|approved| routes[Routes]",
    "  review -->|changed| planner",
  ].join("\n"),
};

export const pipelineNote = "The scenarios are illustrative, not a trace of a live run.";

export const architecturePaths = {
  plan: {
    label: "A morning plan",
    caption: "The dispatcher asks for a plan; the planner reads the orders and stores the routes.",
  },
};

export function routePlannerBlocks(images: { imageId: string; imageDarkId: string }) {
  return [
    {
      type: "markdown",
      props: {
        text: "## Context\n\nA **fictional** dispatch team with one spreadsheet.",
      },
    },
    { type: "figure", props: { ...images, ...figure } },
    {
      type: "metrics",
      props: {
        heading: "What changed",
        items: [
          { value: "4", label: "Minutes to plan", detail: "down from two hours" },
          { value: "−38 %", label: "Empty kilometres" },
          { value: "120/120", label: "Routes replayed" },
          { value: "0", label: "Missed deliveries", detail: "in the first month" },
        ],
      },
    },
    {
      type: "comparison",
      props: {
        heading: "Before and after",
        left: { label: "By hand", tag: "before" },
        right: { label: "Planner", tag: "after" },
        rows: [
          { aspect: "Time", left: "Two hours each morning", right: "Four minutes" },
          { aspect: "Checks", left: "One person's memory", right: "A replay of last month" },
        ],
      },
    },
    {
      type: "pipeline",
      props: {
        eyebrow: "Step by step",
        heading: "From an order to a route",
        steps: [
          { id: "check", label: "Check the address", does: "Looks the address up on the map." },
          { id: "group", label: "Group the stops", does: "Puts nearby stops together." },
          {
            id: "route",
            label: "Order the route",
            does: "Finds a short order for each group.",
            output: "A route per driver",
          },
          { id: "review", label: "Review", does: "The dispatcher approves or changes it." },
        ],
        example: { label: "Example", input: "Twelve parcels for the north of a fictional town." },
        scenarios: [
          {
            id: "normal",
            label: "A normal morning",
            input: "Forty orders, all on the map.",
            steps: [
              { stage: "check", verdict: "pass", text: "Every address was found." },
              { stage: "group", verdict: "pass", text: "Six groups." },
              { stage: "route", verdict: "info", text: "Six routes, the longest 41 km." },
              { stage: "review", verdict: "pass", text: "Approved without changes." },
            ],
            outcome: { verdict: "pass", text: "The drivers had their routes by eight." },
          },
          {
            id: "unknown",
            label: "An address off the map",
            input: "One order names a street the map does not know.",
            steps: [{ stage: "check", verdict: "block", text: "The street was not found." }],
            outcome: { verdict: "block", text: "The order went back to the customer desk." },
          },
        ],
        note: pipelineNote,
      },
    },
    {
      type: "pipeline",
      props: {
        heading: "Recognition tiers",
        intro: "An address is matched by the cheapest tier that recognises it.",
        steps: [
          { id: "exact", label: "Exact match", does: "The address is already known." },
          { id: "fuzzy", label: "Close match", does: "A spelling close to a known address." },
          { id: "manual", label: "By hand", does: "A dispatcher places the pin." },
        ],
      },
    },
    {
      type: "architecture",
      props: {
        heading: "The parts",
        nodes: [
          {
            id: "dispatch",
            label: "Dispatch screen",
            sub: "Browser",
            kind: "surface",
            x: 20,
            y: 40,
            w: 220,
          },
          {
            id: "api",
            label: "Planning API",
            sub: "HTTP",
            eyebrow: "Boundary",
            kind: "boundary",
            x: 380,
            y: 40,
            w: 240,
            details: "Checks who asks and hands the orders to the planner.",
          },
          {
            id: "planner",
            label: "Planner",
            sub: "Worker",
            kind: "service",
            x: 380,
            y: 260,
            w: 240,
            details: "Groups the stops and orders each route.",
          },
          { id: "store", label: "Routes", sub: "Database", kind: "store", x: 760, y: 260, w: 220 },
          {
            id: "tracking",
            label: "Live tracking",
            kind: "service",
            x: 760,
            y: 40,
            w: 220,
            planned: true,
          },
        ],
        edges: [
          { from: "dispatch", to: "api", label: "plan" },
          { from: "api", to: "planner", label: "orders" },
          { from: "planner", to: "store", label: "routes", both: true },
          { from: "api", to: "tracking", label: "positions", planned: true },
        ],
        paths: [
          {
            id: "plan",
            ...architecturePaths.plan,
            nodes: ["dispatch", "api", "planner", "store"],
            edges: [
              ["dispatch", "api"],
              ["api", "planner"],
              ["planner", "store"],
            ],
          },
        ],
      },
    },
    {
      type: "chart",
      props: {
        heading: "Replay runs",
        kind: "bar",
        unit: "%",
        max: 100,
        series: [
          { label: "Run 1", value: 72 },
          { label: "Run 2", value: 88 },
          { label: "Run 3", value: 97, accepted: true },
        ],
        threshold: { value: 95, label: "Pass mark" },
        gates: [
          { label: "Routes replayed", threshold: "all", met: true },
          { label: "Longest route", threshold: "under 50 km", met: true },
          { label: "Night deliveries", threshold: "planned", met: false },
        ],
        note: "Fictional runs against a replayed month.",
      },
    },
    { type: "diagram", props: diagram },
    {
      type: "callout",
      props: { tone: "result", text: "The replay suite now guards every change to the planner." },
    },
    {
      type: "code",
      props: {
        language: "typescript",
        caption: "The check every change has to pass.",
        code: "expect(replay(lastMonth)).toEqual(approvedRoutes);",
      },
    },
    {
      type: "markdown",
      props: {
        eyebrow: "Result",
        heading: "Outcome",
        intro: "What the morning looks like now.",
        text: "The dispatcher reviews a plan instead of drawing one.",
      },
    },
  ];
}
