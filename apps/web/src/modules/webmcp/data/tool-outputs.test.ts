import { describe, expect, it } from "vitest";

import type { Project, Roadmap } from "@sebela/api-client";

import { blockOutput, roadmapToolOutput } from "./tool-outputs";

type Block = NonNullable<Project["caseStudy"]>["blocks"][number];

const STAMP = "2026-01-01T00:00:00.000Z";

/** The name of a field the API might add later, for example the identifier of a stored file. */
const LATER_FIELD = "futureMediaId";

/** `value` with the later field added to every object in it, at every depth. */
function withLaterField<T>(value: T): T {
  if (Array.isArray(value)) return value.map(withLaterField) as T;
  if (typeof value !== "object" || value === null) return value;
  return {
    ...Object.fromEntries(Object.entries(value).map(([key, item]) => [key, withLaterField(item)])),
    [LATER_FIELD]: "9e8d7c6b-5a4f-4e3d-8c2b-1a0f9e8d7c6b",
  } as T;
}

/** The keys of every object in `value`, at every depth. */
function keys(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(keys);
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, item]) => [key, ...keys(item)]);
}

const common = { eyebrow: "Step one", heading: "A fictional heading", intro: "A made-up intro." };

/** One block of every type, with every optional field set, none of them holding an image. */
const textBlocks: Block[] = [
  { type: "markdown", props: { ...common, text: "A fictional story." } },
  { type: "diagram", props: { ...common, mermaid: "flowchart LR\n  a --> b", caption: "Flow" } },
  { type: "callout", props: { ...common, tone: "result", text: "It worked." } },
  {
    type: "code",
    props: { ...common, language: "typescript", code: "const a = 1;", caption: "A" },
  },
  {
    type: "metrics",
    props: {
      ...common,
      items: [
        { value: "4", label: "Minutes to plan", detail: "down from two hours" },
        { value: "120/120", label: "Cases" },
      ],
    },
  },
  {
    type: "comparison",
    props: {
      ...common,
      left: { label: "By hand", tag: "before" },
      right: { label: "Planner" },
      rows: [{ aspect: "Time", left: "Two hours", right: "Four minutes" }],
    },
  },
  {
    type: "pipeline",
    props: {
      ...common,
      steps: [
        { id: "read", label: "Read", does: "Reads the input.", output: "Words" },
        { id: "check", label: "Check", does: "Checks the words." },
      ],
      example: { label: "Example", input: "A fictional question." },
      scenarios: [
        {
          id: "plain",
          label: "A plain question",
          input: "What is it?",
          steps: [{ stage: "read", verdict: "pass", text: "Read." }],
          outcome: { verdict: "info", text: "Answered." },
        },
      ],
      note: "The scenarios are illustrative.",
    },
  },
  {
    type: "architecture",
    props: {
      ...common,
      nodes: [
        {
          id: "web",
          label: "Website",
          sub: "Next.js",
          eyebrow: "Surface",
          kind: "surface",
          x: 0,
          y: 0,
          w: 200,
          planned: false,
          details: "Shows pages.",
        },
        { id: "api", label: "API", x: 400, y: 0 },
      ],
      edges: [{ from: "web", to: "api", label: "HTTP", planned: true, both: true }],
      paths: [
        {
          id: "view",
          label: "A page view",
          nodes: ["web", "api"],
          edges: [["web", "api"]],
          caption: "A view.",
        },
      ],
    },
  },
  {
    type: "chart",
    props: {
      ...common,
      kind: "bar",
      unit: "%",
      max: 100,
      series: [{ label: "Run 1", value: 80, accepted: true }],
      threshold: { value: 75, label: "Pass mark" },
      gates: [{ label: "All pass", threshold: "all pass", met: true }],
      note: "A fictional chart.",
    },
  },
];

const figure: Block = {
  type: "figure",
  props: {
    ...common,
    imageId: "3f4a5b6c-7d8e-4f9a-8b0c-1d2e3f4a5b6c",
    imageDarkId: "4a5b6c7d-8e9f-4a0b-9c1d-2e3f4a5b6c7d",
    alt: "A fictional route on a map.",
    caption: "The planned route.",
  },
};

const gallery: Block = {
  type: "gallery",
  props: {
    ...common,
    items: [
      {
        imageId: "5b6c7d8e-9f0a-4b1c-8d2e-3f4a5b6c7d8e",
        imageDarkId: null,
        alt: "A fictional first screen.",
        caption: "First",
      },
      { imageId: "6c7d8e9f-0a1b-4c2d-9e3f-4a5b6c7d8e9f", imageDarkId: null, alt: "Second." },
    ],
    layout: "row",
  },
};

const progress = {
  completed: 1,
  total: 2,
  status: "in-progress" as const,
  completedAt: null,
  lastUpdatedAt: STAMP,
  estimatedMinutes: 90,
};

const summary = {
  areaCount: 1,
  moduleCount: 1,
  resourceCount: 0,
  completed: 1,
  total: 2,
  estimatedMinutes: 90,
  estimatedHours: 2,
  lastUpdatedAt: STAMP,
};

const roadmap: Roadmap = {
  summary,
  areas: [
    {
      id: "8c1e2f3a-4b5c-4d6e-8f70-81a2b3c4d5e6",
      slug: "fictional-area",
      name: "Fictional area",
      description: null,
      weight: 40,
      position: 0,
      createdAt: STAMP,
      updatedAt: STAMP,
      progress,
      modules: [
        {
          id: "9d2f3a4b-5c6d-4e7f-8a81-92b3c4d5e6f7",
          slug: "fictional-module",
          name: "Fictional module",
          description: null,
          position: 0,
          createdAt: STAMP,
          updatedAt: STAMP,
          progress,
          resources: [],
        },
      ],
    },
  ],
};

describe("blockOutput", () => {
  it("answers every field a block of each type shows", () => {
    for (const block of textBlocks) {
      expect(blockOutput(block), block.type).toEqual(block);
    }
  });

  it("answers a figure and a gallery without the identifiers of their stored images", () => {
    expect(blockOutput(figure)).toEqual({
      type: "figure",
      props: { ...common, alt: "A fictional route on a map.", caption: "The planned route." },
    });
    expect(blockOutput(gallery)).toEqual({
      type: "gallery",
      props: {
        ...common,
        items: [{ alt: "A fictional first screen.", caption: "First" }, { alt: "Second." }],
        layout: "row",
      },
    });
  });

  it("answers no field the API adds later to a block of any type, at any depth", () => {
    for (const block of [...textBlocks, figure, gallery]) {
      expect(keys(blockOutput(withLaterField(block))), block.type).not.toContain(LATER_FIELD);
    }
  });
});

describe("roadmapToolOutput", () => {
  it("answers the summary and the progress of each area and module field by field", () => {
    const output = roadmapToolOutput(roadmap);
    expect(output.summary).toEqual(summary);
    expect(output.areas[0]?.progress).toEqual(progress);
    expect(output.areas[0]?.modules[0]?.progress).toEqual(progress);
  });

  it("answers no field the API adds later to the summary or to any progress", () => {
    expect(keys(roadmapToolOutput(withLaterField(roadmap)))).not.toContain(LATER_FIELD);
  });
});
