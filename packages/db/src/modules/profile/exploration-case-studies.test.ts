import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { readDatabaseConfig } from "../../config.js";
import { openConnection, type Connection } from "../../connection.js";
import { createTemporaryDatabase, type TemporaryDatabase } from "../../testing.js";
import { createProfilePersistence, type ProfilePersistence } from "./index.js";

const narrative = {
  role: "Sole builder of a fictional weekend prototype.",
  blocks: [
    {
      type: "markdown",
      props: { text: "## Question\n\nCan a **fictional** agent plan its own evaluation loop?" },
    },
  ],
};

const exploration = (slug: string, position: number) => ({
  slug,
  name: slug,
  summary: "A fictional exploration.",
  status: "tested" as const,
  concepts: [],
  startedOn: "2025-01-01",
  endedOn: null,
  position,
  technologies: [],
  topics: [],
});

describe("exploration case-study persistence", () => {
  let database: TemporaryDatabase;
  let connection: Connection;
  let profile: ProfilePersistence;

  /** Counts every stored row of a table; the subject here is persistence integrity. */
  async function count(table: "case_studies" | "explorations") {
    const result = await connection.db.execute<{ count: string }>(
      sql`SELECT count(*) AS count FROM ${sql.identifier("profile")}.${sql.identifier(table)}`,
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
  });

  afterAll(async () => {
    await connection.close();
    await database.drop();
  });

  beforeEach(async () => {
    await connection.db.execute(sql`DELETE FROM profile.case_studies`);
    for (const { slug } of await profile.listExplorations()) await profile.deleteExploration(slug);
    await profile.createExploration(exploration("agent-lab", 0));
    await profile.createExploration(exploration("vector-bench", 1));
  });

  it("finds no case study while an exploration has none, and the exploration carries null", async () => {
    expect(await profile.findExplorationCaseStudy("agent-lab")).toBeNull();
    expect(await profile.findExplorationCaseStudy("unknown-exploration")).toBeNull();
    expect(await profile.findExploration("agent-lab")).toMatchObject({ caseStudy: null });
  });

  it("creates the case study of an exploration and returns it with the exploration's slug", async () => {
    const result = await profile.createExplorationCaseStudy("agent-lab", narrative);

    expect(result).toEqual({
      ok: true,
      caseStudy: {
        id: expect.any(String) as unknown,
        exploration: "agent-lab",
        ...narrative,
        createdAt: expect.any(Date) as unknown,
        updatedAt: expect.any(Date) as unknown,
      },
    });
    expect(await profile.findExplorationCaseStudy("agent-lab")).toEqual(
      result.ok ? result.caseStudy : undefined,
    );
  });

  it("puts the case study into its exploration and its exploration list entry", async () => {
    const created = await profile.createExplorationCaseStudy("agent-lab", narrative);
    const caseStudy = created.ok ? created.caseStudy : undefined;

    expect(await profile.findExploration("agent-lab")).toMatchObject({ caseStudy });
    expect(await profile.findExploration("vector-bench")).toMatchObject({ caseStudy: null });
    expect(await profile.listExplorations()).toMatchObject([{ caseStudy }, { caseStudy: null }]);
  });

  it("refuses a case study for an unknown exploration", async () => {
    expect(await profile.createExplorationCaseStudy("unknown-exploration", narrative)).toEqual({
      ok: false,
      reason: "unknown_exploration",
    });
    expect(await count("case_studies")).toBe(0);
  });

  it("keeps one case study per exploration, also for concurrent creates", async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }, (_, index) =>
        profile.createExplorationCaseStudy("agent-lab", {
          ...narrative,
          role: `Role ${String(index)}`,
        }),
      ),
    );

    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.filter((result) => !result.ok)).toEqual(
      Array.from({ length: 4 }, () => ({ ok: false, reason: "conflict" })),
    );
    expect(await count("case_studies")).toBe(1);
    expect(await profile.createExplorationCaseStudy("agent-lab", narrative)).toEqual({
      ok: false,
      reason: "conflict",
    });
  });

  it("keeps exploration and project case studies apart", async () => {
    await profile.createExplorationCaseStudy("agent-lab", narrative);
    const project = await profile.createCaseStudy("routing-engine", { ...narrative, role: "Lead" });

    expect(project).toMatchObject({ ok: true, caseStudy: { project: "routing-engine" } });
    expect(await profile.findCaseStudy("routing-engine")).toMatchObject({ role: "Lead" });
    expect(await profile.findExplorationCaseStudy("agent-lab")).toMatchObject({
      role: narrative.role,
    });
    expect((await profile.findProject("routing-engine"))?.caseStudy?.role).toBe("Lead");
    expect(await count("case_studies")).toBe(2);
  });

  it("refuses a stored case study with both owners or none", async () => {
    const insert = (owners: ReturnType<typeof sql>) =>
      connection.db.execute(
        sql`INSERT INTO profile.case_studies (project_id, exploration_id, role, body) ${owners}`,
      );

    await expect(insert(sql`VALUES (NULL, NULL, 'r', 'b')`)).rejects.toThrow();
    await expect(
      insert(sql`SELECT p.id, e.id, 'r', 'b' FROM profile.projects p, profile.explorations e
        WHERE p.slug = 'routing-engine' AND e.slug = 'agent-lab'`),
    ).rejects.toThrow();
    expect(await count("case_studies")).toBe(0);
  });

  it("changes only the given fields, keeps id and createdAt and advances updatedAt", async () => {
    const rewritten = [{ type: "callout", props: { tone: "note", text: "Rewritten." } }];
    const created = await profile.createExplorationCaseStudy("agent-lab", narrative);
    if (!created.ok) throw new Error("The case study was not created.");

    const updated = await profile.updateExplorationCaseStudy("agent-lab", {
      blocks: rewritten,
    });

    expect(updated).toEqual({
      ok: true,
      caseStudy: {
        ...created.caseStudy,
        blocks: rewritten,
        updatedAt: expect.any(Date) as unknown,
      },
    });
    if (!updated.ok) throw new Error("The case study was not updated.");
    expect(updated.caseStudy.updatedAt.getTime()).toBeGreaterThan(
      created.caseStudy.updatedAt.getTime(),
    );
  });

  it("updates nothing without a case study or an exploration", async () => {
    await profile.createCaseStudy("routing-engine", narrative);

    expect(await profile.updateExplorationCaseStudy("agent-lab", { role: "x" })).toEqual({
      ok: false,
      reason: "not_found",
    });
    expect(await profile.updateExplorationCaseStudy("routing-engine", { role: "x" })).toEqual({
      ok: false,
      reason: "not_found",
    });
    expect((await profile.findCaseStudy("routing-engine"))?.role).toBe(narrative.role);
  });

  it("deletes the case study once and leaves its exploration intact", async () => {
    await profile.createExplorationCaseStudy("agent-lab", narrative);

    expect(await profile.deleteExplorationCaseStudy("agent-lab")).toEqual({ ok: true });
    expect(await profile.deleteExplorationCaseStudy("agent-lab")).toEqual({
      ok: false,
      reason: "not_found",
    });
    expect(await profile.deleteExplorationCaseStudy("unknown-exploration")).toEqual({
      ok: false,
      reason: "not_found",
    });
    expect(await profile.findExploration("agent-lab")).toMatchObject({ caseStudy: null });
    expect(await count("explorations")).toBe(2);
  });

  it("refuses to delete an exploration that has a case study, and keeps both", async () => {
    await profile.createExplorationCaseStudy("agent-lab", narrative);

    expect(await profile.deleteExploration("agent-lab")).toEqual({
      ok: false,
      reason: "referenced",
    });
    expect(await count("explorations")).toBe(2);
    expect(await count("case_studies")).toBe(1);

    await profile.deleteExplorationCaseStudy("agent-lab");
    expect(await profile.deleteExploration("agent-lab")).toEqual({ ok: true });
  });
});
