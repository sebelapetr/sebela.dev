import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { PersonSchema, type Person } from "@sebela/contracts";

import type { WriteEvent } from "./app.js";
import {
  anyText,
  bearer,
  connection,
  json,
  openTestBackend,
  person,
  type TestBackend,
} from "./test-support.js";

/** Fictional evaluation evidence of the website's assistant. */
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

describe("the person API", () => {
  let backend: TestBackend;
  let auth: Record<string, string>;

  beforeAll(async () => {
    backend = await openTestBackend();
    auth = bearer((await backend.services.apiKeys.createKey("person routes")).key);
  });

  afterAll(async () => {
    await backend.close();
  });

  beforeEach(async () => {
    await backend.services.profile.deletePerson().catch(() => undefined);
  });

  const request = async (method: string, init: RequestInit = {}) =>
    backend.api().app.request("/v1/person", { method, ...init }, connection());

  it("reads nothing while there is no person, without a key", async () => {
    const response = await request("GET");

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: { code: "not_found", message: anyText },
    });
  });

  it("creates the person with every non-media field, and reads it publicly", async () => {
    const full = {
      ...person,
      longBio: "A longer story.",
      location: "Example City",
      email: "alex@example.com",
      links: [
        { label: "Code", url: "https://code.example.com/alex" },
        { label: "Blog", url: "https://blog.example.com" },
      ],
      availability: "Open to projects from 2031.",
      careerStartedOn: "2015-09-01",
      servicesIntro: "I help **fictional** teams connect their systems.",
      collaborationSteps: [
        { title: "Understand the problem", description: "A short call." },
        { title: "Handover & support", description: "Documentation and deployment." },
      ],
      servicesNote: "Software is long-standing practice; the AI offering is newer.",
      experienceSummary:
        "Fictional systems for fictional logistics teams, lately with evaluated AI.",
      assistantEvidence,
      focusAreas: [
        { title: "Harbour systems", sentence: "Fictional software that keeps ships on time." },
        { title: "Evaluated AI", sentence: "Assistants measured before they ship." },
      ],
      alternateNames: ["Alex Exampel"],
      searchTitle: "Alex Example – Fictional Platform Engineer",
      searchDescription: "Fictional platform engineer building reliable systems and evaluated AI.",
    };

    const created = await request("POST", json(full, auth));
    expect(created.status).toBe(201);
    expect(created.headers.get("location")).toBe("/v1/person");
    const body = PersonSchema.parse(await created.json());
    expect(body).toMatchObject(full);
    expect(Object.keys(body).sort()).toEqual(
      [
        ...Object.keys(full),
        "id",
        "photoId",
        "cvPdfId",
        "cvShowLogos",
        "createdAt",
        "updatedAt",
      ].sort(),
    );
    expect(body).toMatchObject({ photoId: null, cvPdfId: null, cvShowLogos: false });

    const read = await request("GET");
    expect(read.status).toBe(200);
    expect(read.headers.get("content-type")).toMatch(/^application\/json/);
    expect(await read.json()).toEqual(body);
  });

  it("fills unset optional fields as empty", async () => {
    const created = await request("POST", json(person, auth));

    expect(await created.json()).toMatchObject({
      longBio: null,
      location: null,
      email: null,
      links: [],
      availability: null,
      careerStartedOn: null,
      servicesIntro: null,
      collaborationSteps: [],
      servicesNote: null,
      experienceSummary: null,
      assistantEvidence: null,
      focusAreas: [],
      alternateNames: [],
      searchTitle: null,
      searchDescription: null,
    });
  });

  it("replaces the alternate names and sets, keeps and clears the search title and description", async () => {
    await request("POST", json(person, auth));
    const change = {
      alternateNames: ["Alex Exampel", "A. Example"],
      searchTitle: "Alex Example – Fictional Platform Engineer",
      searchDescription: "Fictional platform engineer building reliable systems.",
    };

    const set = await request("PATCH", json(change, auth));
    expect(set.status).toBe(200);
    expect(await set.json()).toMatchObject(change);

    await request("PATCH", json({ headline: "Another headline" }, auth));
    expect(await (await request("GET")).json()).toMatchObject(change);

    const cleared = await request(
      "PATCH",
      json({ alternateNames: [], searchTitle: null, searchDescription: null }, auth),
    );
    expect(await cleared.json()).toMatchObject({
      alternateNames: [],
      searchTitle: null,
      searchDescription: null,
    });
    expect(await (await request("GET")).json()).toMatchObject({
      alternateNames: [],
      searchTitle: null,
      searchDescription: null,
    });
  });

  it("replaces the focus areas with a list, keeps them when absent and clears them with []", async () => {
    await request("POST", json(person, auth));
    const focusAreas = [
      { title: "Second area", sentence: "Shown first." },
      { title: "First area", sentence: "Shown second." },
    ];

    const set = await request("PATCH", json({ focusAreas }, auth));
    expect(set.status).toBe(200);
    expect(await set.json()).toMatchObject({ focusAreas });

    await request("PATCH", json({ headline: "Another headline" }, auth));
    expect(await (await request("GET")).json()).toMatchObject({ focusAreas });

    const replaced = await request("PATCH", json({ focusAreas: focusAreas.slice(1) }, auth));
    expect(await replaced.json()).toMatchObject({ focusAreas: focusAreas.slice(1) });

    const cleared = await request("PATCH", json({ focusAreas: [] }, auth));
    expect(await cleared.json()).toMatchObject({ focusAreas: [] });
    expect(await (await request("GET")).json()).toMatchObject({ focusAreas: [] });
  });

  it("sets and clears the experience summary and the assistant evidence", async () => {
    await request("POST", json(person, auth));
    const twoItems = { ...assistantEvidence, items: assistantEvidence.items.slice(0, 2) };
    const change = { experienceSummary: "x".repeat(300), assistantEvidence: twoItems };

    const set = await request("PATCH", json(change, auth));

    expect(set.status).toBe(200);
    expect(await set.json()).toMatchObject(change);
    expect(await (await request("GET")).json()).toMatchObject(change);
    const cleared = await request(
      "PATCH",
      json({ experienceSummary: null, assistantEvidence: null }, auth),
    );
    expect(await cleared.json()).toMatchObject({
      experienceSummary: null,
      assistantEvidence: null,
    });
  });

  const evidence = (change: Record<string, unknown>) => ({
    assistantEvidence: { ...assistantEvidence, ...change },
  });

  it.each([
    [
      "an experience summary over 300 characters",
      { experienceSummary: "x".repeat(301) },
      "experienceSummary",
    ],
    ["six alternate names", { alternateNames: ["A", "B", "C", "D", "E", "F"] }, "alternateNames"],
    ["an empty alternate name", { alternateNames: ["  "] }, "alternateNames.0"],
    ["a search title over 60 characters", { searchTitle: "x".repeat(61) }, "searchTitle"],
    [
      "a search description over 160 characters",
      { searchDescription: "x".repeat(161) },
      "searchDescription",
    ],
    [
      "seven focus areas",
      { focusAreas: Array.from({ length: 7 }, () => ({ title: "Area", sentence: "x" })) },
      "focusAreas",
    ],
    [
      "a focus area title over 60 characters",
      { focusAreas: [{ title: "x".repeat(61), sentence: "x" }] },
      "focusAreas.0.title",
    ],
    [
      "a focus area sentence over 240 characters",
      { focusAreas: [{ title: "Area", sentence: "x".repeat(241) }] },
      "focusAreas.0.sentence",
    ],
    [
      "a focus area with an unexpected field",
      { focusAreas: [{ title: "Area", sentence: "x", href: "/services" }] },
      "focusAreas.0",
    ],
    [
      "one evidence item",
      evidence({ items: assistantEvidence.items.slice(0, 1) }),
      "assistantEvidence.items",
    ],
    [
      "four evidence items",
      evidence({ items: [...assistantEvidence.items, { value: "3", label: "runs" }] }),
      "assistantEvidence.items",
    ],
    [
      "an evidence label over 60 characters",
      evidence({ label: "x".repeat(61) }),
      "assistantEvidence.label",
    ],
    [
      "an evidence status over 30 characters",
      evidence({ status: "x".repeat(31) }),
      "assistantEvidence.status",
    ],
    [
      "an evidence value over 20 characters",
      evidence({ items: [{ value: "x".repeat(21), label: "a" }, assistantEvidence.items[1]] }),
      "assistantEvidence.items.0.value",
    ],
    [
      "an evidence item label over 40 characters",
      evidence({ items: [{ value: "1", label: "x".repeat(41) }, assistantEvidence.items[1]] }),
      "assistantEvidence.items.0.label",
    ],
    [
      "an evidence link label over 60 characters",
      evidence({ link: { label: "x".repeat(61), href: "/projects" } }),
      "assistantEvidence.link.label",
    ],
    [
      "an external evidence link",
      evidence({ link: { label: "Case study", href: "https://example.com/case-study" } }),
      "assistantEvidence.link.href",
    ],
    [
      "a protocol-relative evidence link",
      evidence({ link: { label: "Case study", href: "//example.com/case-study" } }),
      "assistantEvidence.link.href",
    ],
    [
      "a script evidence link",
      evidence({ link: { label: "Case study", href: "javascript:alert(1)" } }),
      "assistantEvidence.link.href",
    ],
  ])("refuses %s with the field", async (_, change, field) => {
    await request("POST", json(person, auth));

    const response = await request("PATCH", json(change, auth));

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: {
        code: "validation_failed",
        fields: expect.arrayContaining([expect.objectContaining({ path: field })]) as unknown,
      },
    });
    expect(await (await request("GET")).json()).toMatchObject({ assistantEvidence: null });
  });

  it("refuses a second person with a conflict, also when creates race", async () => {
    const responses = await Promise.all(
      Array.from({ length: 5 }, () => request("POST", json(person, auth))),
    );

    expect(responses.map((response) => response.status).sort()).toEqual([201, 409, 409, 409, 409]);
    const conflict = responses.find((response) => response.status === 409);
    expect(await conflict?.json()).toEqual({
      error: { code: "conflict", message: anyText },
    });
  });

  it("updates only the given fields, keeping the id and the creation time", async () => {
    const created = (await (await request("POST", json(person, auth))).json()) as Person;

    const updated = await request("PATCH", json({ headline: "Staff engineer", email: null }, auth));

    expect(updated.status).toBe(200);
    const body = (await updated.json()) as Person;
    expect(body).toMatchObject({
      ...person,
      headline: "Staff engineer",
      email: null,
      id: created.id,
      createdAt: created.createdAt,
    });
    expect(Date.parse(body.updatedAt)).toBeGreaterThan(Date.parse(created.updatedAt));
  });

  it("answers an update or delete without a person with not found", async () => {
    for (const response of [
      await request("PATCH", json({ headline: "Nobody" }, auth)),
      await request("DELETE", { headers: auth }),
    ]) {
      expect(response.status).toBe(404);
      expect(await response.json()).toMatchObject({ error: { code: "not_found" } });
    }
  });

  it("deletes the person with an empty response", async () => {
    await request("POST", json(person, auth));

    const deleted = await request("DELETE", { headers: auth });

    expect(deleted.status).toBe(204);
    expect(await deleted.text()).toBe("");
    expect((await request("GET")).status).toBe(404);
  });

  it("reports each successful write to the notification point, and nothing else", async () => {
    const events: WriteEvent[] = [];
    const { app } = backend.api({
      onWrite: (event) => {
        events.push(event);
        return Promise.resolve();
      },
    });
    const send = (method: string, init: RequestInit = {}) =>
      app.request("/v1/person", { method, ...init }, connection());

    await send("POST", json(person, auth));
    await send("POST", json(person, auth));
    await send("PATCH", json({ headline: "Changed" }));
    await send("PATCH", json({ headline: "Changed" }, auth));
    await send("GET");
    await send("DELETE", { headers: auth });

    expect(events.map((event) => `${event.method} ${event.path}`)).toEqual([
      "POST /v1/person",
      "PATCH /v1/person",
      "DELETE /v1/person",
    ]);
    expect(events.map((event) => event.change)).toEqual(
      ["created", "updated", "deleted"].map((action) => ({
        domain: "person",
        record: null,
        action,
      })),
    );
  });
});
