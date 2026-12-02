import { describe, expect, it } from "vitest";

import type { Exploration, Project } from "@sebela/api-client";

import type { Cover, HomepageCovers } from "../../profile";

import { toSelectedWork } from "./selected-work";

const STAMP = "2026-01-01T00:00:00.000Z";

/** A fictional project as the public route returns it. */
function project(overrides: Partial<Project> = {}): Project {
  return {
    id: "2e4f6a8c-0b1d-4e3f-8a5c-7e9b1d3f5a70",
    slug: "fictional-route-planner",
    experience: "fictional-staff-engineer",
    name: "Route planner",
    summary: "Plans **fictional** delivery routes.",
    problem: "Drivers planned routes **by hand**.",
    workDone: "Built a planner over PostgreSQL.",
    result: "The team plans a day in minutes.",
    startedOn: "2022-05-02",
    endedOn: null,
    links: [],
    selectedForHomepage: true,
    homepagePosition: null,
    position: 0,
    coverId: null,
    coverDarkId: null,
    homepageCard: null,
    technologies: [
      {
        id: "4c5d6e7f-8a9b-4c0d-9e1f-2a3b4c5d6e70",
        slug: "postgresql",
        name: "PostgreSQL",
        tier: "primary",
        group: "core",
        logoKey: null,
        position: 1,
        createdAt: STAMP,
        updatedAt: STAMP,
      },
    ],
    caseStudy: null,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

/** A fictional exploration as the public route returns it. */
function exploration(overrides: Partial<Exploration> = {}): Exploration {
  return {
    id: "6a7b8c9d-0e1f-4a2b-8c3d-4e5f6a7b8c90",
    slug: "fictional-tide-model",
    name: "Tide model",
    summary: "Predicts **fictional** tides.",
    status: "built",
    concepts: ["Retrieval"],
    startedOn: "2025-03-01",
    endedOn: null,
    position: 0,
    selectedForHomepage: true,
    homepagePosition: null,
    coverId: null,
    coverDarkId: null,
    homepageCard: null,
    technologies: [],
    topics: [
      {
        id: "1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d50",
        slug: "rag",
        name: "RAG",
        position: 0,
        group: null,
        createdAt: STAMP,
        updatedAt: STAMP,
      },
    ],
    caseStudy: null,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

const explorationCaseStudy = {
  id: "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c60",
  exploration: "fictional-tide-model",
  role: "Sole builder",
  blocks: [{ type: "markdown" as const, props: { text: "A **fictional** experiment." } }],
  createdAt: STAMP,
  updatedAt: STAMP,
};

const caseStudy = {
  id: "8f9e0d1c-2b3a-4c5d-8e6f-7a8b9c0d1e20",
  project: "fictional-route-planner",
  role: "Lead engineer",
  blocks: [{ type: "markdown" as const, props: { text: "A **fictional** account." } }],
  createdAt: STAMP,
  updatedAt: STAMP,
};

const NO_COVERS: HomepageCovers = { projects: new Map(), explorations: new Map() };

const cover: Cover = {
  image: { url: "/media/cover.png", altText: "The planner's map view", width: 1600, height: 1000 },
  imageDark: {
    url: "/media/cover-dark.png",
    altText: "The planner's map view",
    width: 1600,
    height: 1000,
  },
};

const projectCard = {
  category: "Applied AI · Open Source",
  teaser: "Plans fictional delivery routes in minutes.",
  tags: ["Routing", "Maps"],
  facts: [{ label: "Framework", value: "Fictional" }],
  link: { label: "Visit example.com", url: "https://example.com/" },
  badge: "In production",
};

const explorationCard = {
  category: "Applied AI · Exploration",
  teaser: "Checks fictional tide tables.",
  tags: ["Tides"],
  facts: [{ label: "Cases", value: "Fictional set" }],
  link: null,
};

describe("toSelectedWork", () => {
  it("maps a project with a card, a cover and a case study to a card that links to the case study", () => {
    const covers: HomepageCovers = {
      projects: new Map([["fictional-route-planner", cover]]),
      explorations: new Map(),
    };

    expect(toSelectedWork([project({ caseStudy, homepageCard: projectCard })], [], covers)).toEqual(
      [
        {
          kind: "project",
          slug: "fictional-route-planner",
          name: "Route planner",
          category: "Applied AI · Open Source",
          activity: "active",
          statusLine: "In production · May 2022 – present",
          teaser: "Plans fictional delivery routes in minutes.",
          tags: ["Routing", "Maps"],
          facts: [{ label: "Framework", value: "Fictional" }],
          href: "/case-studies/projects/fictional-route-planner",
          linkLabel: "Explore case study",
          externalLink: { label: "Visit example.com", url: "https://example.com/" },
          frameAddress: "example.com",
          cover,
        },
      ],
    );
  });

  it("shows a project without a badge with its period alone", () => {
    const [item] = toSelectedWork(
      [project({ homepageCard: { ...projectCard, badge: null }, endedOn: "2023-01-31" })],
      [],
      NO_COVERS,
    );

    expect(item?.statusLine).toBe("May 2022 – Jan 2023");
  });

  it("reads Active while the record is ongoing and Archived once it ended, for both kinds", () => {
    const items = toSelectedWork(
      [project({ slug: "ongoing" }), project({ slug: "ended", endedOn: "2023-01-31" })],
      [exploration({ slug: "running" }), exploration({ slug: "finished", endedOn: "2025-06-30" })],
      NO_COVERS,
    );

    expect(items.map((item) => [item.slug, item.activity])).toEqual([
      ["ongoing", "active"],
      ["ended", "archived"],
      ["running", "active"],
      ["finished", "archived"],
    ]);
  });

  it("shows an exploration's stored status before its period, whatever its card says", () => {
    const items = toSelectedWork(
      [],
      [
        exploration({ slug: "built-one", homepageCard: explorationCard, endedOn: "2025-06-30" }),
        exploration({ slug: "tested-one", status: "tested" }),
      ],
      NO_COVERS,
    );

    expect(items.map((item) => item.statusLine)).toEqual([
      "Built · Mar – Jun 2025",
      "Tested · Mar 2025 – present",
    ]);
  });

  it("maps an exploration's card and links it to its case study", () => {
    const [item] = toSelectedWork(
      [],
      [exploration({ caseStudy: explorationCaseStudy, homepageCard: explorationCard })],
      NO_COVERS,
    );

    expect(item).toMatchObject({
      kind: "exploration",
      category: "Applied AI · Exploration",
      teaser: "Checks fictional tide tables.",
      tags: ["Tides"],
      facts: [{ label: "Cases", value: "Fictional set" }],
      href: "/case-studies/explorations/fictional-tide-model",
      linkLabel: "Explore case study",
      externalLink: null,
      frameAddress: null,
      cover: null,
    });
  });

  it("falls back for a project without a card: the problem's first sentence, no tags, facts, category or link", () => {
    const [item] = toSelectedWork(
      [
        project({
          problem: "Drivers planned routes **by hand**. It took a whole morning.",
          homepageCard: null,
        }),
      ],
      [],
      NO_COVERS,
    );

    expect(item).toMatchObject({
      category: null,
      teaser: "Drivers planned routes by hand.",
      tags: [],
      facts: [],
      externalLink: null,
      frameAddress: null,
      statusLine: "May 2022 – present",
    });
  });

  it("falls back for an exploration without a card: the summary's first sentence and its topics as tags", () => {
    const [item] = toSelectedWork(
      [],
      [exploration({ summary: "Predicts **fictional** tides. Then compares them." })],
      NO_COVERS,
    );

    expect(item).toMatchObject({
      category: null,
      teaser: "Predicts fictional tides.",
      tags: ["RAG"],
      facts: [],
      externalLink: null,
    });
  });

  it("keeps a whole fallback text that has no sentence end", () => {
    const [item] = toSelectedWork(
      [],
      [exploration({ summary: "Predicts [fictional](https://example.com) tides" })],
      NO_COVERS,
    );

    expect(item?.teaser).toBe("Predicts fictional tides");
  });

  it("never shows a card link that is not an https address", () => {
    const [item] = toSelectedWork(
      [
        project({
          homepageCard: { ...projectCard, link: { label: "Visit", url: "javascript:alert(1)" } },
        }),
      ],
      [],
      NO_COVERS,
    );

    expect(item).toMatchObject({ externalLink: null, frameAddress: null });
  });

  it("takes each record's cover by its kind and slug, and none when it has none", () => {
    const items = toSelectedWork(
      [project({ slug: "shared-slug" }), project({ slug: "bare" })],
      [exploration({ slug: "shared-slug" })],
      { projects: new Map([["shared-slug", cover]]), explorations: new Map() },
    );

    expect(items.map((item) => [item.kind, item.slug, item.cover])).toEqual([
      ["project", "shared-slug", cover],
      ["project", "bare", null],
      ["exploration", "shared-slug", null],
    ]);
  });

  it("links a record without a case study to its place on the experience page", () => {
    const items = toSelectedWork([project()], [exploration()], NO_COVERS);

    expect(items.map((item) => [item.href, item.linkLabel])).toEqual([
      ["/experience#project-fictional-route-planner", "View the project"],
      ["/experience#exploration-fictional-tide-model", "View the exploration"],
    ]);
  });

  it("is empty when nothing is selected", () => {
    expect(toSelectedWork([project({ selectedForHomepage: false })], [], NO_COVERS)).toEqual([]);
    expect(toSelectedWork([], [], NO_COVERS)).toEqual([]);
  });

  it("never shows a designed exploration, even when it reads as selected", () => {
    expect(toSelectedWork([], [exploration({ status: "designed" })], NO_COVERS)).toEqual([]);
  });

  it("leaves out explorations that are not selected", () => {
    expect(toSelectedWork([], [exploration({ selectedForHomepage: false })], NO_COVERS)).toEqual(
      [],
    );
  });

  it("orders projects and explorations by their shared position, lowest first", () => {
    const items = toSelectedWork(
      [project({ slug: "harbor-tide", homepagePosition: 2 })],
      [
        exploration({ slug: "page-turner", homepagePosition: 1 }),
        exploration({ slug: "quiet-studio", homepagePosition: 0 }),
      ],
      NO_COVERS,
    );

    expect(items.map((item) => [item.kind, item.slug])).toEqual([
      ["exploration", "quiet-studio"],
      ["exploration", "page-turner"],
      ["project", "harbor-tide"],
    ]);
  });

  it("puts records without a position last: projects before explorations, each in the API's order", () => {
    const items = toSelectedWork(
      [
        project({ slug: "project-b" }),
        project({ slug: "project-a", homepagePosition: 5 }),
        project({ slug: "project-c" }),
      ],
      [
        exploration({ slug: "exploration-b" }),
        exploration({ slug: "exploration-a", homepagePosition: 5 }),
      ],
      NO_COVERS,
    );

    expect(items.map((item) => item.slug)).toEqual([
      "project-a",
      "exploration-a",
      "project-b",
      "project-c",
      "exploration-b",
    ]);
  });
});
