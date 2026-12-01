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
      title: "Results",
      items: [{ label: "Planning time", value: "4 min", note: "Down from an hour" }],
    },
  },
  {
    type: "pipeline",
    props: {
      title: null,
      steps: [
        { label: "Collect", description: null },
        { label: "Plan", description: "A fictional solver plans the routes." },
      ],
    },
  },
  {
    type: "diagram",
    props: {
      source: "flowchart LR\n  a[Orders] --> b[Planner]",
      description: "Orders flow into the planner.",
      caption: null,
    },
  },
  {
    type: "architecture",
    props: {
      title: "Components",
      nodes: [
        { id: "web", label: "Website", layer: 0, description: null },
        { id: "api", label: "API", layer: 1, description: "Owns the data." },
      ],
      edges: [{ from: "web", to: "api", label: "HTTP" }],
    },
  },
  {
    type: "chart",
    props: {
      title: "Late deliveries",
      kind: "line",
      xAxis: { label: "Month", categories: ["Jan", "Feb", "Mar"] },
      yAxis: { label: "Share", unit: "%" },
      series: [{ name: "Late", values: [12, null, 4] }],
      caption: null,
    },
  },
  {
    type: "comparison",
    props: {
      title: null,
      columns: ["Before", "After"],
      rows: [{ label: "Planning", cells: ["Manual", "Automatic"] }],
      caption: "A fictional comparison.",
    },
  },
  {
    type: "callout",
    props: { tone: "warning", title: null, text: "Check the **fictional** inputs first." },
  },
  {
    type: "code",
    props: { language: "typescript", code: "const late = 0;\n", caption: null },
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
            source: 'flowchart LR\n  a --> b\n  click a href "https://example.test"',
            description: "x",
          },
        },
      ],
    ],
    [
      "a diagram with a configuration directive",
      () => [
        {
          type: "diagram",
          props: { source: "%%{init: {}}%%\nflowchart LR\n  a --> b", description: "x" },
        },
      ],
    ],
    [
      "a callout of an unknown tone",
      () => [{ type: "callout", props: { tone: "loud", title: null, text: "Hey." } }],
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
});
