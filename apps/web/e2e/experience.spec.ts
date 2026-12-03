import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { startApi, startWebsite, type Started } from "./stack";

// Fixture values (e2e/fixtures/with-experience/): a fictional career that exists only for these
// tests. In the API's order: current roles first, then the latest start. Morrow Studio and Harbor
// Clinic have no logo; Harbor Clinic and Pinecrest Health have no description.
const career = [
  {
    anchor: "experience-fernway-lead-engineer",
    title: "Lead engineer",
    organization: "Fernway Logistics",
    description: "A fictional freight company that plans routes across three regions.",
    logo: "The Fernway Logistics logo: an arrow of three grey lines.",
    period: "October 1st, 2023 – present",
    kind: "Full-time job",
    current: true,
  },
  {
    anchor: "experience-morrow-studio-consultant",
    title: "Independent consultant",
    organization: "Morrow Studio",
    description: "A fictional one-person studio for calm software.",
    logo: null,
    period: "July 12th, 2021 – present",
    kind: "Own business",
    current: true,
  },
  {
    anchor: "experience-open-ledger-kit-maintainer",
    title: "Maintainer",
    organization: "Open Ledger Kit",
    description: "An open-source, fictional bookkeeping toolkit.",
    logo: "The Open Ledger Kit logo: a grey ring around a dot.",
    period: "January 3rd, 2022 – November 22nd, 2022",
    kind: "Side project",
    current: false,
  },
  {
    anchor: "experience-harbor-clinic-booking",
    title: "Booking system for a clinic",
    organization: "Harbor Clinic",
    description: null,
    logo: null,
    period: "August 2nd, 2021 – February 21st, 2022",
    kind: "Own business",
    current: false,
  },
  {
    anchor: "experience-pinecrest-senior-developer",
    title: "Senior developer",
    organization: "Pinecrest Health",
    description: null,
    logo: "The Pinecrest Health logo: two grey peaks.",
    period: "May 11th, 2020 – September 30th, 2023",
    kind: "Full-time job",
    current: false,
  },
  {
    anchor: "experience-pinecrest-developer",
    title: "Developer",
    organization: "Pinecrest Health",
    description: null,
    logo: "The Pinecrest Health logo: two grey peaks.",
    period: "March 1st, 2018 – May 10th, 2020",
    kind: "Full-time job",
    current: false,
  },
] as const;

// Below the timeline, in this order (the same fixture): the explorations with their stored
// statuses, the technology groups and the education records in their four sections.
const explorations = [
  {
    anchor: "exploration-answer-checker",
    name: "Answer checker",
    status: "Built",
    meaning: "Implemented and working",
    concepts: ["Grounded answers", "Refusal on missing evidence"],
  },
  {
    anchor: "exploration-chunk-comparison",
    name: "Chunk comparison",
    status: "Tested",
    meaning: "Tried hands-on",
    concepts: ["Chunk size", "Retrieval recall"],
  },
  {
    anchor: "exploration-tool-scopes",
    name: "Tool scopes",
    status: "Designed",
    meaning: "Unimplemented design, planned or architected only",
    concepts: ["Least privilege", "Human approval", "Audit trail"],
  },
] as const;

// Core technologies with a logo of the website's set; Domain modelling names a key the website has
// no logo for, and the AI engineering focus and secondary technologies never show one.
const coreTechnologies = [
  { name: "TypeScript", logo: "typescript" },
  { name: "PostgreSQL", logo: "postgresql" },
  { name: "React", logo: "react" },
  { name: "Domain modelling", logo: null },
] as const;

// The education in its sections, each in the API's order; a section's heading says what its
// records are, so a row carries no kind label. Example University's crest has a dark-theme variant
// (the school and the milestone share it), Example Academy's mark has none and the course has no
// logo.
const educationSections = [
  {
    anchor: "education",
    heading: "Education",
    rows: [
      {
        title: "Informatics, master's degree",
        institution: "Example University",
        period: "September 1st, 2010 – June 30th, 2015",
        logo: "dark",
      },
    ],
  },
  {
    anchor: "certifications",
    heading: "Certifications",
    rows: [
      {
        title: "Example solutions architect",
        institution: "Example Academy",
        period: "May 14th, 2021",
        logo: "light",
      },
    ],
  },
  {
    anchor: "courses",
    heading: "Courses",
    rows: [
      {
        title: "Building fictional agents",
        institution: "Example Learning",
        period: "January 15th, 2024 – March 20th, 2024",
        logo: null,
      },
    ],
  },
  {
    anchor: "milestones",
    heading: "Milestones",
    rows: [
      { title: "First agent shipped", institution: null, period: "February 2025", logo: "dark" },
    ],
  },
] as const;

