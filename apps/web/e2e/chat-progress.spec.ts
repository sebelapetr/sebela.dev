import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { serveChatStack } from "./chat-stack";

// The live progress of an answer and the gradual reveal of the approved text, over the real chat
// path (e2e/chat-stack.ts): the stages in order with a spinner on the current one, their summary
// folded under the answer, Stop mid-way, reduced motion and what a screen reader hears. The
// fictional model's `slow` scenario waits in the Security call for the gate, so an answer stays at
// "Checking the question" while a test looks at it; its Security attempt gives up after 8 s, so
// every wait for an open answer is short. Once the gate opens the fictional model answers at once;
// the AI service posts its queued stages before the result, so a summary holds the whole journey,
// each stage timed. Nothing here calls a provider or Cloudflare.

const answerText = "Ilsa Marrow is a fictional engineer who builds evaluated assistants.";
const question = "What does Ilsa Marrow build?";
const title = "How this answer was prepared";

const widths = [360, 768, 1280] as const;
const schemes = ["light", "dark"] as const;

async function hydrated(page: Page) {
  await page.waitForFunction(
    () => (window.history.state as { __NA?: boolean } | null)?.__NA === true,
  );
}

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

const conversation = (page: Page) => page.getByRole("list", { name: "Conversation" });
const turns = (page: Page) => conversation(page).locator(":scope > li");
const composer = (page: Page) => page.getByRole("combobox", { name: "Your question" });
const stopButton = (page: Page) => page.getByRole("button", { name: "Stop answering" });
const stages = (page: Page, name = title) => turns(page).last().getByRole("list", { name });
const summary = (page: Page, name = title) => turns(page).last().getByRole("button", { name });
const currentStage = (page: Page) => turns(page).last().locator("[aria-current='step']");

async function answered(page: Page) {
  await expect(turns(page).last().locator("[aria-busy='false']")).toHaveCount(1);
}

async function openAsk(page: Page, url: string) {
  await page.goto(`${url}/ask`);
  await hydrated(page);
  await expect(page.getByText("Loading your conversation…")).toHaveCount(0);
}

async function ask(page: Page, text: string) {
  await composer(page).fill(text);
  await composer(page).press("Enter");
}

/** The name of the spinner's animation on the current stage; "none" while it stands still. */
function spinnerAnimation(page: Page) {
  return currentStage(page)
    .locator("svg")
    .evaluate((icon) => getComputedStyle(icon).animationName);
}

/** Records what the page's polite live region says, each change once. */
async function recordAnnouncements(page: Page) {
  await page.evaluate(() => {
    const region = document.querySelector("[role='status'][aria-live='polite']");
    if (region === null) throw new Error("no live region");
    const seen: string[] = [];
    (window as unknown as { announced: string[] }).announced = seen;
    new MutationObserver(() => {
      const text = region.textContent;
      if (seen.at(-1) !== text) seen.push(text);
    }).observe(region, { childList: true, subtree: true, characterData: true });
  });
}

const announced = (page: Page) =>
  page.evaluate(() => (window as unknown as { announced: string[] }).announced);

/**
 * Watches the conversation for the answer: whether a reveal ran (words still to come hidden),
 * whether the answer's text was ever there only in part, and whether its sources or cards were
 * shown while words were still to come.
 */
async function watchReveal(page: Page, text: string) {
  await page.evaluate((whole) => {
    const seen = { revealed: false, partial: false, evidenceEarly: false };
    (window as unknown as { reveal: typeof seen }).reveal = seen;
    const fragment = whole.split(" ").slice(2, 5).join(" ");
    new MutationObserver(() => {
      const turn = document.querySelector("[aria-label='Conversation'] > li:last-child");
      if (turn === null) return;
      const text = turn.textContent;
      if (text.includes(fragment) && !text.includes(whole)) seen.partial = true;
      const revealing = turn.querySelector("p .opacity-0") !== null;
      if (revealing) seen.revealed = true;
      // The evidence keeps its place during the reveal, but must not be visible.
      const evidence = turn.querySelector("[aria-label='Sources'], [aria-label='Cards']");
      if (revealing && evidence?.checkVisibility({ visibilityProperty: true }) === true)
        seen.evidenceEarly = true;
    }).observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["class"],
    });
  }, text);
}

/** Every stage of the fictional model's journey, in the order they are reached. */
const allStages = [
  "Question received",
  "Checking the question",
  "Planning the answer",
  "Reading the profile",
  "Drafting the answer",
  "Checking the answer",
];

/** A finished stage: its label, with the time it took when that was 0.1 s or more. */
const finished = (label: string) => new RegExp(`^${label}(?: · \\d+[.,]\\d s)?$`, "u");

/** The summary holds the whole journey in order, each stage finished. */
async function expectWholeJourney(page: Page, name = title) {
  await expect(stages(page, name).getByRole("listitem")).toHaveText(allStages.map(finished));
}

const revealSeen = (page: Page) =>
  page.evaluate(
    () =>
      (
        window as unknown as {
          reveal: { revealed: boolean; partial: boolean; evidenceEarly: boolean };
        }
      ).reveal,
  );

