import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  CaseStudySchema,
  ExplorationCaseStudySchema,
  MediaSchema,
  ProjectSchema,
  type CaseStudyFigure,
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

interface Refusal {
  error: { code: string; fields?: { path: string; message: string }[] };
}

describe("the figures of a case study over the API", () => {
  let backend: TestBackend;
  let auth: Record<string, string>;
  let lightId: string;
  let darkId: string;
  let pdfId: string;

  const request = (path: string, method = "GET", init: RequestInit = {}) =>
    backend.api().app.request(path, { method, ...init }, connection());

  const uploaded = async (file: { bytes: Uint8Array; name: string; type: string }) =>
    MediaSchema.parse(await (await request("/v1/media", "POST", upload(file, {}, auth))).json()).id;

  const figure = (key: string, overrides: Partial<CaseStudyFigure> = {}): CaseStudyFigure => ({
    key,
    imageId: lightId,
    imageDarkId: null,
    alt: `A fictional diagram called ${key}.`,
    caption: `The fictional ${key}.`,
    ...overrides,
  });

  const narrative = (body: string, figures: CaseStudyFigure[]) => ({
    role: "Sole builder of a fictional prototype.",
    body,
    figures,
  });

  const refusedPaths = async (response: Response) => {
    expect(response.status).toBe(400);
    const { error } = (await response.json()) as Refusal;
    expect(error.code).toBe("validation_failed");
    return error.fields?.map(({ path }) => path);
  };

  beforeAll(async () => {
    backend = await openTestBackend();
    auth = bearer((await backend.services.apiKeys.createKey("case-study figures")).key);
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

  it("stores a project's figures in order and returns them with the case study and the project", async () => {
    const figures = [figure("route-map", { imageDarkId: darkId }), figure("before-after")];

    const created = await request(
      PROJECT,
      "POST",
      json(narrative("![](figure:route-map)\n\n| a | b |\n| - | - |\n| 1 | 2 |", figures), auth),
    );

    expect(created.status).toBe(201);
    const body = CaseStudySchema.parse(await created.json());
    expect(body.figures).toEqual(figures);
    expect(await (await request(PROJECT)).json()).toEqual(body);
    const project = ProjectSchema.parse(
      await (await request("/v1/projects/routing-engine")).json(),
    );
    expect(project.caseStudy?.figures).toEqual(figures);
  });

  it("stores an exploration's figures and fills an omitted list with none", async () => {
    const created = await request(
      EXPLORATION,
      "POST",
      json(narrative("![](figure:loop)", [figure("loop")]), auth),
    );
    expect(created.status).toBe(201);
    expect(ExplorationCaseStudySchema.parse(await created.json()).figures).toEqual([
      figure("loop"),
    ]);

    await request(EXPLORATION, "DELETE", { headers: auth });
    const bare = await request(EXPLORATION, "POST", json({ role: "Builder", body: "Text." }, auth));
    expect(ExplorationCaseStudySchema.parse(await bare.json()).figures).toEqual([]);
  });

  it("replaces the figures with a sent list and keeps them when the list is omitted", async () => {
    await request(PROJECT, "POST", json(narrative("Intro.", [figure("a"), figure("b")]), auth));

    const kept = CaseStudySchema.parse(
      await (await request(PROJECT, "PATCH", json({ role: "Architect" }, auth))).json(),
    );
    expect(kept.figures.map(({ key }) => key)).toEqual(["a", "b"]);

    const replaced = CaseStudySchema.parse(
      await (await request(PROJECT, "PATCH", json({ figures: [figure("c")] }, auth))).json(),
    );
    expect(replaced.figures).toEqual([figure("c")]);
  });

  it("refuses a body showing a figure the case study lacks, naming the body, and stores nothing", async () => {
    expect(
      await refusedPaths(
        await request(PROJECT, "POST", json(narrative("![](figure:missing)", [figure("a")]), auth)),
      ),
    ).toEqual(["body"]);
    expect((await request(PROJECT)).status).toBe(404);

    await request(PROJECT, "POST", json(narrative("![](figure:a)", [figure("a")]), auth));
    expect(
      await refusedPaths(await request(PROJECT, "PATCH", json({ figures: [figure("b")] }, auth))),
    ).toEqual(["figures"]);
    expect(CaseStudySchema.parse(await (await request(PROJECT)).json()).figures).toEqual([
      figure("a"),
    ]);
  });

  it("refuses a figure naming missing media or a PDF, naming the field", async () => {
    expect(
      await refusedPaths(
        await request(
          EXPLORATION,
          "POST",
          json(
            narrative("Text.", [
              figure("a"),
              figure("b", { imageId: "00000000-0000-4000-8000-000000000000" }),
            ]),
            auth,
          ),
        ),
      ),
    ).toEqual(["figures.1.imageId"]);
    expect(
      await refusedPaths(
        await request(
          EXPLORATION,
          "POST",
          json(narrative("Text.", [figure("a", { imageDarkId: pdfId })]), auth),
        ),
      ),
    ).toEqual(["figures.0.imageDarkId"]);
    expect((await request(EXPLORATION)).status).toBe(404);
  });

  it.each([
    ["a figure without alt text", () => [figure("a", { alt: " " })], "figures.0.alt"],
    ["a repeated figure key", () => [figure("a"), figure("a")], "figures"],
    ["a malformed figure key", () => [figure("Not A Key")], "figures.0.key"],
  ])("refuses %s with the field", async (_, figures, field) => {
    const paths = await refusedPaths(
      await request(PROJECT, "POST", json(narrative("Text.", figures()), auth)),
    );
    expect(paths?.some((path) => path === field || path.startsWith(`${field}.`))).toBe(true);
  });
});