const educationHeadings = educationSections.map(({ heading }) => heading);

const widths = [360, 768, 1280] as const;
const schemes = ["light", "dark"] as const;

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
}

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.map(({ id, nodes }) => ({ id, nodes: nodes.map((node) => node.target) })),
  ).toEqual([]);
}

/** The theme the visitor chose with the switcher, stored before the page's first paint. */
async function storeTheme(page: Page, theme: "light" | "dark") {
  await page.addInitScript((value) => {
    localStorage.setItem("sebela-theme", value);
  }, theme);
}

/**
 * The organization logo a row shows: its one visible image, which must have loaded, its alt text
 * as the accessibility tree announces it, its slot and its box.
 */
async function shownLogo(page: Page, anchor: string) {
  const row = item(page, anchor);
  const visible = row
    .locator('[data-slot="organization-logo"], [data-slot="organization-logo-dark"]')
    .filter({ visible: true });
  await expect(visible).toHaveCount(1);
  await expect(row.getByRole("img")).toHaveCount(1);
  await expect
    .poll(() =>
      visible.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth),
    )
    .toBeGreaterThan(0);
  const box = await visible.boundingBox();
  return {
    name: await row.getByRole("img").getAttribute("alt"),
    slot: await visible.getAttribute("data-slot"),
    size: box === null ? null : { width: box.width, height: box.height },
  };
}

/**
 * Brings every visible organization logo and author photo into view, so lazy ones load, and checks
 * that none is broken.
 */
async function expectImagesLoaded(page: Page) {
  const images = page
    .locator(
      '[data-slot="organization-logo"], [data-slot="organization-logo-dark"], [data-slot="author-photo"]',
    )
    .filter({ visible: true });
  for (const image of await images.all()) {
    await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth),
      )
      .toBeGreaterThan(0);
  }
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
}

/** Waits until the page is hydrated: Next's router then marks its history entry. */
async function hydrated(page: Page) {
  await page.waitForFunction(
    () => (window.history.state as { __NA?: boolean } | null)?.__NA === true,
  );
}

function item(page: Page, anchor: string) {
  return page.locator(`[id="${anchor}"]`);
}

