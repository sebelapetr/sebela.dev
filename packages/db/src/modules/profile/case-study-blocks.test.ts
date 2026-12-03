import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { readDatabaseConfig } from "../../config.js";
import { openConnection, type Connection } from "../../connection.js";
import { createTemporaryDatabase, type TemporaryDatabase } from "../../testing.js";
import {
  createProfilePersistence,
  type CaseStudyBlockRecord,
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

const role = "Sole builder of a fictional prototype.";

const markdown = (text: string): CaseStudyBlockRecord => ({ type: "markdown", props: { text } });

describe("case-study block persistence", () => {
  let database: TemporaryDatabase;
  let connection: Connection;
  let profile: ProfilePersistence;
  let light: string;
  let dark: string;
  let other: string;
  let document: string;

  /** A figure block; its media are the only props the database keeps outside the JSON. */
  const figure = (alt: string, props: Record<string, unknown> = {}): CaseStudyBlockRecord => ({
    type: "figure",
    props: { imageId: light, imageDarkId: null, alt, caption: `Figure: ${alt}`, ...props },
  });

  /** A gallery block; the images of its items are kept outside the JSON as well. */
  const gallery = (...items: Record<string, unknown>[]): CaseStudyBlockRecord => ({
    type: "gallery",
    props: {
      heading: "Screens",
      layout: "grid",
      items: items.map((item, at) => ({
        imageId: light,
        imageDarkId: null,
        alt: `Screen ${String(at)}`,
        ...item,
      })),
    },
  });

  async function countGalleryImages() {
    const result = await connection.db.execute<{ count: string }>(
      sql`SELECT count(*) AS count FROM profile.case_study_gallery_images`,
    );
    return Number(result.rows[0]?.count);
  }

  async function countBlocks() {
    const result = await connection.db.execute<{ count: string }>(
      sql`SELECT count(*) AS count FROM profile.case_study_blocks`,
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

  it("stores the blocks of a project case study in their order and reads them back everywhere", async () => {
    const blocks = [
      markdown("## Context\n\nA fictional dispatcher."),
      figure("The overview", { imageDarkId: dark }),
      {
        type: "metrics",
        props: {
          heading: "Results",
          items: [
            { value: "120", label: "Routes", detail: "Fictional" },
            { value: "4 min", label: "Planning time" },
          ],
        },
      },
      figure("The detail", { imageId: other }),
    ];

    const created = await profile.createCaseStudy("routing-engine", { role, blocks });

    expect(created).toMatchObject({ ok: true, caseStudy: { blocks } });
    expect(await profile.findCaseStudy("routing-engine")).toMatchObject({ blocks });
    expect((await profile.findProject("routing-engine"))?.caseStudy?.blocks).toEqual(blocks);
    expect((await profile.listProjects())[0]?.caseStudy?.blocks).toEqual(blocks);
    const experience = await profile.findExperience("northwind-lead");
    expect(experience?.projects[0]?.caseStudy?.blocks).toEqual(blocks);
  });

  it("stores the blocks of an exploration case study and reads them back everywhere", async () => {
    const blocks = [figure("The loop", { imageDarkId: dark }), markdown("A fictional finding.")];

    const created = await profile.createExplorationCaseStudy("agent-lab", { role, blocks });

    expect(created).toMatchObject({ ok: true, caseStudy: { blocks } });
    expect(await profile.findExplorationCaseStudy("agent-lab")).toMatchObject({ blocks });
    expect((await profile.findExploration("agent-lab"))?.caseStudy?.blocks).toEqual(blocks);
    expect((await profile.listExplorations())[0]?.caseStudy?.blocks).toEqual(blocks);
  });

  it("replaces the blocks when given, keeps them when omitted and clears them when empty", async () => {
    await profile.createCaseStudy("routing-engine", {
      role,
      blocks: [markdown("First."), figure("The overview")],
    });

    await expect(
      profile.updateCaseStudy("routing-engine", { role: "Lead" }),
    ).resolves.toMatchObject({
      ok: true,
      caseStudy: { role: "Lead", blocks: [markdown("First."), figure("The overview")] },
    });

    const replaced = [figure("The detail", { imageId: other }), markdown("Rewritten.")];
    await expect(
      profile.updateCaseStudy("routing-engine", { blocks: replaced }),
    ).resolves.toMatchObject({ ok: true, caseStudy: { blocks: replaced } });

    await expect(profile.updateExplorationCaseStudy("agent-lab", { blocks: [] })).resolves.toEqual({
      ok: false,
      reason: "not_found",
    });
    await expect(profile.updateCaseStudy("routing-engine", { blocks: [] })).resolves.toMatchObject({
      ok: true,
      caseStudy: { blocks: [] },
    });
    expect(await countBlocks()).toBe(0);
  });

  it("refuses a figure block with unknown media and writes nothing", async () => {
    const missing = "00000000-0000-4000-8000-000000000000";

    await expect(
      profile.createCaseStudy("routing-engine", {
        role,
        blocks: [markdown("Intro."), figure("Lost", { imageId: missing })],
      }),
    ).resolves.toEqual({ ok: false, reason: "unknown_media", field: "blocks.1.props.imageId" });
    expect(await profile.findCaseStudy("routing-engine")).toBeNull();
    expect(await countBlocks()).toBe(0);
  });

  it("refuses a PDF as a figure image and leaves the stored blocks unchanged", async () => {
    await profile.createExplorationCaseStudy("agent-lab", { role, blocks: [figure("The loop")] });

    await expect(
      profile.updateExplorationCaseStudy("agent-lab", {
        role: "Changed.",
        blocks: [figure("The loop", { imageDarkId: document })],
      }),
    ).resolves.toEqual({
      ok: false,
      reason: "unsuitable_media",
      field: "blocks.0.props.imageDarkId",
    });
    expect(await profile.findExplorationCaseStudy("agent-lab")).toMatchObject({
      role,
      blocks: [figure("The loop")],
    });
  });

  it("keeps media shown by a figure block until its case study is gone", async () => {
    await profile.createCaseStudy("routing-engine", {
      role,
      blocks: [figure("The overview", { imageId: other, imageDarkId: dark })],
    });

    await expect(profile.deleteMedia(other)).resolves.toEqual({ ok: false, reason: "referenced" });
    await expect(profile.deleteMedia(dark)).resolves.toEqual({ ok: false, reason: "referenced" });

    await profile.deleteCaseStudy("routing-engine");
    expect(await countBlocks()).toBe(0);
    await expect(profile.deleteMedia(dark)).resolves.toMatchObject({ ok: true });
    dark = (await profile.createMedia(image())).id;
  });

  it("stores a gallery's images and reads its items back as written", async () => {
    const blocks = [
      markdown("Intro."),
      gallery(
        { imageDarkId: dark, caption: "The planner." },
        { imageId: other },
        { imageId: light, caption: "Again." },
      ),
      figure("The overview"),
    ];

    await expect(
      profile.createCaseStudy("routing-engine", { role, blocks }),
    ).resolves.toMatchObject({ ok: true, caseStudy: { blocks } });
    expect(await profile.findCaseStudy("routing-engine")).toMatchObject({ blocks });
    expect(await countGalleryImages()).toBe(3);

    const replaced = [gallery({ imageId: other }, { imageId: dark })];
    await expect(
      profile.updateCaseStudy("routing-engine", { blocks: replaced }),
    ).resolves.toMatchObject({ ok: true, caseStudy: { blocks: replaced } });
    expect((await profile.findProject("routing-engine"))?.caseStudy?.blocks).toEqual(replaced);
    expect(await countGalleryImages()).toBe(2);
  });

  it("refuses a gallery item with unknown media and names the item", async () => {
    const missing = "00000000-0000-4000-8000-000000000000";

    await expect(
      profile.createCaseStudy("routing-engine", {
        role,
        blocks: [markdown("Intro."), gallery({}, { imageId: missing })],
      }),
    ).resolves.toEqual({
      ok: false,
      reason: "unknown_media",
      field: "blocks.1.props.items.1.imageId",
    });
    expect(await profile.findCaseStudy("routing-engine")).toBeNull();
    expect(await countGalleryImages()).toBe(0);
  });

  it("refuses a PDF as a gallery image or its dark variant", async () => {
    await expect(
      profile.createExplorationCaseStudy("agent-lab", {
        role,
        blocks: [gallery({}, { imageId: document })],
      }),
    ).resolves.toEqual({
      ok: false,
      reason: "unsuitable_media",
      field: "blocks.0.props.items.1.imageId",
    });
    await expect(
      profile.createExplorationCaseStudy("agent-lab", {
        role,
        blocks: [gallery({ imageDarkId: document }, {})],
      }),
    ).resolves.toEqual({
      ok: false,
      reason: "unsuitable_media",
      field: "blocks.0.props.items.0.imageDarkId",
    });
  });

  it("keeps media shown in a gallery until its case study is gone", async () => {
    await profile.createCaseStudy("routing-engine", {
      role,
      blocks: [gallery({}, { imageId: other, imageDarkId: dark })],
    });

    await expect(profile.deleteMedia(other)).resolves.toEqual({ ok: false, reason: "referenced" });
    await expect(profile.deleteMedia(dark)).resolves.toEqual({ ok: false, reason: "referenced" });

    await profile.deleteCaseStudy("routing-engine");
    expect(await countGalleryImages()).toBe(0);
    await expect(profile.deleteMedia(dark)).resolves.toMatchObject({ ok: true });
    dark = (await profile.createMedia(image())).id;
  });

  it("refuses two blocks at the same position in the database itself", async () => {
    await profile.createCaseStudy("routing-engine", { role, blocks: [markdown("Only.")] });

    await expect(
      connection.db.execute(
        sql`INSERT INTO profile.case_study_blocks (case_study_id, position, type, props)
            SELECT case_study_id, position, type, props FROM profile.case_study_blocks`,
      ),
    ).rejects.toThrow();
  });
});
