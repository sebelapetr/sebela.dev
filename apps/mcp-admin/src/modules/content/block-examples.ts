/**
 * One complete, valid example of every content-block type, shown by `describe` for a case study
 * (private to the content module). The content is fictional; the figure and the gallery name a
 * placeholder media ID that the owner replaces with the ID an upload printed. The examples follow the honesty rules
 * of `.claude/skills/update-profile/SKILL.md`: a simulated scenario carries a visible note and a
 * planned part is marked `planned`.
 */
import type { ContentBlock, ContentBlockType } from "@sebela/contracts";

type Example<T extends ContentBlockType> = Extract<ContentBlock, { type: T }>;

export const blockExamples: { readonly [T in ContentBlockType]: Example<T> } = {
  markdown: {
    type: "markdown",
    props: {
      text: "## Context\n\nA fictional dispatcher planned forty routes a day by hand.\n\n| Before | After |\n| --- | --- |\n| One hour | Four minutes |",
    },
  },
  figure: {
    type: "figure",
    props: {
      eyebrow: "Screenshot",
      imageId: "00000000-0000-4000-8000-000000000000",
      imageDarkId: null,
      alt: "The planner's map with three coloured routes leaving one depot.",
      caption: "The fictional planner after the first week.",
    },
  },
  gallery: {
    type: "gallery",
    props: {
      heading: "The planner's screens",
      layout: "grid",
      items: [
        {
          imageId: "00000000-0000-4000-8000-000000000000",
          imageDarkId: "00000000-0000-4000-8000-000000000000",
          alt: "The route list with forty fictional stops sorted by arrival time.",
          caption: "Routes sorted by arrival.",
        },
        {
          imageId: "00000000-0000-4000-8000-000000000000",
          imageDarkId: null,
          alt: "A driver's phone showing the next three fictional stops.",
        },
      ],
    },
  },
  diagram: {
    type: "diagram",
    props: {
      heading: "How an order flows",
      mermaid:
        "flowchart LR\n  orders[Orders] --> planner[Planner]\n  planner --> drivers[Drivers]",
      caption: "Orders reach the planner, which hands routes to the drivers.",
    },
  },
  callout: {
    type: "callout",
    props: {
      heading: "Lesson",
      tone: "result",
      text: "Measuring the **late deliveries** first made every later change comparable.",
    },
  },
  code: {
    type: "code",
    props: {
      language: "typescript",
      code: 'if (routes.length === 0) {\n  return { plan: null, reason: "no_orders" };\n}\n',
      caption: "The planner returns no plan rather than an empty one.",
    },
  },
  metrics: {
    type: "metrics",
    props: {
      eyebrow: "Outcome",
      heading: "After the first month",
      items: [
        { value: "-38 %", label: "Late deliveries", detail: "Compared with the month before" },
        { value: "4 min", label: "Planning time" },
        { value: "120/120", label: "Routes checked by the dispatcher" },
      ],
    },
  },
  comparison: {
    type: "comparison",
    props: {
      heading: "What changed",
      left: { label: "Spreadsheet", tag: "before" },
      right: { label: "Planner", tag: "after" },
      rows: [
        { aspect: "Planning a day", left: "One hour", right: "Four minutes" },
        { aspect: "A late order", left: "Replanned by hand", right: "Replanned in seconds" },
      ],
    },
  },
  pipeline: {
    type: "pipeline",
    props: {
      heading: "How an order is planned",
      intro: "Play a scenario to see where an order ends.",
      steps: [
        {
          id: "check",
          label: "Check",
          does: "Validates the address and size.",
          output: "a valid order",
        },
        { id: "assign", label: "Assign", does: "Picks a van with room.", output: "a van" },
        { id: "route", label: "Route", does: "Places the stop on the van's route." },
      ],
      example: { label: "Example order", input: "Two pallets to the fictional north depot." },
      scenarios: [
        {
          id: "routine",
          label: "A routine order",
          input: "Two pallets to the north depot.",
          steps: [
            { stage: "check", verdict: "pass", text: "Address and size are fine." },
            { stage: "assign", verdict: "info", text: "Van 3 has room." },
            { stage: "route", verdict: "pass", text: "Added as the fifth stop." },
          ],
          outcome: { verdict: "pass", text: "Planned on van 3." },
        },
        {
          id: "oversized",
          label: "An oversized order",
          input: "Forty pallets for one address.",
          steps: [{ stage: "check", verdict: "block", text: "No van carries forty pallets." }],
          outcome: { verdict: "block", text: "Sent back to the dispatcher." },
        },
      ],
      note: "Illustrative scenarios written for this page, not recorded runs.",
    },
  },
  architecture: {
    type: "architecture",
    props: {
      heading: "Components",
      intro: "Select a component for its details, or follow a path.",
      nodes: [
        {
          id: "app",
          label: "Dispatcher app",
          kind: "surface",
          x: 0,
          y: 160,
          details: "Shows the day's routes.",
        },
        {
          id: "api",
          label: "Planner API",
          sub: "TypeScript",
          kind: "boundary",
          x: 380,
          y: 160,
          details: "Checks and plans orders.",
        },
        {
          id: "db",
          label: "Orders",
          sub: "Postgres",
          kind: "store",
          x: 760,
          y: 60,
          details: "Orders and routes.",
        },
        {
          id: "sms",
          label: "Driver texts",
          kind: "service",
          x: 760,
          y: 280,
          planned: true,
          details: "Will text drivers their route.",
        },
      ],
      edges: [
        { from: "app", to: "api", label: "HTTP", both: true },
        { from: "api", to: "db", label: "SQL" },
        { from: "api", to: "sms", planned: true },
      ],
      paths: [
        {
          id: "plan",
          label: "Planning a day",
          nodes: ["app", "api", "db"],
          edges: [
            ["app", "api"],
            ["api", "db"],
          ],
          caption: "The app asks the API, which reads the orders and stores the routes.",
        },
      ],
    },
  },
  chart: {
    type: "chart",
    props: {
      heading: "Late deliveries per month",
      kind: "bar",
      unit: "%",
      max: 20,
      series: [
        { label: "January", value: 13 },
        { label: "February", value: 9 },
        { label: "March", value: 8, accepted: true },
      ],
      threshold: { value: 10, label: "Target" },
      gates: [
        { label: "Under the target", threshold: "10 %", met: true },
        { label: "No route over eight hours", threshold: "8 h", met: false },
      ],
      note: "Fictional figures.",
    },
  },
};