test.describe("experience page read from the API", () => {
  let api: Started;
  let website: Started;

  test.beforeAll(async () => {
    api = await startApi("with-experience");
    website = await startWebsite(api.url);
  });

  test.afterAll(async () => {
    await website.stop();
    await api.stop();
  });

  test("shows the header, the CV link and every experience as its own row in order", async ({
    page,
  }) => {
    const response = await page.goto(`${website.url}/experience`);
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle("Experience · Casey Morrow");

    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toContainText("Casey Morrow");
    await expect(heading).toContainText("Experience");
    await expect(page.locator("main header")).toContainText(
      "Fictional engineer who builds calm software for logistics and health care",
    );
    await expect(page.locator("main header")).toContainText(
      /\d+ years of professional experience/u,
    );
    await expect(page.getByRole("link", { name: "Read the CV" })).toHaveAttribute("href", "/cv");

    // Every experience is a row of the timeline itself: client and side work are never nested
    // under an employer.
    const rows = page.locator('[data-slot="timeline"] > li');
    await expect(rows).toHaveCount(career.length);
    for (const [index, entry] of career.entries()) {
      const row = rows.nth(index);
      await expect(row).toHaveAttribute("id", entry.anchor);
      const trigger = row.locator('[data-slot="timeline-trigger"]');
      await expect(row.getByRole("heading", { level: 2 })).toContainText(entry.title);
      await expect(trigger).toContainText(entry.period);
      await expect(trigger).toContainText(entry.kind);
      await expect(trigger).toContainText(entry.organization);
    }
  });

  test("shows each organization's logo in its row, and nothing in its place without one", async ({
    page,
  }) => {
    await page.goto(`${website.url}/experience`);
    for (const entry of career) {
      const logo = item(page, entry.anchor).locator('[data-slot="organization-logo"]');
      if (entry.logo === null) {
        await expect(logo).toHaveCount(0);
      } else {
        // In the heading row, so a closed row shows it too.
        await expect(logo).toBeVisible();
        await expect(logo).toHaveAttribute("alt", entry.logo);
      }
    }
    await expectImagesLoaded(page);

    // A row without a logo starts its text where a row with one does.
    const left = (anchor: string) =>
      item(page, anchor)
        // The title: the trigger's last direct child but the organization's description.
        .locator('h2 > button > span:not([data-slot="organization-description"])')
        .last()
        .evaluate((element) => Math.round(element.getBoundingClientRect().left));
    expect(await left("experience-morrow-studio-consultant")).toBe(
      await left("experience-fernway-lead-engineer"),
    );
  });

  test("shows each organization's description under its name as one muted line, and nothing without one", async ({
    page,
  }) => {
    await page.goto(`${website.url}/experience`);
    for (const entry of career) {
      const trigger = item(page, entry.anchor).locator('[data-slot="timeline-trigger"]');
      const description = trigger.locator('[data-slot="organization-description"]');
      if (entry.description === null) {
        await expect(description).toHaveCount(0);
        continue;
      }
      // In the heading row, so a closed row shows it too: the first paragraph as plain text.
      await expect(description).toBeVisible();
      await expect(description).toHaveText(entry.description, { useInnerText: true });
      await expect(trigger.getByRole("link")).toHaveCount(0);
      await expect(trigger).not.toContainText("second paragraph");

      // Below the role and the organization, muted like the organization's name.
      const title = trigger.locator("span.type-item");
      const [titleBox, descriptionBox] = await Promise.all([
        title.boundingBox(),
        description.boundingBox(),
      ]);
      expect(descriptionBox?.y).toBeGreaterThanOrEqual(
        (titleBox?.y ?? 0) + (titleBox?.height ?? 0),
      );
      const color = (locator: typeof description) =>
        locator.evaluate((element) => getComputedStyle(element).color);
      expect(await color(description)).toBe(await color(title.locator("span")));
    }
  });

  test("shows an organization's only logo in both themes", async ({ page }) => {
    const pinecrest = "experience-pinecrest-developer";
    const shown = [];
    for (const scheme of schemes) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(`${website.url}/experience`);
      shown.push(await shownLogo(page, pinecrest));
      await expect(
        item(page, pinecrest).locator('[data-slot="organization-logo-dark"]'),
      ).toHaveCount(0);
    }
    expect(shown[0]).toMatchObject({ name: "The Pinecrest Health logo: two grey peaks." });
    expect(shown[0]?.slot).toBe("organization-logo");
    expect(shown[1]).toEqual(shown[0]);
  });

  test("shows the logo's dark-theme variant in the dark theme only, in the same box", async ({
    browser,
  }) => {
    const ledger = "experience-open-ledger-kit-maintainer";
    const light = { name: career[2].logo, slot: "organization-logo" };
    const dark = { name: career[2].logo, slot: "organization-logo-dark" };
    const cases = [
      { system: "light", stored: null, expected: light },
      { system: "dark", stored: null, expected: dark },
      // The visitor's explicit choice wins over the system preference, from the first paint.
      { system: "light", stored: "dark", expected: dark },
      { system: "dark", stored: "light", expected: light },
    ] as const;
    const sizes = [];
    for (const { system, stored, expected } of cases) {
      const context = await browser.newContext({ colorScheme: system });
      try {
        const tab = await context.newPage();
        if (stored !== null) await storeTheme(tab, stored);
        await tab.goto(`${website.url}/experience`);
        const shown = await shownLogo(tab, ledger);
        expect(shown, `${system} system, ${stored ?? "no"} stored choice`).toMatchObject(expected);
        sizes.push(shown.size);
      } finally {
        await context.close();
      }
    }
    // Switching the theme moves nothing: the variant fills the logo's box.
    for (const size of sizes) expect(size).toEqual(sizes[0]);
  });

  test("prints the logo itself even with the dark theme chosen", async ({ page }) => {
    const ledger = "experience-open-ledger-kit-maintainer";
    await storeTheme(page, "dark");
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto(`${website.url}/experience`);
    await expect(shownLogo(page, ledger)).resolves.toMatchObject({
      slot: "organization-logo-dark",
    });
    await page.emulateMedia({ media: "print" });
    await expect(shownLogo(page, ledger)).resolves.toMatchObject({
      name: career[2].logo,
      slot: "organization-logo",
    });
  });

  test("opens only the current experiences at first; older ones are compact rows", async ({
    page,
  }) => {
    await page.goto(`${website.url}/experience`);
    for (const entry of career) {
      const row = item(page, entry.anchor);
      await expect(row.locator('[data-slot="timeline-trigger"]')).toHaveAttribute(
        "aria-expanded",
        String(entry.current),
      );
      const content = row.getByRole("region");
      if (entry.current) {
        await expect(content).toBeVisible();
      } else {
        // Closed content stays findable by the browser's page search.
        await expect(row.locator('[data-slot="timeline-content"]')).toHaveAttribute(
          "hidden",
          "until-found",
        );
      }
    }
    const lead = item(page, "experience-fernway-lead-engineer");
    await expect(lead.getByRole("region")).toContainText("routing platform");
    await expect(lead.getByRole("list", { name: "Technologies", exact: true })).toContainText(
      "TypeScript",
    );
  });

  test("opens and closes an experience by keyboard", async ({ page }) => {
    await page.goto(`${website.url}/experience`);
    const row = item(page, "experience-pinecrest-senior-developer");
    const trigger = row.locator('[data-slot="timeline-trigger"]');
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    const content = row.getByRole("region", { name: /Senior developer/u });
    await expect(content).toBeVisible();
    await expect(content.locator("li").first()).toBeVisible();
    await page.keyboard.press("Space");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(content).toBeHidden();

    // The focus ring is visible on a trigger.
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    expect(await trigger.evaluate((element) => getComputedStyle(element).boxShadow)).not.toBe(
      "none",
    );
  });

  test("shows each testimonial only beside its own experience", async ({ page }) => {
    await page.goto(`${website.url}/experience`);
    const quotes = page.getByRole("blockquote", { includeHidden: true });
    await expect(quotes).toHaveCount(2);
    await expect(
      item(page, "experience-fernway-lead-engineer").getByRole("blockquote"),
    ).toContainText("dispatch tools quiet");
    await expect(
      item(page, "experience-pinecrest-senior-developer").getByRole("blockquote", {
        includeHidden: true,
      }),
    ).toContainText("centre by centre");
    for (const anchor of [
      "experience-morrow-studio-consultant",
      "experience-pinecrest-developer",
      "experience-harbor-clinic-booking",
    ]) {
      await expect(item(page, anchor).getByRole("blockquote", { includeHidden: true })).toHaveCount(
        0,
      );
    }
  });

  test("shows a testimonial author's photo beside the quote, and nothing in its place without one", async ({
    page,
  }) => {
    await page.goto(`${website.url}/experience`);
    const withPhoto = item(page, "experience-fernway-lead-engineer").locator("figure");
    const photo = withPhoto.locator('[data-slot="author-photo"]');
    await expect(photo).toBeVisible();
    await expect(photo).toHaveAttribute(
      "alt",
      "An illustrated placeholder avatar of the fictional Riley Sample.",
    );
    await expect
      .poll(() => photo.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth))
      .toBeGreaterThan(0);
    // Beside the quote: on its line, after it.
    const quoteBox = await withPhoto.getByRole("blockquote").boundingBox();
    const photoBox = await photo.boundingBox();
    expect(photoBox && quoteBox && photoBox.x).toBeGreaterThan(
      (quoteBox?.x ?? 0) + (quoteBox?.width ?? 0) - 1,
    );
    expect(photoBox && quoteBox && Math.round(photoBox.y)).toBe(Math.round(quoteBox?.y ?? 0));

    const row = item(page, "experience-pinecrest-senior-developer");
    await row.locator('[data-slot="timeline-trigger"]').click();
    const withoutPhoto = row.locator("figure");
    await expect(withoutPhoto).toBeVisible();
    await expect(withoutPhoto.locator("img")).toHaveCount(0);

    // A quote without a photo starts where one with a photo does.
    const left = (figure: typeof withPhoto) =>
      figure
        .getByRole("blockquote")
        .evaluate((element) => Math.round(element.getBoundingClientRect().left));
    expect(await left(withoutPhoto)).toBe(await left(withPhoto));
  });

  test("links to an experience by its stable anchor", async ({ page }) => {
    await page.goto(`${website.url}/experience#experience-pinecrest-developer`);
    await expect(item(page, "experience-pinecrest-developer")).toBeInViewport();
  });

  test("shows the timeline, independent R&D, software engineering, AI engineering and the education sections in this order", async ({
    page,
  }) => {
    await page.goto(`${website.url}/experience`);
    // The career timeline, then the page's sections by their headings, in document order.
    const order = await page
      .locator('main [data-slot="timeline"], main section > h2, main section > div > h2')
      .evaluateAll((elements) =>
        elements.map((element) =>
          element.matches('[data-slot="timeline"]') ? "timeline" : element.textContent,
        ),
      );
    expect(order).toEqual([
      "timeline",
      "Independent R&D",
      "Software engineering",
      "AI engineering",
      ...educationHeadings,
    ]);
  });

  test("lists each discipline's focus topics as plain text under its own heading", async ({
    page,
  }) => {
    await page.goto(`${website.url}/experience`);
    const software = page.getByRole("region", { name: "Software engineering" });
    const ai = page.getByRole("region", { name: "AI engineering" });
    // Routing is a topic, but in neither focus.
    await expect(
      software.getByRole("list", { name: "Software engineering focus" }).getByRole("listitem"),
    ).toHaveText(["System integration"]);
    await expect(
      ai.getByRole("list", { name: "AI engineering focus" }).getByRole("listitem"),
    ).toHaveText(["Evaluation"]);
    await expect(
      software.getByRole("list", { name: "Software engineering focus" }),
    ).not.toContainText("Routing");
    for (const section of [software, ai]) {
      await expect(section.getByRole("heading", { name: "Focus", exact: true })).toBeVisible();
      await expect(section.getByRole("heading", { name: "Stack", exact: true })).toBeVisible();
    }
    // The focus is text; the AI column has no other technologies.
    await expect(
      software.getByRole("list", { name: "Software engineering focus" }).getByRole("link"),
    ).toHaveCount(0);
    await expect(ai.getByRole("link")).toHaveCount(0);
    await expect(ai.getByRole("button")).toHaveCount(0);
  });

  test("shows each exploration's stored status as text, apart from the career timeline", async ({
    page,
  }) => {
    await page.goto(`${website.url}/experience`);
    const block = page.getByRole("region", { name: "Independent R&D" });
    await expect(block).toBeVisible();
    const rows = block.getByRole("list", { name: "Explorations" }).locator(":scope > li");
    await expect(rows).toHaveCount(explorations.length);
    for (const [index, exploration] of explorations.entries()) {
      const row = rows.nth(index);
      await expect(row).toHaveAttribute("id", exploration.anchor);
      await expect(row.getByRole("heading", { level: 3 })).toHaveText(exploration.name);
      await expect(row).toContainText(exploration.status);
      await expect(row).toContainText(exploration.meaning);
      await expect(
        row.getByRole("list", { name: `${exploration.name} concepts` }).getByRole("listitem"),
      ).toHaveText([...exploration.concepts]);
    }
    // A designed exploration never reads as working or tried.
    const designed = item(page, "exploration-tool-scopes");
    await expect(designed).not.toContainText("Implemented and working");
    await expect(designed).not.toContainText("Tried hands-on");
    // Explorations are not career entries.
    await expect(page.locator('[data-slot="timeline"]')).not.toContainText("Answer checker");
  });

  test("links an exploration with a case study to its page, and no others", async ({ page }) => {
    await page.goto(`${website.url}/experience`);
    const block = page.getByRole("region", { name: "Independent R&D" });
    // Chunk comparison and Tool scopes have a case study in the fixture.
    await expect(block.getByRole("link", { name: /^Read the case study: /u })).toHaveCount(2);
    await expect(item(page, "exploration-answer-checker").getByRole("link")).toHaveCount(0);
    await expect(block.getByRole("button")).toHaveCount(0);
    await expect(
      item(page, "exploration-chunk-comparison").getByRole("link", {
        name: "Read the case study: Chunk comparison",
      }),
    ).toHaveAttribute("href", "/case-studies/explorations/chunk-comparison");
    const designed = item(page, "exploration-tool-scopes");
    const link = designed.getByRole("link", { name: "Read the case study: Tool scopes" });
    await expect(link).toHaveText("Read the case study");
    await expect(link).toHaveAttribute("href", "/case-studies/explorations/tool-scopes");
    // Nothing of the case study is inline, and the designed work never reads as built or tried.
    await expect(designed).not.toContainText("Sole designer");
    await expect(designed).not.toContainText(/Implemented and working|Tried hands-on|delivered/u);

    // The keyboard reaches the link and follows it to the page.
    await hydrated(page);
    await link.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(`${website.url}/case-studies/explorations/tool-scopes`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tool scopes");
  });

  test("sends an old link to an exploration's case study to its page", async ({ page }) => {
    await page.goto(`${website.url}/experience#exploration-chunk-comparison--case-study`);
    await expect(page).toHaveURL(`${website.url}/case-studies/explorations/chunk-comparison`);
    // A link to the exploration itself stays on the experience page.
    await page.goto(`${website.url}/experience#exploration-tool-scopes`);
    await expect(item(page, "exploration-tool-scopes")).toBeFocused();
    await expect(page).toHaveURL(`${website.url}/experience#exploration-tool-scopes`);
  });

  test("shows core logos where the website has them, the AI focus as text and the rest collapsed", async ({
    page,
  }) => {
    await page.goto(`${website.url}/experience`);
    const core = item(page, "technology-group-core");
    const coreItems = core
      .getByRole("list", { name: "Software engineering stack" })
      .getByRole("listitem");
    await expect(coreItems).toHaveText(coreTechnologies.map(({ name }) => name));
    for (const [index, technology] of coreTechnologies.entries()) {
      const logo = coreItems.nth(index).locator("svg");
      if (technology.logo === null) {
        await expect(logo).toHaveCount(0);
      } else {
        await expect(logo).toBeVisible();
        await expect(logo).toHaveAttribute("data-logo", technology.logo);
      }
    }

    const focus = item(page, "technology-group-ai-engineering-focus");
    await expect(focus).toContainText("A current specialisation");
    await expect(
      focus.getByRole("list", { name: "AI engineering stack" }).getByRole("listitem"),
    ).toHaveText(["Retrieval-augmented generation", "Evaluations"]);
    // Even with a key of the logo set, the AI focus shows no logo.
    await expect(focus.locator("svg")).toHaveCount(0);

    const secondary = item(page, "technology-group-secondary");
    const trigger = secondary.getByRole("button", { name: "+ 3 other technologies & tools" });
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    const list = secondary.getByRole("list", {
      name: "Other technologies & tools",
      includeHidden: true,
    });
    await expect(list).toBeHidden();
    await expect(list.locator("xpath=ancestor::*[@hidden][1]")).toHaveAttribute(
      "hidden",
      "until-found",
    );
    await expect(list.locator("svg")).toHaveCount(0);
  });

  test("opens and closes the other technologies by keyboard", async ({ page }) => {
    await page.goto(`${website.url}/experience`);
    const secondary = item(page, "technology-group-secondary");
    const trigger = secondary.getByRole("button", { name: "+ 3 other technologies & tools" });
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    const list = secondary.getByRole("list", { name: "Other technologies & tools" });
    await expect(list.getByRole("listitem")).toHaveText(["Python", "PHP", "Make"]);
    await page.keyboard.press("Space");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(list).toBeHidden();
  });

  test("shows the education records as compact rows in their sections, without kind labels", async ({
    page,
  }) => {
    await page.goto(`${website.url}/experience`);
    for (const section of educationSections) {
      const region = page.getByRole("region", { name: section.heading, exact: true });
      await expect(region).toHaveAttribute("id", section.anchor);
      const rows = region
        .getByRole("list", { name: section.heading, exact: true })
        .locator(":scope > li");
      await expect(rows).toHaveCount(section.rows.length);
      for (const [index, record] of section.rows.entries()) {
        const row = rows.nth(index);
        await expect(row.getByRole("heading", { level: 3 })).toHaveText(record.title);
        await expect(row).toContainText(record.period);
        if (record.institution !== null) await expect(row).toContainText(record.institution);
      }
      // The heading says what the records are; no row repeats it as a tag.
      for (const label of ["School", "Certification", "Course", "Milestone"]) {
        await expect(region.getByText(label, { exact: true })).toHaveCount(0);
      }
    }
    // A course is never shown as a certification.
    await expect(
      page.getByRole("region", { name: "Certifications", exact: true }),
    ).not.toContainText("Building fictional agents");
  });

  test("shows each education record's logo above its title in the theme's variant, and nothing without one", async ({
    page,
  }) => {
    const shownIn = async (scheme: "light" | "dark" | "print") => {
      if (scheme === "print") {
        await page.emulateMedia({ media: "print" });
      } else {
        await page.emulateMedia({ media: "screen", colorScheme: scheme });
        await storeTheme(page, scheme);
        await page.goto(`${website.url}/experience`);
      }
      const slots = [];
      for (const section of educationSections) {
        const rows = page
          .getByRole("list", { name: section.heading, exact: true })
          .locator(":scope > li");
        for (const [index, record] of section.rows.entries()) {
          const row = rows.nth(index);
          const visible = row
            .locator('[data-slot="education-logo"], [data-slot="education-logo-dark"]')
            .filter({ visible: true });
          await expect(visible).toHaveCount(record.logo === null ? 0 : 1);
          // Decorative beside the institution's name: never announced.
          await expect(row.getByRole("img")).toHaveCount(0);
          if (record.logo === null) {
            slots.push(null);
            continue;
          }
          await expect(visible).toHaveAttribute("alt", "");
          await visible.scrollIntoViewIfNeeded();
          await expect
            .poll(() =>
              visible.evaluate(
                (element: HTMLImageElement) => element.complete && element.naturalWidth,
              ),
            )
            .toBeGreaterThan(0);
          // Above the title, starting where it starts.
          const [logoBox, titleBox] = await Promise.all([
            visible.boundingBox(),
            row.getByRole("heading", { level: 3 }).boundingBox(),
          ]);
          expect(Math.round(logoBox?.x ?? -1)).toBe(Math.round(titleBox?.x ?? -2));
          expect(logoBox?.y ?? 0).toBeLessThan(titleBox?.y ?? 0);
          slots.push(await visible.getAttribute("data-slot"));
        }
      }
      return slots;
    };
    // Education, Certifications, Courses, Milestones.
    expect(await shownIn("light")).toEqual([
      "education-logo",
      "education-logo",
      null,
      "education-logo",
    ]);
    // A logo without a dark-theme variant shows itself in the dark theme too.
    expect(await shownIn("dark")).toEqual([
      "education-logo-dark",
      "education-logo",
      null,
      "education-logo-dark",
    ]);
    // Print always shows the logo itself, even with the dark theme chosen.
    expect(await shownIn("print")).toEqual([
      "education-logo",
      "education-logo",
      null,
      "education-logo",
    ]);

    // A row without a logo starts its title where a row with one does.
    await page.emulateMedia({ media: "screen" });
    const left = (heading: string) =>
      page
        .getByRole("list", { name: heading, exact: true })
        .getByRole("heading", { level: 3 })
        .first()
        .evaluate((element) => Math.round(element.getBoundingClientRect().left));
    expect(await left("Courses")).toBe(await left("Education"));
  });

  test("links to each education section by its anchor", async ({ page }) => {
    for (const section of educationSections) {
      await page.goto(`${website.url}/experience#${section.anchor}`);
      await expect(
        page.getByRole("heading", { name: section.heading, exact: true }),
      ).toBeInViewport();
    }
  });

  test("links to an exploration and to a technology group by their stable anchors", async ({
    page,
  }) => {
    await page.goto(`${website.url}/experience#exploration-tool-scopes`);
    await expect(item(page, "exploration-tool-scopes")).toBeInViewport();
    await expect(item(page, "exploration-tool-scopes")).toBeFocused();

    // The independent R&D block as a whole, the target of the homepage's Now link.
    await page.goto("about:blank");
    await page.goto(`${website.url}/experience#independent-rd`);
    await expect(item(page, "independent-rd")).toBeInViewport();
    await expect(item(page, "independent-rd")).toBeFocused();

    // A link to the collapsed group opens it.
    await page.goto(`${website.url}/experience#technology-group-secondary`);
    const secondary = item(page, "technology-group-secondary");
    await expect(secondary.getByRole("button", { name: /other technologies/u })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await expect(secondary.getByRole("list", { name: "Other technologies & tools" })).toBeVisible();
    await expect(secondary).toBeInViewport();
    await expect(secondary).toBeFocused();

    // An unknown anchor opens nothing (a fresh load: a change of only the hash keeps the page).
    await page.goto("about:blank");
    await page.goto(`${website.url}/experience#exploration-unknown`);
    await expect(
      item(page, "technology-group-secondary").getByRole("button", { name: /other technologies/u }),
    ).toHaveAttribute("aria-expanded", "false");
  });

  for (const scheme of schemes) {
    for (const width of widths) {
      test(`fits ${String(width)} px in ${scheme} mode without violations`, async ({
        page,
      }, testInfo) => {
        await page.emulateMedia({ colorScheme: scheme });
        await page.setViewportSize({ width, height: 900 });
        await page.goto(`${website.url}/experience`);
        // One older experience opened, beside the current ones.
        await item(page, "experience-pinecrest-senior-developer")
          .locator('[data-slot="timeline-trigger"]')
          .click();
        await expect(
          item(page, "experience-pinecrest-senior-developer").getByRole("region"),
        ).toBeVisible();
        // And the other technologies.
        await page.getByRole("button", { name: /other technologies/u }).click();
        await expect(page.getByRole("list", { name: "Other technologies & tools" })).toBeVisible();
        await expectImagesLoaded(page);
        // No hover state in the picture.
        await page.mouse.move(0, 0);
        await expectNoHorizontalScroll(page);
        await expectAccessible(page);
        // Touch targets: every visible link and button is at least 44 px tall (the fixture has no
        // links inside running text).
        const heights = await page
          .locator("main a, main button, footer a")
          .evaluateAll((elements) =>
            elements
              .filter((element) => element.checkVisibility())
              .map((element) => element.getBoundingClientRect().height),
          );
        for (const height of heights) expect(height).toBeGreaterThanOrEqual(44);
        await page.screenshot({
          path: testInfo.outputPath(`experience-${String(width)}-${scheme}.png`),
          fullPage: true,
        });
        // The sections below the timeline at their real size, for review.
        for (const [name, section] of [
          ["independent-rd", page.locator("#independent-rd")],
          ["software-engineering", page.getByRole("region", { name: "Software engineering" })],
          ["ai-engineering", page.getByRole("region", { name: "AI engineering" })],
          ...educationSections.map(
            ({ anchor }) => [anchor, page.locator(`[id="${anchor}"]`)] as const,
          ),
        ] as const) {
          await section.screenshot({
            path: testInfo.outputPath(`experience-${name}-${String(width)}-${scheme}.png`),
          });
        }
      });
    }
  }
});

