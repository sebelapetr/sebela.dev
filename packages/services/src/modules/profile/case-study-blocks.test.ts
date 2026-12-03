import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  CaseStudySchema,
  ExplorationCaseStudySchema,
  type CaseStudyCreate,
  type ContentBlock,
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

describe("case-study blocks", () => {
  let database: TemporaryDatabase;
  let persistence: Persistence;
  let profile: ProfileService;
  let lightId: string;
  let darkId: string;
  let pdfId: string;

  const figure = (overrides: Partial<Extract<ContentBlock, { type: "figure" }>["props"]> = {}) =>
    ({
      type: "figure",
      props: {
        imageId: lightId,
        imageDarkId: null,
        alt: "A fictional route map.",
        caption: "The fictional route map.",
        ...overrides,
      },
    }) satisfies ContentBlock;

  const markdown = (text: string) => ({ type: "markdown", props: { text } }) satisfies ContentBlock;

  const composed = (): ContentBlock[] => [
    markdown("## Context\n\nA **fictional** dispatcher planned routes by hand."),
    figure({ imageDarkId: darkId }),
    {
      type: "metrics",
      props: {
        heading: "Results",
        items: [
          { value: "−38 %", label: "Late deliveries", detail: "Fictional" },
          { value: "120/120", label: "Routes planned" },
        ],
      },
    },
    { type: "callout", props: { tone: "result", heading: "Lesson", text: "Plans beat guesses." } },
    markdown("## Outcome\n\nThe fictional fleet stayed on time."),
  ];

  const withBlocks = (blocks: unknown[]): CaseStudyCreate => ({
    role: "Sole builder of a fictional prototype.",
    blocks: blocks as ContentBlock[],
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
      coverId: null,
      coverDarkId: null,
      homepageCard: null,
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
      coverId: null,
      coverDarkId: null,
      homepageCard: null,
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

  it("stores the blocks of a project's case study in order and reads them back", async () => {
    const blocks = composed();

    const created = await profile.createCaseStudy("routing-engine", withBlocks(blocks));

    expect(CaseStudySchema.parse(created)).toEqual(created);
    expect(created.blocks).toEqual(blocks);
    await expect(profile.getCaseStudy("routing-engine")).resolves.toEqual(created);
    await expect(profile.getProject("routing-engine")).resolves.toMatchObject({
      caseStudy: { blocks },
    });
  });

  it("stores the blocks of an exploration's case study and reads them with it", async () => {
    const blocks = [figure(), markdown("A fictional loop.")];

    const created = await profile.createExplorationCaseStudy("agent-lab", withBlocks(blocks));

    expect(ExplorationCaseStudySchema.parse(created)).toEqual(created);
    expect(created.blocks).toEqual(blocks);
    await expect(profile.getExploration("agent-lab")).resolves.toMatchObject({
      caseStudy: { blocks },
    });
  });

  it("replaces the blocks with a sent list and keeps them when it is omitted", async () => {
    await profile.createCaseStudy("routing-engine", withBlocks(composed()));

    const kept = await profile.updateCaseStudy("routing-engine", { role: "Architect" });
    expect(kept.blocks).toEqual(composed());

    const replaced = await profile.updateCaseStudy("routing-engine", {
      blocks: [markdown("Only this.")],
    });
    expect(replaced.blocks).toEqual([markdown("Only this.")]);
  });

  it.each([
    ["an unknown block type", [{ type: "html", props: { html: "<p>Hi</p>" } }]],
    ["a script prop", [{ type: "markdown", props: { text: "Hi", script: "alert(1)" } }]],
    [
      "an outside image address",
      [
        {
          type: "figure",
          props: { src: "https://images.example.test/a.png", alt: "A", caption: "B" },
        },
      ],
    ],
    [
      "a Markdown image",
      [{ type: "markdown", props: { text: "![A](https://example.test/a.png)" } }],
    ],
    ["no blocks", []],
  ])("refuses %s before anything is written", async (_, blocks) => {
    const { code, paths } = await refusal(
      profile.createCaseStudy("routing-engine", withBlocks(blocks)),
    );

    expect(code).toBe("validation_failed");
    expect(paths?.every((path) => path.startsWith("blocks"))).toBe(true);
    await expect(profile.getCaseStudy("routing-engine")).rejects.toMatchObject({
      code: "not_found",
    });
  });

  it("refuses invalid props in an update, naming the block", async () => {
    await profile.createCaseStudy("routing-engine", withBlocks(composed()));

    const { code, paths } = await refusal(
      profile.updateExplorationCaseStudy("agent-lab", {
        blocks: [markdown("Fine."), { type: "callout", props: { tone: "loud", text: "x" } }],
      } as never),
    );
    expect(code).toBe("validation_failed");
    expect(paths?.[0]).toMatch(/^blocks\.1\./);

    const refused = await refusal(
      profile.updateCaseStudy("routing-engine", {
        blocks: [{ type: "video", props: {} }],
      } as never),
    );
    expect(refused.code).toBe("validation_failed");
    await expect(profile.getCaseStudy("routing-engine")).resolves.toMatchObject({
      blocks: composed(),
    });
  });

  it("refuses a figure naming missing media or a PDF, naming the field", async () => {
    await expect(
      refusal(
        profile.createCaseStudy(
          "routing-engine",
          withBlocks([markdown("Intro."), figure({ imageId: unknown })]),
        ),
      ),
    ).resolves.toEqual({ code: "validation_failed", paths: ["blocks.1.props.imageId"] });
    await expect(
      refusal(
        profile.createExplorationCaseStudy(
          "agent-lab",
          withBlocks([figure({ imageDarkId: pdfId })]),
        ),
      ),
    ).resolves.toEqual({ code: "validation_failed", paths: ["blocks.0.props.imageDarkId"] });
    await expect(profile.getCaseStudy("routing-engine")).rejects.toMatchObject({
      code: "not_found",
    });

    await profile.createCaseStudy("routing-engine", withBlocks([figure()]));
    await expect(
      refusal(profile.updateCaseStudy("routing-engine", { blocks: [figure({ imageId: pdfId })] })),
    ).resolves.toEqual({ code: "validation_failed", paths: ["blocks.0.props.imageId"] });
  });

  describe("a gallery", () => {
    const item = (at: number, overrides: Record<string, unknown> = {}) => ({
      imageId: lightId,
      imageDarkId: null,
      alt: `Fictional screen ${String(at)}.`,
      caption: `Screen ${String(at)}.`,
      ...overrides,
    });
    const gallery = (items: Record<string, unknown>[], props: Record<string, unknown> = {}) => ({
      type: "gallery",
      props: { layout: "grid", items, ...props },
    });

    it("stores its items in order and reads them back, the dark variant optional", async () => {
      const blocks = [
        markdown("Intro."),
        gallery(
          [item(0, { imageDarkId: darkId }), item(1, { imageId: darkId, caption: undefined })],
          {
            layout: "row",
            heading: "Screens",
          },
        ),
      ];

      const created = await profile.createCaseStudy("routing-engine", withBlocks(blocks));

      expect(CaseStudySchema.parse(created)).toEqual(created);
      expect(created.blocks).toEqual(JSON.parse(JSON.stringify(blocks)));
      await expect(profile.getCaseStudy("routing-engine")).resolves.toEqual(created);
    });

    it("fills the defaults when the dark variant and layout are left out", async () => {
      const created = await profile.createExplorationCaseStudy(
        "agent-lab",
        withBlocks([
          {
            type: "gallery",
            props: {
              items: [
                { imageId: lightId, alt: "One." },
                { imageId: darkId, alt: "Two." },
              ],
            },
          },
        ] as never),
      );

      expect(created.blocks).toEqual([
        {
          type: "gallery",
          props: {
            layout: "grid",
            items: [
              { imageId: lightId, imageDarkId: null, alt: "One." },
              { imageId: darkId, imageDarkId: null, alt: "Two." },
            ],
          },
        },
      ]);
    });

    it.each([
      ["one item", () => [item(0)], "blocks.0.props.items"],
      ["nine items", () => Array.from({ length: 9 }, (_, at) => item(at)), "blocks.0.props.items"],
      [
        "an item without alt text",
        () => [item(0), item(1, { alt: undefined })],
        "blocks.0.props.items.1.alt",
      ],
      [
        "a caption over 140 characters",
        () => [item(0, { caption: "c".repeat(141) }), item(1)],
        "blocks.0.props.items.0.caption",
      ],
    ])(
      "refuses %s, naming the field, before anything is written",
      async (_, items: () => Record<string, unknown>[], path) => {
        await expect(
          refusal(
            profile.createCaseStudy("routing-engine", withBlocks([gallery(items())] as never)),
          ),
        ).resolves.toEqual({ code: "validation_failed", paths: [path] });
        await expect(profile.getCaseStudy("routing-engine")).rejects.toMatchObject({
          code: "not_found",
        });
      },
    );

    it("refuses a PDF or missing media in an item, naming the item's field", async () => {
      await expect(
        refusal(
          profile.createCaseStudy(
            "routing-engine",
            withBlocks([
              markdown("Intro."),
              gallery([item(0), item(1, { imageId: pdfId })]),
            ] as never),
          ),
        ),
      ).resolves.toEqual({ code: "validation_failed", paths: ["blocks.1.props.items.1.imageId"] });
      await expect(
        refusal(
          profile.createCaseStudy(
            "routing-engine",
            withBlocks([gallery([item(0, { imageDarkId: unknown }), item(1)])] as never),
          ),
        ),
      ).resolves.toEqual({
        code: "validation_failed",
        paths: ["blocks.0.props.items.0.imageDarkId"],
      });
    });

    it("keeps media a gallery shows from being deleted", async () => {
      await profile.createCaseStudy(
        "routing-engine",
        withBlocks([gallery([item(0), item(1, { imageId: darkId })])] as never),
      );

      await expect(persistence.profile.deleteMedia(darkId)).resolves.toEqual({
        ok: false,
        reason: "referenced",
      });
    });
  });

  it("keeps media a figure shows from being deleted", async () => {
    await profile.createCaseStudy("routing-engine", withBlocks([figure()]));

    await expect(persistence.profile.deleteMedia(lightId)).resolves.toEqual({
      ok: false,
      reason: "referenced",
    });
  });

  it("leaves out a stored block the contract does not accept", async () => {
    const stored = await persistence.profile.createCaseStudy("routing-engine", {
      role: "Fictional builder.",
      blocks: [
        { type: "markdown", props: { text: "Kept." } },
        { type: "retired", props: { anything: true } },
        { type: "callout", props: { tone: "loud", text: "Broken." } },
      ],
    });
    expect(stored.ok).toBe(true);

    await expect(profile.getCaseStudy("routing-engine")).resolves.toMatchObject({
      blocks: [markdown("Kept.")],
    });
  });
});
