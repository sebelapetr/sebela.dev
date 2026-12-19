import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { readDatabaseConfig } from "../../config.js";
import { openConnection, type Connection } from "../../connection.js";
import { createTemporaryDatabase, type TemporaryDatabase } from "../../testing.js";
import { createProfilePersistence, type PersonFields, type ProfilePersistence } from "./index.js";

/** The prose the services page shows, stored on the person. */
const servicesProse = {
  servicesIntro: "Ada connects **fictional** systems.",
  collaborationSteps: [
    { title: "Understand", description: "A short call." },
    { title: "Build", description: "In small steps." },
  ],
  servicesNote: "Software is practice; AI is newer.",
};

const fictional: PersonFields = {
  name: "Ada Example",
  headline: "Fictional engineer",
  shortBio: "A made-up person for tests.",
  longBio: null,
  location: "Nowhere",
  email: "ada@example.test",
  links: [{ label: "Site", url: "https://example.test" }],
  availability: null,
  careerStartedOn: "2010-09-01",
  ...servicesProse,
  experienceSummary: "Fictional systems for fictional teams.",
  assistantEvidence: {
    label: "Evaluated assistant",
    status: "Passing",
    items: [
      { value: "42/42", label: "test cases passed" },
      { value: "0", label: "leaked secrets" },
    ],
    link: { label: "Read the case study", href: "/projects/example" },
  },
  focusAreas: [
    { title: "Fictional systems", sentence: "Made-up services for made-up teams." },
    { title: "Example agents", sentence: "Assistants that only exist in tests." },
  ],
  alternateNames: ["Ada Exampel", "A. Example"],
  searchTitle: "Ada Example – Fictional Engineer",
  searchDescription: "A made-up engineer of fictional systems for tests.",
};

/** The fictional person's focus areas in the opposite order. */
const reorderedFocusAreas = [...fictional.focusAreas].reverse();

describe("profile persistence", () => {
  let database: TemporaryDatabase;
  let connection: Connection;
  let profile: ProfilePersistence;

  beforeAll(async () => {
    database = await createTemporaryDatabase(readDatabaseConfig(process.env));
    connection = openConnection(database.config);
    profile = createProfilePersistence(connection.db);
  });

  afterAll(async () => {
    await connection.close();
    await database.drop();
  });

  beforeEach(async () => {
    await profile.deletePerson();
  });

  it("finds nothing while there is no person", async () => {
    await expect(profile.findPerson()).resolves.toBeNull();
  });

  it("creates the person and reads it back with every field", async () => {
    const created = await profile.createPerson(fictional);

    expect(created.ok).toBe(true);
    const found = await profile.findPerson();
    expect(found).toMatchObject(fictional);
    expect(found?.createdAt).toBeInstanceOf(Date);
  });

  it("refuses a second person as a conflict", async () => {
    await profile.createPerson(fictional);

    await expect(profile.createPerson(fictional)).resolves.toEqual({
      ok: false,
      reason: "conflict",
    });
  });

  it("lets exactly one of concurrent creates succeed", async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }, () => profile.createPerson(fictional)),
    );

    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.filter((result) => !result.ok)).toHaveLength(4);
  });

  it("updates given fields, keeps id and createdAt and advances updatedAt", async () => {
    const created = await profile.createPerson(fictional);
    if (!created.ok) throw new Error("expected a person");

    const updated = await profile.updatePerson({
      headline: "Changed",
      longBio: "Long",
    });

    if (!updated.ok) throw new Error("expected the updated person");
    expect(updated.person).toMatchObject({ ...fictional, headline: "Changed", longBio: "Long" });
    expect(updated.person.id).toBe(created.person.id);
    expect(updated.person.createdAt).toEqual(created.person.createdAt);
    expect(updated.person.updatedAt.getTime()).toBeGreaterThan(created.person.updatedAt.getTime());
  });

  it("clears the experience summary and the assistant evidence", async () => {
    await profile.createPerson(fictional);

    const updated = await profile.updatePerson({
      experienceSummary: null,
      assistantEvidence: null,
    });

    if (!updated.ok) throw new Error("expected the updated person");
    expect(updated.person).toMatchObject({ experienceSummary: null, assistantEvidence: null });
    await expect(profile.findPerson()).resolves.toMatchObject({
      experienceSummary: null,
      assistantEvidence: null,
    });
  });

  it("replaces the focus areas in their order and clears them", async () => {
    await profile.createPerson(fictional);
    await expect(profile.updatePerson({ focusAreas: reorderedFocusAreas })).resolves.toMatchObject({
      ok: true,
      person: { focusAreas: reorderedFocusAreas },
    });
    await expect(profile.updatePerson({ focusAreas: [] })).resolves.toMatchObject({
      ok: true,
      person: { focusAreas: [] },
    });
    await expect(profile.findPerson()).resolves.toMatchObject({ focusAreas: [] });
  });

  it("stores the alternate names in their order and the search title and description, and clears them", async () => {
    await profile.createPerson(fictional);
    await expect(profile.findPerson()).resolves.toMatchObject({
      alternateNames: ["Ada Exampel", "A. Example"],
      searchTitle: "Ada Example – Fictional Engineer",
      searchDescription: "A made-up engineer of fictional systems for tests.",
    });

    const cleared = { alternateNames: [], searchTitle: null, searchDescription: null };
    await expect(profile.updatePerson(cleared)).resolves.toMatchObject({
      ok: true,
      person: cleared,
    });
    await expect(profile.findPerson()).resolves.toMatchObject(cleared);
  });

  it("keeps the CV logos off unless they are turned on", async () => {
    await profile.createPerson(fictional);
    await expect(profile.findPerson()).resolves.toMatchObject({ cvShowLogos: false });

    const turnedOn = { headline: fictional.headline, cvShowLogos: true };
    await expect(profile.updatePerson(turnedOn)).resolves.toMatchObject({
      ok: true,
      person: { cvShowLogos: true },
    });
    await expect(profile.findPerson()).resolves.toMatchObject({ cvShowLogos: true });
  });

  it("creates the person with the CV logos on", async () => {
    const withLogos = { ...fictional, cvShowLogos: true };
    await expect(profile.createPerson(withLogos)).resolves.toMatchObject({
      ok: true,
      person: { cvShowLogos: true },
    });
  });

  it("updates nothing while there is no person", async () => {
    await expect(profile.updatePerson({ headline: "Changed" })).resolves.toEqual({
      ok: false,
      reason: "not_found",
    });
  });

  it("deletes the person once", async () => {
    await profile.createPerson(fictional);

    await expect(profile.deletePerson()).resolves.toBe(true);
    await expect(profile.deletePerson()).resolves.toBe(false);
    await expect(profile.findPerson()).resolves.toBeNull();
  });
});
