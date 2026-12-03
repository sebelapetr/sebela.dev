import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  CaseStudySchema,
  ExplorationCaseStudySchema,
  MediaSchema,
  ProjectSchema,
  type ContentBlock,
} from "@sebela/contracts";
import { samplePdf, samplePng } from "@sebela/services/testing";

import {
  bearer,
  connection,
  json,
  openTestBackend,
  upload,
  type TestBackend,
} from "./test-support.js";

const PROJECT = "/v1/projects/routing-engine/case-study";
const EXPLORATION = "/v1/explorations/agent-lab/case-study";
const UNKNOWN_MEDIA = "00000000-0000-4000-8000-000000000000";

interface Refusal {
  error: { code: string; fields?: { path: string; message: string }[] };
}

const markdown = (text: string): ContentBlock => ({ type: "markdown", props: { text } });

/** One block of every type but figure, in the shape the API returns it. */
const composed: ContentBlock[] = [
  markdown("## Context\n\nA **fictional** dispatcher.\n\n| a | b |\n| - | - |\n| 1 | 2 |"),
  {
    type: "metrics",
    props: {
      eyebrow: "Outcome",
      heading: "Results",
      items: [
        { value: "4 min", label: "Planning time", detail: "Down from an hour" },
        { value: "120/120", label: "Routes planned" },
      ],
    },
  },
  {
    type: "pipeline",
    props: {
      heading: "How an order is planned",
      steps: [
        {
          id: "collect",
          label: "Collect",
          does: "Gathers the fictional orders.",
          output: "orders",
        },
        { id: "plan", label: "Plan", does: "A fictional solver plans the routes." },
      ],
      example: { label: "Example order", input: "Two pallets to the fictional depot." },
      scenarios: [
        {
          id: "oversized",
          label: "An oversized order",
          input: "Forty pallets for one van.",
          steps: [{ stage: "collect", verdict: "block", text: "Too large for any van." }],
          outcome: { verdict: "block", text: "Sent back to the dispatcher." },
        },
      ],
      note: "An illustrative scenario, not a recorded run.",
    },
  },
  {
    type: "diagram",
    props: {
      mermaid: "flowchart LR\n  a[Orders] --> b[Planner]",
      caption: "Orders flow into the planner.",
    },
  },
  {
    type: "architecture",
    props: {
      heading: "Components",
      nodes: [
        { id: "web", label: "Website", kind: "surface", x: 0, y: 100 },
        {
          id: "api",
          label: "API",
          sub: "Hono",
          kind: "boundary",
          x: 400,
          y: 100,
          details: "Owns the data.",
        },
        { id: "queue", label: "Queue", x: 800, y: 100, planned: true },
      ],
      edges: [
        { from: "web", to: "api", label: "HTTP", both: true },
        { from: "api", to: "queue", planned: true },
      ],
      paths: [
        {
          id: "read",
          label: "A page view",
          nodes: ["web", "api"],
          edges: [["web", "api"]],
          caption: "The website reads through the API.",
        },
      ],
    },
  },
  {
    type: "chart",
    props: {
      heading: "Late deliveries",
      kind: "bar",
      unit: "%",
      max: 20,
      series: [
        { label: "January", value: 12 },
        { label: "March", value: 4, accepted: true },
      ],
      threshold: { value: 5, label: "Target" },
      gates: [{ label: "Under the target", threshold: "5 %", met: true }],
      note: "Fictional figures.",
    },
  },
  {
    type: "comparison",
    props: {
      left: { label: "Before", tag: "manual" },
      right: { label: "After" },
      rows: [{ aspect: "Planning", left: "Manual", right: "Automatic" }],
    },
  },
  {
    type: "callout",
    props: { tone: "warning", text: "Check the **fictional** inputs first." },
  },
  {
    type: "code",
    props: { language: "typescript", code: "const late = 0;\n" },
  },
];

