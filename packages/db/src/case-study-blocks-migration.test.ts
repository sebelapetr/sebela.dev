import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { readDatabaseConfig } from "./config.js";
import { openConnection, type Connection } from "./connection.js";
import { createProfilePersistence } from "./modules/profile/index.js";
import { createTemporaryDatabase, type TemporaryDatabase } from "./testing.js";

// The migration that composes case studies from blocks converts the Markdown bodies and figures
// stored before it. The test applies every earlier migration, stores case studies the earlier way,
// applies this migration and the later ones the persistence interface reads, and reads the result
// through that interface.

const migrations = fileURLToPath(new URL("../migrations/", import.meta.url));
const BLOCKS_MIGRATION = "_case_study_blocks";

interface Journal {
  entries: { tag: string }[];
}

async function statementsOf(tag: string): Promise<string[]> {
  const text = await readFile(`${migrations}${tag}.sql`, "utf8");
  return text.split("--> statement-breakpoint").filter((statement) => statement.trim() !== "");
}

// Bodies whose figures and images the page showed in ways a blank-line rule misses: a figure
// paragraph ends where a heading, list, table, quote, fence or break starts, and image syntax in
// code is text. Each `[slug, body]` is stored with figure `a`.
const BODIES: [string, string][] = [
  ["heading-then-figure", "## Setup\n![](figure:a)\n\nAfter."],
  ["figure-then-list", "![](figure:a)\n- Item"],
  ["figure-then-ordered-list", "![](figure:a)\n1. First"],
  ["figure-then-table", "![](figure:a)\n| a | b |\n| - | - |\n| 1 | 2 |"],
  ["figure-then-quote", "![](figure:a)\n> Quoted."],
  ["figure-then-fence", "![](figure:a)\n```\ncode\n```"],
  ["figure-then-break", "![](figure:a)\n***"],
  ["figure-then-heading", "![](figure:a)\n## Next"],
  ["fence-then-figure", "```js\nx();\n```\n![](figure:a)\n\nAfter."],
  ["figure-in-fence", "Before.\n\n```\n\n![](figure:a)\n\n```\n\nAfter."],
  ["images-in-code", "Use `![x](figure:a)` here.\n\n~~~md\n![z](https://example.com/z.png)\n~~~"],
  ["text-then-figure", "Text\n![](figure:a)"],
  ["figure-then-text", "![](figure:a)\nText"],
  ["nested-brackets", "Before ![a [b] c](https://example.com/a.png) after."],
  ["shortcut-reference", "See ![ref] and ![lost].\n\n[ref]: https://example.com/a.png"],
  ["reference-after-figure", "See ![ref].\n\n![](figure:a)\n\n[ref]: https://example.com/a.png"],
  ["unclosed-image", "Wow![not an image"],
  ["bang-before-image", "Hey!![x](https://example.com/a.png)[y]"],
];

