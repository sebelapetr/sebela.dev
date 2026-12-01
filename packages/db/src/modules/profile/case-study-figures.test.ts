import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { readDatabaseConfig } from "../../config.js";
import { openConnection, type Connection } from "../../connection.js";
import { createTemporaryDatabase, type TemporaryDatabase } from "../../testing.js";
import {
  createProfilePersistence,
  type CaseStudyFigureRecord,
  type MediaFields,
  type ProfilePersistence,
} from "./index.js";

let sequence = 0;
const image = (): MediaFields => {
  sequence += 1;
  return {
    key: `test/figure-${String(sequence)}.png`,
    mediaType: "image/png",
    byteSize: 120,
    width: 64,
    height: 32,
    altText: null,
  };
};

const narrative = {
  role: "Sole builder of a fictional prototype.",
  body: "## Result\n\n![](figure:overview)",
};

describe("case-study figure persistence", () => {
  let database: TemporaryDatabase;
  let connection: Connection;
  let profile: ProfilePersistence;
  let light: string;
  let dark: string;
  let other: string;
  let document: string;

  const figure = (key: string, overrides: Partial<CaseStudyFigureRecord> = {}) => ({
    key,
    imageId: light,
    imageDarkId: null,
    alt: `The fictional ${key} diagram.`,
    caption: `Figure ${key}.`,
    ...overrides,
  });

  async function countFigures() {
    const result = await connection.db.execute<{ count: string }>(
      sql`SELECT count(*) AS count FROM profile.case_study_figures`,
    );
    return Number(result.rows[0]?.count);
  }

  beforeAll(async () => {
    database = await createTemporaryDatabase(readDatabaseConfig(process.env));
    connection = openConnection(database.config);
    profile = createProfilePersistence(connection.db);
    await profile.createOrganization({
      slug: "northwind",
      name: "Northwind",
      website: null,
      description: null,
    });
    await profile.createExperience({
      slug: "northwind-lead",
      title: "Engineer",
      kind: "main_job",
      summary: "A fictional role.",
      responsibilities: [],
      inCv: true,
      technologies: [],
      organization: "northwind",
      startedOn: "2021-01-01",
      endedOn: null,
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
    });
    light = (await profile.createMedia(image())).id;
    dark = (await profile.createMedia(image())).id;
    other = (await profile.createMedia(image())).id;
    document = (
      await profile.createMedia({
        key: "test/figure-document.pdf",
        mediaType: "application/pdf",
        byteSize: 900,
        width: null,
        height: null,
        altText: null,
      })
    ).id;
  });

  afterAll(async () => {
    await connection.close();
    await database.drop();
  });

  beforeEach(async () => {
    await connection.db.execute(sql`DELETE FROM profile.case_studies`);
  });

  it("stores the figures of a project case study in their order and reads them back everywhere", async () => {
    const figures = [
      figure("overview", { imageDarkId: dark }),
      figure("detail", { imageId: other }),
    ];

    const created = await profile.createCaseStudy("routing-engine", { ...narrative, figures });

    expect(created).toMatchObject({ ok: true, caseStudy: { figures } });
    expect(await profile.findCaseStudy("routing-engine")).toMatchObject({ figures });
    expect((await profile.findProject("routing-engine"))?.caseStudy?.figures).toEqual(figures);
    expect((await profile.listProjects())[0]?.caseStudy?.figures).toEqual(figures);
    const experience = await profile.findExperience("northwind-lead");
    expect(experience?.projects[0]?.caseStudy?.figures).toEqual(figures);
  });

  it("stores the figures of an exploration case study and reads them back everywhere", async () => {
    const figures = [figure("detail"), figure("overview", { imageDarkId: dark })];

    const created = await profile.createExplorationCaseStudy("agent-lab", {
      ...narrative,
      figures,
    });

    expect(created).toMatchObject({ ok: true, caseStudy: { figures } });
    expect(await profile.findExplorationCaseStudy("agent-lab")).toMatchObject({ figures });
    expect((await profile.findExploration("agent-lab"))?.caseStudy?.figures).toEqual(figures);
    expect((await profile.listExplorations())[0]?.caseStudy?.figures).toEqual(figures);
  });

  it("replaces the figures when given, keeps them when omitted and clears them when empty", async () => {
    await profile.createCaseStudy("routing-engine", {
      ...narrative,
      figures: [figure("overview"), figure("detail")],
    });

    await expect(
      profile.updateCaseStudy("routing-engine", { role: "Lead" }),
    ).resolves.toMatchObject({
      ok: true,
      caseStudy: { figures: [{ key: "overview" }, { key: "detail" }] },
    });

    const replaced = [figure("detail", { caption: "Rewritten." }), figure("summary")];
    await expect(
      profile.updateCaseStudy("routing-engine", { figures: replaced }),
    ).resolves.toMatchObject({ ok: true, caseStudy: { figures: replaced } });

    await expect(profile.updateExplorationCaseStudy("agent-lab", { figures: [] })).resolves.toEqual(
      { ok: false, reason: "not_found" },
    );
    await expect(profile.updateCaseStudy("routing-engine", { figures: [] })).resolves.toMatchObject(
      { ok: true, caseStudy: { figures: [] } },
    );
    expect(await countFigures()).toBe(0);
  });

  it("refuses a figure with unknown media and writes nothing", async () => {
    const missing = "00000000-0000-4000-8000-000000000000";

    await expect(
      profile.createCaseStudy("routing-engine", {
        ...narrative,
        figures: [figure("overview"), figure("detail", { imageId: missing })],
      }),
    ).resolves.toEqual({ ok: false, reason: "unknown_media", field: "figures.1.imageId" });
    expect(await profile.findCaseStudy("routing-engine")).toBeNull();
    expect(await countFigures()).toBe(0);
  });

  it("refuses a PDF as a figure image and leaves the stored figures unchanged", async () => {
    await profile.createExplorationCaseStudy("agent-lab", {
      ...narrative,
      figures: [figure("overview")],
    });

    await expect(
      profile.updateExplorationCaseStudy("agent-lab", {
        body: "Changed.",
        figures: [figure("overview", { imageDarkId: document })],
      }),
    ).resolves.toEqual({ ok: false, reason: "unsuitable_media", field: "figures.0.imageDarkId" });
    expect(await profile.findExplorationCaseStudy("agent-lab")).toMatchObject({
      body: narrative.body,
      figures: [figure("overview")],
    });
  });

  it("keeps media used by a figure until its case study is gone", async () => {
    await profile.createCaseStudy("routing-engine", {
      ...narrative,
      figures: [figure("overview", { imageId: other, imageDarkId: dark })],
    });

    await expect(profile.deleteMedia(other)).resolves.toEqual({ ok: false, reason: "referenced" });
    await expect(profile.deleteMedia(dark)).resolves.toEqual({ ok: false, reason: "referenced" });

    await profile.deleteCaseStudy("routing-engine");
    expect(await countFigures()).toBe(0);
    await expect(profile.deleteMedia(dark)).resolves.toMatchObject({ ok: true });
    dark = (await profile.createMedia(image())).id;
  });

  it("refuses a repeated figure key in the database itself", async () => {
    await profile.createCaseStudy("routing-engine", {
      ...narrative,
      figures: [figure("overview")],
    });

    await expect(
      connection.db.execute(
        sql`INSERT INTO profile.case_study_figures
              (case_study_id, key, position, image_id, alt, caption)
            SELECT case_study_id, key, 1, image_id, alt, caption FROM profile.case_study_figures`,
      ),
    ).rejects.toThrow();
  });
});