test.describe("experience page without experiences", () => {
  test("says that no experience is published yet", async ({ page }) => {
    const response = await page.goto("/experience");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Experience");
    await expect(page.locator("main")).toContainText("No experience is published yet.");
    await expect(page.locator('[data-slot="timeline"]')).toHaveCount(0);
    // Nor is there an empty section or a placeholder for what is not published.
    for (const name of [
      "Independent R&D",
      "Software engineering",
      "AI engineering",
      ...educationHeadings,
    ]) {
      await expect(page.getByRole("heading", { name, exact: true })).toHaveCount(0);
    }
    await expect(page.locator("main section")).toHaveCount(0);
    await expectAccessible(page);
  });
});

test.describe("experience page with schools only", () => {
  let api: Started;
  let website: Started;

  test.beforeAll(async () => {
    api = await startApi("with-long-content");
    website = await startWebsite(api.url);
  });

  test.afterAll(async () => {
    await website.stop();
    await api.stop();
  });

  test("shows the Education section alone, without empty education sections", async ({ page }) => {
    await page.goto(`${website.url}/experience`);
    const region = page.getByRole("region", { name: "Education", exact: true });
    await expect(region.getByRole("heading", { level: 3 })).toHaveText([
      "Transport informatics and logistics systems engineering, master's degree",
    ]);
    for (const name of ["Certifications", "Courses", "Milestones"]) {
      await expect(page.getByRole("heading", { name, exact: true })).toHaveCount(0);
    }
    await expect(page.locator("#certifications, #courses, #milestones")).toHaveCount(0);
  });
});