describe("the case-study blocks migration", () => {
  let database: TemporaryDatabase;
  let client: pg.Client;
  let connection: Connection;
  let light: string;
  let dark: string;

  async function apply(tags: string[]) {
    for (const tag of tags) {
      for (const statement of await statementsOf(tag)) await client.query(statement);
    }
  }

  /** Stores an exploration and its case study the way the releases before blocks did. */
  async function storeCaseStudy(
    slug: string,
    body: string,
    figures: { key: string; imageId: string; imageDarkId: string | null; caption: string }[] = [],
  ) {
    const exploration = await client.query<{ id: string }>(
      `INSERT INTO profile.explorations (slug, name, summary, status, started_on, position)
       VALUES ($1, 'A fictional exploration', 'Fictional.', 'tested', '2025-01-01', 0)
       RETURNING id`,
      [slug],
    );
    const caseStudy = await client.query<{ id: string }>(
      `INSERT INTO profile.case_studies (exploration_id, role, body)
       VALUES ($1, 'Fictional builder.', $2) RETURNING id`,
      [exploration.rows[0]?.id, body],
    );
    for (const [position, figure] of figures.entries()) {
      await client.query(
        `INSERT INTO profile.case_study_figures
           (case_study_id, key, position, image_id, image_dark_id, alt, caption)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          caseStudy.rows[0]?.id,
          figure.key,
          position,
          figure.imageId,
          figure.imageDarkId,
          `The ${figure.key} diagram.`,
          figure.caption,
        ],
      );
    }
  }

  async function storeImage(key: string): Promise<string> {
    const result = await client.query<{ id: string }>(
      `INSERT INTO profile.media (key, media_type, byte_size, width, height)
       VALUES ($1, 'image/png', 120, 64, 32) RETURNING id`,
      [key],
    );
    const id = result.rows[0]?.id;
    if (!id) throw new Error("The image was not stored.");
    return id;
  }

  beforeAll(async () => {
    database = await createTemporaryDatabase(readDatabaseConfig(process.env), { migrated: false });
    const { host, port, name, user, password } = database.config;
    client = new pg.Client({ host, port, database: name, user, password });
    await client.connect();

    const journal = JSON.parse(
      await readFile(`${migrations}meta/_journal.json`, "utf8"),
    ) as Journal;
    const tags = journal.entries.map((entry) => entry.tag);
    const index = tags.findIndex((tag) => tag.endsWith(BLOCKS_MIGRATION));
    expect(index).toBeGreaterThan(0);
    await apply(tags.slice(0, index));

    light = await storeImage("test/route-map.png");
    dark = await storeImage("test/route-map-dark.png");
    await storeCaseStudy("plain-body", "## Question\n\nCan a **fictional** agent plan?\n");
    await storeCaseStudy(
      "with-figures",
      [
        "## Context",
        "",
        "A fictional dispatcher.",
        "",
        "![](figure:route-map)",
        "",
        "See ![A picture](figure:route-map) here.",
        "",
        "![Lost](figure:unknown)",
        "",
        '![ignored](<figure:loop> "A title")',
        "",
        "![](figure:route-map)",
        "![](figure:loop)",
        "",
        "## Outcome",
        "",
        "Fewer late deliveries.",
      ].join("\n"),
      [
        { key: "route-map", imageId: light, imageDarkId: dark, caption: "The route map." },
        { key: "loop", imageId: dark, imageDarkId: null, caption: "The loop." },
        { key: "unused", imageId: light, imageDarkId: null, caption: "Never shown." },
      ],
    );
    await storeCaseStudy("only-images", "![Outside](https://images.example.test/a.png)");
    for (const [slug, body] of BODIES) {
      await storeCaseStudy(slug, body, [
        { key: "a", imageId: light, imageDarkId: null, caption: "Figure a." },
      ]);
    }

    await apply(tags.slice(index));
    connection = openConnection(database.config);
  });

  afterAll(async () => {
    await connection.close();
    await client.end();
    await database.drop();
  });

  it("turns a body without figures into one Markdown block with the same text", async () => {
    const profile = createProfilePersistence(connection.db);

    expect((await profile.findExplorationCaseStudy("plain-body"))?.blocks).toEqual([
      { type: "markdown", props: { text: "## Question\n\nCan a **fictional** agent plan?" } },
    ]);
  });

  it("splits a body at its figure paragraphs into Markdown and figure blocks, as the page showed it", async () => {
    const profile = createProfilePersistence(connection.db);
    const routeMap = {
      type: "figure",
      props: {
        imageId: light,
        imageDarkId: dark,
        alt: "The route-map diagram.",
        caption: "The route map.",
      },
    };

    expect((await profile.findExplorationCaseStudy("with-figures"))?.blocks).toEqual([
      { type: "markdown", props: { text: "## Context\n\nA fictional dispatcher." } },
      routeMap,
      { type: "markdown", props: { text: "See  here." } },
      {
        type: "figure",
        props: { imageId: dark, imageDarkId: null, alt: "The loop diagram.", caption: "The loop." },
      },
      { type: "markdown", props: { text: "## Outcome\n\nFewer late deliveries." } },
    ]);
  });

  it("drops images the page never showed and keeps a case study without visible text empty", async () => {
    const profile = createProfilePersistence(connection.db);

    expect((await profile.findExplorationCaseStudy("only-images"))?.blocks).toEqual([]);
  });

  it.each<[string, string[]]>([
    ["heading-then-figure", ["## Setup", "figure", "After."]],
    ["figure-then-list", ["figure", "- Item"]],
    ["figure-then-ordered-list", ["figure", "1. First"]],
    ["figure-then-table", ["figure", "| a | b |\n| - | - |\n| 1 | 2 |"]],
    ["figure-then-quote", ["figure", "> Quoted."]],
    ["figure-then-fence", ["figure", "```\ncode\n```"]],
    ["figure-then-break", ["figure", "***"]],
    ["figure-then-heading", ["figure", "## Next"]],
    ["fence-then-figure", ["```js\nx();\n```", "figure", "After."]],
    ["figure-in-fence", ["Before.\n\n```\n\n![](figure:a)\n\n```\n\nAfter."]],
    [
      "images-in-code",
      ["Use `![x](figure:a)` here.\n\n~~~md\n![z](https://example.com/z.png)\n~~~"],
    ],
    ["text-then-figure", ["Text"]],
    ["figure-then-text", ["Text"]],
    ["nested-brackets", ["Before  after."]],
    ["shortcut-reference", ["See  and \\![lost].\n\n[ref]: https://example.com/a.png"]],
    ["reference-after-figure", ["See .", "figure", "[ref]: https://example.com/a.png"]],
    ["unclosed-image", ["Wow\\![not an image"]],
    ["bang-before-image", ["Hey\\![y]"]],
  ])("converts the body %s as the page showed it", async (slug, expected) => {
    const profile = createProfilePersistence(connection.db);
    const figure = {
      type: "figure",
      props: { imageId: light, imageDarkId: null, alt: "The a diagram.", caption: "Figure a." },
    };

    expect((await profile.findExplorationCaseStudy(slug))?.blocks).toEqual(
      expected.map((part) =>
        part === "figure" ? figure : { type: "markdown", props: { text: part } },
      ),
    );
  });

  it("keeps the earlier body and figures for the previous release", async () => {
    const figures = await client.query<{ count: string }>(
      "SELECT count(*) AS count FROM profile.case_study_figures",
    );
    const bodies = await client.query<{ body: string }>(
      "SELECT body FROM profile.case_studies ORDER BY body",
    );

    expect(Number(figures.rows[0]?.count)).toBe(3 + BODIES.length);
    expect(bodies.rows).toHaveLength(3 + BODIES.length);
  });
});
