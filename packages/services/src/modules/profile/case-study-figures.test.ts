import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  CaseStudySchema,
  ExplorationCaseStudySchema,
  type CaseStudyCreate,
  type CaseStudyFigure,
} from "@sebela/contracts";
import {
  createPersistence,
  readDatabaseConfig,
  type MediaFields,
  type Persistence,
} from "@sebela/db";
import { createTemporaryDatabase, type TemporaryDatabase } from "@sebela/db/testing";

import { DomainError } from "../../errors.js";
import { createProfileService, type ProfileService } from "./index.js";

const unknown = "00000000-0000-4000-8000-000000000000";

let sequence = 0;
const image = (): MediaFields => {
  sequence += 1;
  return {
    key: `test/figure-${String(sequence)}.png`,
    mediaType: "image/png",
    byteSize: 100,
    width: 10,
    height: 10,
    altText: null,
  };
};
const document = (): MediaFields => ({
  ...image(),
  key: `test/figure-${String(sequence)}.pdf`,
  mediaType: "application/pdf",
  width: null,
  height: null,
});

async function refusal(operation: Promise<unknown>) {
  const error = await operation.then(
    () => null,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(DomainError);
  const { code, fields } = error as DomainError;
  return { code, paths: fields?.map(({ path }) => path) };
}

describe("case-study figures", () => {
  let database: TemporaryDatabase;
  let persistence: Persistence;
  let profile: ProfileService;
  let lightId: string;
  let darkId: string;
  let pdfId: string;

  const figure = (key: string, overrides: Partial<CaseStudyFigure> = {}): CaseStudyFigure => ({
    key,
    imageId: lightId,
    imageDarkId: null,
    alt: `A fictional diagram called ${key}.`,
    caption: `The fictional ${key}.`,
    ...overrides,
  });

  const withFigures = (body: string, figures: CaseStudyFigure[]): CaseStudyCreate => ({
    role: "Sole builder of a fictional prototype.",
    body,
    figures,
  });

  beforeAll(async () => {
    database = await createTemporaryDatabase(readDatabaseConfig(process.env));
    persistence = createPersistence(database.config);
    profile = createProfileService(persistence.profile);
    lightId = (await persistence.profile.createMedia(image())).id;
    darkId = (await persistence.profile.createMedia(image())).id;
    pdfId = (await persistence.profile.createMedia(document())).id;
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
      startedOn: "2021-01-01",
      endedOn: null,
      summary: "A fictional role.",
      responsibilities: [],
      inCv: true,
      technologies: [],
    });
    await profile.createProject({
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
      selectedForHomepage: false,
      homepagePosition: null,
      position: 0,
      technologies: [],
      coverId: null,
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
    await persistence.close();
    await database.drop();
  });

  beforeEach(async () => {
    await persistence.profile.deleteCaseStudy("routing-engine");
    await persistence.profile.deleteExplorationCaseStudy("agent-lab");
  });

  it("stores the figures of a project's case study in order and reads them back", async () => {
    const figures = [figure("route-map", { imageDarkId: darkId }), figure("before-after")];

    const created = await profile.createCaseStudy(
      "routing-engine",
      withFigures("Intro.\n\n![](figure:route-map)\n\n![](figure:before-after)", figures),
    );

    expect(CaseStudySchema.parse(created)).toEqual(created);
    expect(created.figures).toEqual(figures);
    await expect(profile.getCaseStudy("routing-engine")).resolves.toEqual(created);
    await expect(profile.getProject("routing-engine")).resolves.toMatchObject({
      caseStudy: { figures },
    });
  });

  it("stores the figures of an exploration's case study and reads them with it", async () => {
    const figures = [figure("loop")];

    const created = await profile.createExplorationCaseStudy(
      "agent-lab",
      withFigures("![](figure:loop)", figures),
    );

    expect(ExplorationCaseStudySchema.parse(created)).toEqual(created);
    expect(created.figures).toEqual(figures);
    await expect(profile.getExploration("agent-lab")).resolves.toMatchObject({
      caseStudy: { figures },
    });
  });

  it("keeps a figure the body does not show", async () => {
    const created = await profile.createCaseStudy(
      "routing-engine",
      withFigures("No figure shown.", [figure("spare")]),
    );

    expect(created.figures.map(({ key }) => key)).toEqual(["spare"]);
  });

  it("replaces the figures with a sent list and keeps them when it is omitted", async () => {
    await profile.createCaseStudy(
      "routing-engine",
      withFigures("![](figure:route-map)", [figure("route-map"), figure("spare")]),
    );

    const kept = await profile.updateCaseStudy("routing-engine", { role: "Architect" });
    expect(kept.figures.map(({ key }) => key)).toEqual(["route-map", "spare"]);

    const replaced = await profile.updateCaseStudy("routing-engine", {
      figures: [figure("route-map", { caption: "Changed." })],
    });
    expect(replaced.figures).toEqual([figure("route-map", { caption: "Changed." })]);

    const cleared = await profile.updateCaseStudy("routing-engine", {
      body: "No figures any more.",
      figures: [],
    });
    expect(cleared.figures).toEqual([]);
  });

  it("refuses a body that shows a figure the case study does not have", async () => {
    await expect(
      refusal(
        profile.createCaseStudy(
          "routing-engine",
          withFigures("![](figure:route-map)", [figure("other")]),
        ),
      ),
    ).resolves.toEqual({ code: "validation_failed", paths: ["body"] });
    await expect(
      refusal(profile.createExplorationCaseStudy("agent-lab", withFigures("![](figure:loop)", []))),
    ).resolves.toEqual({ code: "validation_failed", paths: ["body"] });
    await expect(profile.getCaseStudy("routing-engine")).rejects.toMatchObject({
      code: "not_found",
    });
  });

  it.each([
    ["with a title", '![](figure:missing "A title")'],
    ["with an angle-bracket destination", "![](<figure:missing>)"],
    ["through a reference definition", "![A diagram][d]\n\n[d]: figure:missing"],
    ["through an angle-bracket reference definition", "![A diagram][d]\n\n[d]: <figure:missing>"],
  ])("refuses a body showing an unknown figure %s", async (_, body) => {
    await expect(
      refusal(profile.createCaseStudy("routing-engine", withFigures(body, [figure("other")]))),
    ).resolves.toEqual({ code: "validation_failed", paths: ["body"] });
  });

  it("accepts every written form of a known figure", async () => {
    const created = await profile.createCaseStudy(
      "routing-engine",
      withFigures('![](figure:a "Title")\n\n![](<figure:a>)\n\n![A][d]\n\n[d]: figure:a "Title"', [
        figure("a"),
      ]),
    );

    expect(created.figures.map(({ key }) => key)).toEqual(["a"]);
  });

  it("judges an update's figure references against the stored body and figures", async () => {
    await profile.createCaseStudy(
      "routing-engine",
      withFigures("![](figure:route-map)", [figure("route-map")]),
    );

    await expect(
      refusal(profile.updateCaseStudy("routing-engine", { body: "![](figure:missing)" })),
    ).resolves.toEqual({ code: "validation_failed", paths: ["body"] });
    await expect(
      refusal(profile.updateCaseStudy("routing-engine", { figures: [figure("other")] })),
    ).resolves.toEqual({ code: "validation_failed", paths: ["figures"] });
    await expect(profile.getCaseStudy("routing-engine")).resolves.toMatchObject({
      body: "![](figure:route-map)",
      figures: [figure("route-map")],
    });

    const moved = await profile.updateCaseStudy("routing-engine", {
      body: "![](figure:other)",
      figures: [figure("other")],
    });
    expect(moved.figures.map(({ key }) => key)).toEqual(["other"]);
  });

  it("answers not_found for an update of a missing case study", async () => {
    await expect(
      profile.updateCaseStudy("routing-engine", { figures: [figure("route-map")] }),
    ).rejects.toMatchObject({ code: "not_found" });
    await expect(
      profile.updateExplorationCaseStudy("agent-lab", { body: "![](figure:loop)" }),
    ).rejects.toMatchObject({ code: "not_found" });
  });

  it("refuses a figure naming missing media or a PDF, naming the field", async () => {
    await expect(
      refusal(
        profile.createCaseStudy(
          "routing-engine",
          withFigures("", [figure("a"), figure("b", { imageId: unknown })]),
        ),
      ),
    ).resolves.toEqual({ code: "validation_failed", paths: ["figures.1.imageId"] });
    await expect(
      refusal(
        profile.createExplorationCaseStudy(
          "agent-lab",
          withFigures("", [figure("a", { imageDarkId: pdfId })]),
        ),
      ),
    ).resolves.toEqual({ code: "validation_failed", paths: ["figures.0.imageDarkId"] });
    await expect(profile.getCaseStudy("routing-engine")).rejects.toMatchObject({
      code: "not_found",
    });

    await profile.createCaseStudy("routing-engine", withFigures("", [figure("a")]));
    await expect(
      refusal(
        profile.updateCaseStudy("routing-engine", {
          figures: [figure("a", { imageId: pdfId })],
        }),
      ),
    ).resolves.toEqual({ code: "validation_failed", paths: ["figures.0.imageId"] });
  });

  it("keeps media a figure shows from being deleted", async () => {
    await profile.createCaseStudy("routing-engine", withFigures("", [figure("a")]));

    await expect(persistence.profile.deleteMedia(lightId)).resolves.toEqual({
      ok: false,
      reason: "referenced",
    });
  });
});
