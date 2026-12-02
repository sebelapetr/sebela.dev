import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  ExplorationCaseStudySchema,
  ExplorationListSchema,
  ExplorationSchema,
  type ExplorationCreate,
} from "@sebela/contracts";
import { createPersistence, readDatabaseConfig, type Persistence } from "@sebela/db";
import { createTemporaryDatabase, type TemporaryDatabase } from "@sebela/db/testing";

import { DomainError } from "../../errors.js";
import { createProfileService, type ProfileService } from "./index.js";

const narrative = {
  role: "Sole builder of a fictional weekend prototype.",
  blocks: [
    {
      type: "markdown" as const,
      props: { text: "## Question\n\nCan a **fictional** agent plan its own evaluation loop?" },
    },
  ],
};

const exploration = (slug: string, position: number): ExplorationCreate => ({
  slug,
  name: slug,
  summary: "A fictional exploration.",
  status: "tested",
  concepts: [],
  startedOn: "2025-01-01",
  endedOn: null,
  position,
  technologies: [],
  topics: [],
  selectedForHomepage: false,
  homepagePosition: null,
  coverId: null,
  coverDarkId: null,
  homepageCard: null,
});

describe("exploration case-study service", () => {
  let database: TemporaryDatabase;
  let persistence: Persistence;
  let profile: ProfileService;

  beforeAll(async () => {
    database = await createTemporaryDatabase(readDatabaseConfig(process.env));
    persistence = createPersistence(database.config);
    profile = createProfileService(persistence.profile);
  });

  afterAll(async () => {
    await persistence.close();
    await database.drop();
  });

  beforeEach(async () => {
    for (const { slug, caseStudy } of await persistence.profile.listExplorations()) {
      if (caseStudy) await persistence.profile.deleteExplorationCaseStudy(slug);
      await persistence.profile.deleteExploration(slug);
    }
    await profile.createExploration(exploration("agent-lab", 0));
    await profile.createExploration(exploration("vector-bench", 1));
  });

  it("creates the case study in the contract shape and reads it back", async () => {
    const created = await profile.createExplorationCaseStudy("agent-lab", narrative);

    expect(ExplorationCaseStudySchema.parse(created)).toEqual(created);
    expect(created).toMatchObject({ exploration: "agent-lab", ...narrative });
    await expect(profile.getExplorationCaseStudy("agent-lab")).resolves.toEqual(created);
  });

  it("delivers the case study with its exploration and in the exploration list", async () => {
    const created = await profile.createExplorationCaseStudy("agent-lab", narrative);

    const read = await profile.getExploration("agent-lab");
    expect(ExplorationSchema.parse(read)).toEqual(read);
    expect(read.caseStudy).toEqual(created);
    await expect(profile.getExploration("vector-bench")).resolves.toMatchObject({
      caseStudy: null,
    });
    const listed = await profile.listExplorations();
    expect(ExplorationListSchema.parse(listed)).toEqual(listed);
    expect(listed.map((record) => record.caseStudy)).toEqual([created, null]);
  });

  it("refuses a second case study for the same exploration as a conflict", async () => {
    await profile.createExplorationCaseStudy("agent-lab", narrative);

    await expect(profile.createExplorationCaseStudy("agent-lab", narrative)).rejects.toMatchObject({
      code: "conflict",
      message: 'The exploration "agent-lab" already has a case study.',
    });
  });

  it("keeps exactly one of concurrent creates", async () => {
    const results = await Promise.allSettled(
      Array.from({ length: 4 }, () =>
        profile.createExplorationCaseStudy("vector-bench", narrative),
      ),
    );

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    for (const result of results.filter((entry) => entry.status === "rejected")) {
      expect(result.reason).toMatchObject({ code: "conflict" });
    }
  });

  it("answers not_found for an unknown exploration or a missing case study", async () => {
    await expect(profile.getExplorationCaseStudy("agent-lab")).rejects.toBeInstanceOf(DomainError);
    await expect(profile.getExplorationCaseStudy("agent-lab")).rejects.toMatchObject({
      code: "not_found",
      message: 'The exploration "agent-lab" has no case study.',
    });
    await expect(profile.getExplorationCaseStudy("missing")).rejects.toMatchObject({
      code: "not_found",
    });
    await expect(profile.createExplorationCaseStudy("missing", narrative)).rejects.toMatchObject({
      code: "not_found",
      message: 'There is no exploration "missing".',
    });
    await expect(
      profile.updateExplorationCaseStudy("agent-lab", { role: "x" }),
    ).rejects.toMatchObject({ code: "not_found" });
    await expect(profile.deleteExplorationCaseStudy("agent-lab")).rejects.toMatchObject({
      code: "not_found",
    });
  });

  it("changes only the given fields, ignores undefined ones and advances updatedAt", async () => {
    const created = await profile.createExplorationCaseStudy("agent-lab", narrative);

    const updated = await profile.updateExplorationCaseStudy("agent-lab", {
      blocks: [{ type: "markdown" as const, props: { text: "Shorter." } }],
      role: undefined,
    });

    expect(updated).toMatchObject({
      id: created.id,
      role: narrative.role,
      blocks: [{ type: "markdown" as const, props: { text: "Shorter." } }],
    });
    expect(updated.createdAt).toBe(created.createdAt);
    expect(Date.parse(updated.updatedAt)).toBeGreaterThan(Date.parse(created.updatedAt));
  });

  it("removes the case study and leaves the exploration", async () => {
    await profile.createExplorationCaseStudy("agent-lab", narrative);

    await profile.deleteExplorationCaseStudy("agent-lab");

    await expect(profile.getExploration("agent-lab")).resolves.toMatchObject({ caseStudy: null });
    await expect(profile.getExplorationCaseStudy("agent-lab")).rejects.toMatchObject({
      code: "not_found",
    });
  });

  it("refuses to delete an exploration with a case study as a conflict naming the case study", async () => {
    await profile.createExplorationCaseStudy("agent-lab", narrative);

    await expect(profile.deleteExploration("agent-lab")).rejects.toMatchObject({
      code: "conflict",
      message: expect.stringContaining("case study") as unknown,
    });
    await expect(profile.getExplorationCaseStudy("agent-lab")).resolves.toMatchObject(narrative);
  });
});
