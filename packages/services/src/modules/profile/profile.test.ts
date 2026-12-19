import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { PersonSchema, type PersonCreate } from "@sebela/contracts";
import { createPersistence, readDatabaseConfig, type Persistence } from "@sebela/db";
import { createTemporaryDatabase, type TemporaryDatabase } from "@sebela/db/testing";

import { DomainError } from "../../errors.js";
import { createProfileService, type ProfileService } from "./index.js";

const fictional: PersonCreate = {
  name: "Ada Example",
  headline: "Fictional engineer",
  shortBio: "A made-up person for tests.",
  longBio: null,
  location: null,
  email: "ada@example.test",
  links: [{ label: "Site", url: "https://example.test" }],
  availability: null,
  careerStartedOn: "2010-09-01",
  servicesIntro: null,
  collaborationSteps: [],
  servicesNote: null,
  experienceSummary: null,
  assistantEvidence: null,
  focusAreas: [],
  alternateNames: [],
  searchTitle: null,
  searchDescription: null,
  photoId: null,
  cvPdfId: null,
  cvShowLogos: false,
};

describe("profile service", () => {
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
    await profile.deletePerson().catch(() => undefined);
  });

  it("reports a missing person as not found", async () => {
    await expect(profile.getPerson()).rejects.toMatchObject({ code: "not_found" });
    await expect(profile.getPerson()).rejects.toBeInstanceOf(DomainError);
  });

  it("creates the person in the contract shape and reads it back", async () => {
    const created = await profile.createPerson(fictional);

    expect(PersonSchema.parse(created)).toEqual(created);
    expect(created).toMatchObject(fictional);
    await expect(profile.getPerson()).resolves.toEqual(created);
  });

  it("refuses a second person as a conflict", async () => {
    await profile.createPerson(fictional);

    await expect(profile.createPerson(fictional)).rejects.toMatchObject({ code: "conflict" });
  });

  it("changes only the given fields and keeps id and createdAt", async () => {
    const created = await profile.createPerson(fictional);

    const updated = await profile.updatePerson({ headline: "Changed", email: null });

    expect(updated).toMatchObject({ ...fictional, headline: "Changed", email: null });
    expect(updated.id).toBe(created.id);
    expect(updated.createdAt).toBe(created.createdAt);
    expect(Date.parse(updated.updatedAt)).toBeGreaterThan(Date.parse(created.updatedAt));
  });

  it("sets and clears the experience summary and the assistant evidence", async () => {
    await profile.createPerson(fictional);
    const assistantEvidence = {
      label: "Evaluated assistant",
      status: "Passing",
      items: [
        { value: "42/42", label: "test cases passed" },
        { value: "0", label: "leaked secrets" },
        { value: "1.2 s", label: "median first token" },
      ],
      link: { label: "Read the case study", href: "/projects/example#evaluation" },
    };

    const set = await profile.updatePerson({
      experienceSummary: "Fictional systems for fictional teams.",
      assistantEvidence,
    });

    expect(PersonSchema.parse(set)).toEqual(set);
    expect(set).toMatchObject({
      experienceSummary: "Fictional systems for fictional teams.",
      assistantEvidence,
    });
    await expect(profile.getPerson()).resolves.toEqual(set);
    await expect(
      profile.updatePerson({ experienceSummary: null, assistantEvidence: null }),
    ).resolves.toMatchObject({ experienceSummary: null, assistantEvidence: null });
  });

  it("sets and clears the alternate names and the search title and description", async () => {
    await profile.createPerson(fictional);
    const change = {
      alternateNames: ["Ada Exampel", "A. Example"],
      searchTitle: "Ada Example – Fictional Engineer",
      searchDescription: "A made-up engineer of fictional systems for tests.",
    };

    const set = await profile.updatePerson(change);

    expect(PersonSchema.parse(set)).toEqual(set);
    expect(set).toMatchObject(change);
    await expect(profile.getPerson()).resolves.toEqual(set);
    await expect(
      profile.updatePerson({ alternateNames: [], searchTitle: null, searchDescription: null }),
    ).resolves.toMatchObject({ alternateNames: [], searchTitle: null, searchDescription: null });
  });

  it("refuses an alternate name equal to the stored name, ignoring case", async () => {
    await profile.createPerson(fictional);

    await expect(profile.updatePerson({ alternateNames: ["ada EXAMPLE"] })).rejects.toMatchObject({
      code: "validation_failed",
      fields: [{ path: "alternateNames.0", message: expect.any(String) as unknown }],
    });
    await expect(profile.getPerson()).resolves.toMatchObject({ alternateNames: [] });
  });

  it("refuses a new name equal to a stored alternate name", async () => {
    await profile.createPerson({ ...fictional, alternateNames: ["A. Example", "Ada Exampel"] });

    await expect(profile.updatePerson({ name: "Ada Exampel" })).rejects.toMatchObject({
      code: "validation_failed",
      fields: [{ path: "alternateNames.1", message: expect.any(String) as unknown }],
    });
    await expect(profile.getPerson()).resolves.toMatchObject({ name: fictional.name });
  });

  it("shows no logos on the CV until the switch is turned on", async () => {
    const created = await profile.createPerson(fictional);
    expect(created.cvShowLogos).toBe(false);

    await expect(profile.updatePerson({ cvShowLogos: true })).resolves.toMatchObject({
      cvShowLogos: true,
      headline: fictional.headline,
    });
    await expect(profile.getPerson()).resolves.toMatchObject({ cvShowLogos: true });
  });

  it("reports updating or deleting a missing person as not found", async () => {
    await expect(profile.updatePerson({ headline: "Changed" })).rejects.toMatchObject({
      code: "not_found",
    });
    await expect(profile.deletePerson()).rejects.toMatchObject({ code: "not_found" });
  });

  it("deletes the person", async () => {
    await profile.createPerson(fictional);

    await profile.deletePerson();

    await expect(profile.getPerson()).rejects.toMatchObject({ code: "not_found" });
  });
});