test.describe("the live progress of an answer", () => {
  const stack = serveChatStack({ scenario: "slow" });

  test.beforeEach(async () => {
    await stack().closeGate();
  });

  test("shows the stages in order, then folds them under the revealed answer", async ({ page }) => {
    await openAsk(page, stack().url);
    await watchReveal(page, answerText);
    await ask(page, question);

    await expect(currentStage(page)).toHaveText("Checking the question");
    await expect(stages(page).getByRole("listitem")).toHaveText([
      finished("Question received"),
      "Checking the question",
    ]);
    expect(await spinnerAnimation(page)).not.toBe("none");
    // The gate holds the question check, so that stage takes at least this long and its
    // duration must show once it is finished.
    const held = Date.now();
    await expect.poll(() => Date.now() - held).toBeGreaterThanOrEqual(500);

    await stack().openGate();
    await answered(page);
    await expect(turns(page).last()).toContainText(answerText);
    // Folded once the answer is there: the stages are behind a collapsed disclosure.
    await expect(summary(page)).toHaveAttribute("aria-expanded", "false");
    await expect(stages(page)).toHaveCount(0);
    await expect(currentStage(page)).toHaveCount(0);

    await summary(page).click();
    await expect(summary(page)).toHaveAttribute("aria-expanded", "true");
    await expectWholeJourney(page);
    await expect(stages(page).getByRole("listitem").nth(1)).toHaveText(
      /^Checking the question · \d+[.,]\d s$/u,
    );

    // The approved answer appeared word by word on screen, yet was whole in the page from the
    // start, and its sources and cards came only after it.
    const seen = await revealSeen(page);
    expect(seen).toEqual({ revealed: true, partial: false, evidenceEarly: false });
  });

  test("Stop mid-way marks where the answer stopped", async ({ page }) => {
    await openAsk(page, stack().url);
    await ask(page, question);
    await expect(currentStage(page)).toHaveText("Checking the question");

    await stopButton(page).click();
    await answered(page);
    await expect(turns(page).last().getByText("The answer was stopped.")).toBeVisible();
    await expect(currentStage(page)).toHaveCount(0);
    await summary(page).click();
    await expect(stages(page).getByRole("listitem")).toHaveText([
      finished("Question received"),
      "Checking the question · Stopped",
    ]);
  });

  test("stands still and shows the answer at once under reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openAsk(page, stack().url);
    await watchReveal(page, answerText);
    await ask(page, question);
    await expect(currentStage(page)).toHaveText("Checking the question");
    expect(await spinnerAnimation(page)).toBe("none");

    await stack().openGate();
    await answered(page);
    await expect(turns(page).last()).toContainText(answerText);
    expect(await revealSeen(page)).toEqual({
      revealed: false,
      partial: false,
      evidenceEarly: false,
    });
  });

  test("tells a screen reader each stage once, then the answer", async ({ page }) => {
    await openAsk(page, stack().url);
    await recordAnnouncements(page);
    await ask(page, question);
    await expect(currentStage(page)).toHaveText("Checking the question");
    await stack().openGate();
    await answered(page);

    await expect.poll(async () => (await announced(page)).at(-1)).toContain(answerText);
    const said = await announced(page);
    // Stages only while the answer is prepared, in order, each once (two that arrive together may
    // be said as the later one); never a piece of the answer.
    const order = [
      "Answering…",
      "Question received…",
      "Checking the question…",
      "Planning the answer…",
      "Reading the profile…",
      "Drafting the answer…",
      "Checking the answer…",
    ];
    const positions = said.slice(0, -1).map((text) => order.indexOf(text));
    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...new Set(positions)].sort((a, b) => a - b));
    expect(said).toContain("Checking the question…");
  });

  test("speaks Czech once the attempt reports Czech", async ({ page }, testInfo) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openAsk(page, stack().url);
    await ask(page, "Co Ilsa Marrow umí?");
    await expect(currentStage(page)).toHaveText("Kontroluji otázku");
    await page.mouse.move(0, 0);
    await page.screenshot({ path: testInfo.outputPath("progress-czech-live.png") });
    await stack().openGate();
    await answered(page);
    await summary(page, "Jak odpověď vznikla").click();
    await page.mouse.move(0, 0);
    await page.screenshot({ path: testInfo.outputPath("progress-czech-summary.png") });
    await expect(stages(page, "Jak odpověď vznikla").getByRole("listitem").first()).toHaveText(
      finished("Otázka přijata"),
    );
    await expect(stages(page, "Jak odpověď vznikla").getByRole("listitem").nth(1)).toHaveText(
      finished("Kontroluji otázku"),
    );
  });
});

test.describe("the live progress's layout", () => {
  const stack = serveChatStack({ scenario: "slow" });

  test.beforeEach(async () => {
    await stack().closeGate();
  });

  for (const scheme of schemes) {
    for (const width of widths) {
      test(`fits ${String(width)} px in ${scheme} mode without violations`, async ({
        page,
      }, testInfo) => {
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
        await page.setViewportSize({ width, height: 900 });
        const shot = (name: string) =>
          page.screenshot({
            path: testInfo.outputPath(`progress-${name}-${String(width)}-${scheme}.png`),
          });
        await openAsk(page, stack().url);
        await ask(page, question);
        await expect(currentStage(page)).toHaveText("Checking the question");
        await expectNoHorizontalScroll(page);
        await expectAccessible(page);
        await page.mouse.move(0, 0);
        await shot("live");

        await stack().openGate();
        await answered(page);
        await summary(page).click();
        await expectWholeJourney(page);
        const box = await summary(page).boundingBox();
        if (box === null) throw new Error("summary not laid out");
        expect(box.height).toBeGreaterThanOrEqual(44);
        await expectNoHorizontalScroll(page);
        await expectAccessible(page);
        await page.mouse.move(0, 0);
        await shot("summary");
      });
    }
  }
});