describe("the blocks of a case study over the API", () => {
  let backend: TestBackend;
  let auth: Record<string, string>;
  let lightId: string;
  let darkId: string;
  let pdfId: string;

  const request = (path: string, method = "GET", init: RequestInit = {}) =>
    backend.api().app.request(path, { method, ...init }, connection());

  const uploaded = async (file: { bytes: Uint8Array; name: string; type: string }) =>
    MediaSchema.parse(await (await request("/v1/media", "POST", upload(file, {}, auth))).json()).id;

  const figure = (props: Record<string, unknown> = {}) => ({
    type: "figure",
    props: {
      imageId: lightId,
      imageDarkId: null,
      alt: "A fictional diagram.",
      caption: "The fictional loop.",
      ...props,
    },
  });

  const narrative = (blocks: unknown[]) => ({
    role: "Sole builder of a fictional prototype.",
    blocks,
  });

  const refusedPaths = async (response: Response) => {
    expect(response.status).toBe(400);
    const { error } = (await response.json()) as Refusal;
    expect(error.code).toBe("validation_failed");
    return error.fields?.map(({ path }) => path) ?? [];
  };

  beforeAll(async () => {
    backend = await openTestBackend();
    auth = bearer((await backend.services.apiKeys.createKey("case-study blocks")).key);
    lightId = await uploaded({
      bytes: samplePng({ width: 4, height: 3 }),
      name: "a.png",
      type: "image/png",
    });
    darkId = await uploaded({
      bytes: samplePng({ width: 4, height: 3 }),
      name: "b.png",
      type: "image/png",
    });
    pdfId = await uploaded({ bytes: samplePdf(), name: "c.pdf", type: "application/pdf" });
    const { profile } = backend.services;
    await profile.createOrganization({
      slug: "northwind",
      name: "Northwind",
      website: null,
      description: null,
      logoId: null,
      logoDarkId: null,
    });
    await profile.createExperience({
      slug: "northwind-lead",
      organization: "northwind",
      title: "Engineer",
      kind: "main_job",
      startedOn: "2021-03-01",
      endedOn: null,
      summary: "A fictional role.",
      responsibilities: [],
      inCv: true,
      technologies: [],
    });
    await profile.createProject({
      coverId: null,
      coverDarkId: null,
      homepageCard: null,
      slug: "routing-engine",
      experience: "northwind-lead",
      name: "Routing engine",
      summary: "A fictional project.",
      problem: "A fictional problem.",
      workDone: "Fictional work.",
      result: "A fictional result.",
      startedOn: "2022-01-01",
      endedOn: null,
      links: [],
      selectedForHomepage: true,
      homepagePosition: null,
      position: 0,
      technologies: [],
    });
    await profile.createExploration({
      slug: "agent-lab",
      name: "Agent lab",
      summary: "A fictional exploration.",
      status: "tested",
      concepts: [],
      startedOn: "2025-01-01",
      endedOn: null,
      position: 0,
      technologies: [],
      topics: [],
      selectedForHomepage: false,
      homepagePosition: null,
      coverId: null,
      coverDarkId: null,
      homepageCard: null,
    });
  });

  afterAll(async () => {
    await backend.close();
  });

  beforeEach(async () => {
    await request(PROJECT, "DELETE", { headers: auth });
    await request(EXPLORATION, "DELETE", { headers: auth });
  });

  it("stores a project's blocks of every type in order and returns them with the project", async () => {
    const blocks = [...composed, figure({ imageDarkId: darkId })];

    const created = await request(PROJECT, "POST", json(narrative(blocks), auth));

    expect(created.status).toBe(201);
    const body = CaseStudySchema.parse(await created.json());
    expect(body.blocks).toEqual(blocks);
    expect(await (await request(PROJECT)).json()).toEqual(body);
    const project = ProjectSchema.parse(
      await (await request("/v1/projects/routing-engine")).json(),
    );
    expect(project.caseStudy?.blocks).toEqual(blocks);
  });

  it("replaces an exploration's blocks with a sent list and keeps them when the list is omitted", async () => {
    await request(EXPLORATION, "POST", json(narrative([markdown("Intro."), figure()]), auth));

    const kept = ExplorationCaseStudySchema.parse(
      await (await request(EXPLORATION, "PATCH", json({ role: "Architect" }, auth))).json(),
    );
    expect(kept.blocks).toEqual([markdown("Intro."), figure()]);

    const replaced = ExplorationCaseStudySchema.parse(
      await (
        await request(EXPLORATION, "PATCH", json({ blocks: [markdown("New.")] }, auth))
      ).json(),
    );
    expect(replaced.blocks).toEqual([markdown("New.")]);
  });

  it.each([
    ["an unknown block type", () => [{ type: "html", props: { html: "<script></script>" } }]],
    ["an unknown prop", () => [{ type: "markdown", props: { text: "Hi.", script: "alert(1)" } }]],
    [
      "a figure at an outside address",
      () => [figure({ src: "https://images.example.test/a.png" })],
    ],
    ["an image in Markdown", () => [markdown("![x](https://images.example.test/a.png)")]],
    [
      "a diagram that loads an address",
      () => [
        {
          type: "diagram",
          props: {
            mermaid: 'flowchart LR\n  a --> b\n  click a href "https://example.test"',
          },
        },
      ],
    ],
    [
      "a diagram with a configuration directive",
      () => [
        {
          type: "diagram",
          props: { mermaid: "%%{init: {}}%%\nflowchart LR\n  a --> b" },
        },
      ],
    ],
    [
      "a callout of an unknown tone",
      () => [{ type: "callout", props: { tone: "loud", text: "Hey." } }],
    ],
    [
      "HTML in a heading",
      () => [{ type: "markdown", props: { heading: "<b>Loud</b>", text: "Hi." } }],
    ],
    [
      "a scenario reaching a stage the pipeline lacks",
      () => [
        {
          type: "pipeline",
          props: {
            steps: [
              { id: "a", label: "A", does: "First." },
              { id: "b", label: "B", does: "Second." },
            ],
            scenarios: [
              {
                id: "s",
                label: "S",
                input: "In.",
                steps: [{ stage: "c", verdict: "pass", text: "Missing." }],
                outcome: { verdict: "pass", text: "Out." },
              },
            ],
            note: "Illustrative.",
          },
        },
      ],
    ],
    [
      "a path along a connection the diagram lacks",
      () => [
        {
          type: "architecture",
          props: {
            nodes: [
              { id: "a", label: "A", x: 0, y: 0 },
              { id: "b", label: "B", x: 500, y: 0 },
            ],
            edges: [],
            paths: [{ id: "p", label: "P", nodes: ["a", "b"], edges: [["a", "b"]], caption: "x" }],
          },
        },
      ],
    ],
    [
      "a bar above the chart's maximum",
      () => [
        {
          type: "chart",
          props: { kind: "bar", max: 10, series: [{ label: "A", value: 11 }] },
        },
      ],
    ],
    ["no blocks", () => []],
  ])(
    "refuses %s on create and update, naming the blocks, and stores nothing",
    async (_, blocks) => {
      expect(
        (await refusedPaths(await request(PROJECT, "POST", json(narrative(blocks()), auth)))).every(
          (path) => path.startsWith("blocks"),
        ),
      ).toBe(true);
      expect((await request(PROJECT)).status).toBe(404);

      await request(PROJECT, "POST", json(narrative([markdown("Kept.")]), auth));
      const paths = await refusedPaths(
        await request(PROJECT, "PATCH", json({ blocks: blocks() }, auth)),
      );
      expect(paths.length).toBeGreaterThan(0);
      expect(paths.every((path) => path.startsWith("blocks"))).toBe(true);
      expect(CaseStudySchema.parse(await (await request(PROJECT)).json()).blocks).toEqual([
        markdown("Kept."),
      ]);
    },
  );

  it("refuses a figure naming missing media or a PDF, naming the prop", async () => {
    expect(
      await refusedPaths(
        await request(
          EXPLORATION,
          "POST",
          json(narrative([markdown("Text."), figure({ imageId: UNKNOWN_MEDIA })]), auth),
        ),
      ),
    ).toEqual(["blocks.1.props.imageId"]);
    expect(
      await refusedPaths(
        await request(EXPLORATION, "POST", json(narrative([figure({ imageDarkId: pdfId })]), auth)),
      ),
    ).toEqual(["blocks.0.props.imageDarkId"]);
    expect((await request(EXPLORATION)).status).toBe(404);
  });

  it("keeps an image a figure block shows from being deleted", async () => {
    await request(PROJECT, "POST", json(narrative([figure({ imageDarkId: darkId })]), auth));

    expect((await request(`/v1/media/${darkId}`, "DELETE", { headers: auth })).status).toBe(409);
  });

  describe("a gallery", () => {
    const item = (at: number, overrides: Record<string, unknown> = {}) => ({
      imageId: lightId,
      imageDarkId: null,
      alt: `Fictional screen ${String(at)}.`,
      caption: `Screen ${String(at)}.`,
      ...overrides,
    });
    const gallery = (items: Record<string, unknown>[]) => ({
      type: "gallery",
      props: { layout: "grid", items },
    });

    it("stores a gallery and returns it with the project and its defaults filled", async () => {
      const sent = {
        type: "gallery",
        props: {
          heading: "Screens",
          items: [
            { imageId: lightId, imageDarkId: darkId, alt: "One.", caption: "First." },
            { imageId: darkId, alt: "Two." },
          ],
        },
      };

      const created = await request(PROJECT, "POST", json(narrative([sent]), auth));

      expect(created.status).toBe(201);
      const expected = [
        {
          type: "gallery",
          props: {
            heading: "Screens",
            layout: "grid",
            items: [
              { imageId: lightId, imageDarkId: darkId, alt: "One.", caption: "First." },
              { imageId: darkId, imageDarkId: null, alt: "Two." },
            ],
          },
        },
      ];
      expect(CaseStudySchema.parse(await created.json()).blocks).toEqual(expected);
      const project = ProjectSchema.parse(
        await (await request("/v1/projects/routing-engine")).json(),
      );
      expect(project.caseStudy?.blocks).toEqual(expected);
    });

    it.each([
      ["one item", () => [item(0)], ["blocks.0.props.items"]],
      [
        "nine items",
        () => Array.from({ length: 9 }, (_, at) => item(at)),
        ["blocks.0.props.items"],
      ],
      [
        "an item without alt text",
        () => [item(0), item(1, { alt: undefined })],
        ["blocks.0.props.items.1.alt"],
      ],
      [
        "a caption over 140 characters",
        () => [item(0), item(1, { caption: "c".repeat(141) })],
        ["blocks.0.props.items.1.caption"],
      ],
      ["a PDF", () => [item(0), item(1, { imageId: pdfId })], ["blocks.0.props.items.1.imageId"]],
      [
        "missing dark media",
        () => [item(0, { imageDarkId: UNKNOWN_MEDIA }), item(1)],
        ["blocks.0.props.items.0.imageDarkId"],
      ],
    ])(
      "refuses %s, naming the field, and stores nothing",
      async (_, items: () => Record<string, unknown>[], paths) => {
        expect(
          await refusedPaths(
            await request(PROJECT, "POST", json(narrative([gallery(items())]), auth)),
          ),
        ).toEqual(paths);
        expect((await request(PROJECT)).status).toBe(404);
      },
    );

    it("keeps an image a gallery shows from being deleted", async () => {
      await request(
        EXPLORATION,
        "POST",
        json(narrative([gallery([item(0), item(1, { imageDarkId: darkId })])]), auth),
      );

      expect((await request(`/v1/media/${darkId}`, "DELETE", { headers: auth })).status).toBe(409);
    });
  });
});
