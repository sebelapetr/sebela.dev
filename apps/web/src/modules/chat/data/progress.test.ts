import { describe, expect, it } from "vitest";

import { chatReadToolNames } from "@sebela/contracts";

import {
  receiveChatEvent,
  restartChatTurn,
  startChatTurn,
  stopChatTurn,
  type ChatTurn,
} from "./conversation";
import { chatToolLabel, describeChatProgress, formatChatStepDuration } from "./progress";

const REQUEST = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
const MESSAGE = "9f8e7d6c-5b4a-4c3d-8e2f-1a0b9c8d7e6f";

let nextId = 0;

function event(fields: Record<string, unknown>) {
  const raw = { requestId: REQUEST, messageId: MESSAGE, eventId: nextId, ...fields };
  nextId += 1;
  return raw;
}

/**
 * A turn that started and reached these stages, a second apart from 10:00:00. A stage is its code,
 * its tool (or null) and the language its status reports.
 */
function turnWith(
  question: string,
  stages: readonly (readonly [string, (string | null)?, string?])[],
  after: readonly Record<string, unknown>[] = [],
): ChatTurn {
  nextId = 0;
  const events: unknown[] = [event({ type: "start" })];
  stages.forEach(([code, tool, language], index) => {
    events.push(
      event({
        type: "status",
        code,
        ...(tool == undefined ? {} : { tool }),
        ...(language === undefined ? {} : { language }),
        at: new Date(Date.UTC(2026, 11, 7, 10, 0, index)).toISOString(),
      }),
    );
  });
  for (const fields of after) events.push(event(fields));
  return events.reduce<ChatTurn>(
    (turn, raw) => receiveChatEvent(turn, raw),
    startChatTurn(REQUEST, question),
  );
}

const QUESTION = "What does Casey Morrow build?";

describe("chatToolLabel", () => {
  it("names every read tool of the registry in both languages", () => {
    for (const tool of chatReadToolNames) {
      const english = chatToolLabel(tool, "en");
      const czech = chatToolLabel(tool, "cs");
      expect(english).toMatch(/^Reading /u);
      expect(czech).toMatch(/^Čtu /u);
      expect(english).not.toContain(tool);
    }
  });

  it("says the same thing for two tools only where they read the same thing", () => {
    const labels = chatReadToolNames.map((tool) => chatToolLabel(tool, "en"));
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("gives an unknown tool a generic label, never its raw name", () => {
    expect(chatToolLabel("list_secrets", "en")).toBe("Reading the profile records");
    expect(chatToolLabel("list_secrets", "cs")).toBe("Čtu záznamy profilu");
  });
});

describe("describeChatProgress", () => {
  it("shows nothing before the first stage", () => {
    expect(describeChatProgress(startChatTurn(REQUEST, QUESTION))).toBeNull();
    expect(describeChatProgress(turnWith(QUESTION, []))).toBeNull();
  });

  it("lists the stages in order while the answer is prepared, the last one current", () => {
    const progress = describeChatProgress(
      turnWith(QUESTION, [["received"], ["checking"], ["thinking"], ["reading", "get_profile"]]),
    );

    expect(progress).toMatchObject({ mode: "live", language: "en" });
    expect(progress?.steps.map(({ label, state }) => [label, state])).toEqual([
      ["Question received", "done"],
      ["Checking the question", "done"],
      ["Planning the answer", "done"],
      ["Reading the profile", "current"],
    ]);
    expect(progress?.announcement).toBe("Reading the profile…");
  });

  it("gives each finished stage the time until the next one, none to the current one", () => {
    const progress = describeChatProgress(turnWith(QUESTION, [["received"], ["checking"]]));

    expect(progress?.steps.map(({ durationMs }) => durationMs)).toEqual([1000, null]);
  });

  it("names a later drafting differently from the first planning", () => {
    const progress = describeChatProgress(
      turnWith(QUESTION, [["thinking"], ["reading", "list_projects"], ["thinking"], ["verifying"]]),
    );

    expect(progress?.steps.map(({ label }) => label)).toEqual([
      "Planning the answer",
      "Reading the projects",
      "Drafting the answer",
      "Checking the answer",
    ]);
  });

  it("shows two readings of different tools as two stages", () => {
    const progress = describeChatProgress(
      turnWith(QUESTION, [
        ["reading", "list_experiences"],
        ["reading", "list_services"],
      ]),
    );

    expect(progress?.steps.map(({ label }) => label)).toEqual([
      "Reading the experience",
      "Reading the services",
    ]);
  });

  it("merges a stage repeated at once into one, timed from its first report", () => {
    const progress = describeChatProgress(
      turnWith(QUESTION, [["retrying"], ["retrying"], ["thinking"]]),
    );

    expect(progress?.steps.map(({ label, durationMs }) => [label, durationMs])).toEqual([
      ["Trying again", 2000],
      ["Planning the answer", null],
    ]);
  });

  it("never shows done as a stage of its own, and finishes the last one with it", () => {
    const progress = describeChatProgress(
      turnWith(QUESTION, [["thinking"], ["verifying"], ["done"]]),
    );

    expect(
      progress?.steps.map(({ label, state, durationMs }) => [label, state, durationMs]),
    ).toEqual([
      ["Planning the answer", "done", 1000],
      ["Checking the answer", "done", 1000],
    ]);
    // Still open: the last stage stays what was said, so nothing new is announced.
    expect(progress?.announcement).toBe("Checking the answer…");
  });

  it("folds into a summary once the approved answer arrives, every stage finished", () => {
    const progress = describeChatProgress(
      turnWith(
        QUESTION,
        [["received"], ["reading", "get_profile"], ["verifying"]],
        [{ type: "text_delta", text: "Casey Morrow builds fictional systems." }],
      ),
    );

    expect(progress).toMatchObject({
      mode: "summary",
      title: "How this answer was prepared",
      announcement: "Checking the answer…",
    });
    expect(progress?.steps.every(({ state }) => state === "done")).toBe(true);
  });

  it("says nothing more once the answer ended", () => {
    const progress = describeChatProgress(
      turnWith(
        QUESTION,
        [["received"], ["verifying"]],
        [
          { type: "text_delta", text: "Casey Morrow builds fictional systems." },
          { type: "complete", outcome: "answered" },
        ],
      ),
    );

    expect(progress?.mode).toBe("summary");
    expect(progress?.announcement).toBeNull();
  });

  it("marks where an answer stopped, never as finished", () => {
    const stopped = stopChatTurn(turnWith(QUESTION, [["received"], ["checking"]]));
    const progress = describeChatProgress(stopped);

    expect(progress?.mode).toBe("summary");
    expect(progress?.steps.map(({ state }) => state)).toEqual(["done", "stopped"]);
    expect(progress?.stoppedLabel).toBe("Stopped");
  });

  it("marks where a failed answer stopped", () => {
    const failed = turnWith(
      QUESTION,
      [["received"], ["thinking"]],
      [{ type: "error", code: "timeout", retryable: true }],
    );

    expect(describeChatProgress(failed)?.steps.map(({ state }) => state)).toEqual([
      "done",
      "stopped",
    ]);
  });

  it("marks where a failed answer stopped even after the attempt reported done", () => {
    const failed = turnWith(
      QUESTION,
      [["received"], ["thinking"], ["verifying"], ["done"]],
      [{ type: "error", code: "timeout", retryable: true }],
    );
    const progress = describeChatProgress(failed);

    expect(progress?.mode).toBe("summary");
    expect(progress?.steps.map(({ state, durationMs }) => [state, durationMs])).toEqual([
      ["done", 1000],
      ["done", 1000],
      ["stopped", null],
    ]);
  });

  it("marks where a stopped answer stopped even after the attempt reported done", () => {
    const stopped = stopChatTurn(turnWith(QUESTION, [["received"], ["verifying"], ["done"]]));

    expect(describeChatProgress(stopped)?.steps.map(({ state }) => state)).toEqual([
      "done",
      "stopped",
    ]);
  });

  it("gives no time to a stage that took less than a tenth of a second", () => {
    const progress = describeChatProgress(
      turnWith(
        QUESTION,
        [["received"]],
        [
          { type: "status", code: "checking", at: "2026-12-07T10:00:00.040Z" },
          { type: "status", code: "thinking", at: "2026-12-07T10:00:00.140Z" },
          { type: "status", code: "verifying", at: "2026-12-07T10:00:01.000Z" },
        ],
      ),
    );

    expect(progress?.steps.map(({ durationMs }) => durationMs)).toEqual([null, 100, 860, null]);
  });

  it("labels the stages in the language the attempt's status reports", () => {
    const progress = describeChatProgress(turnWith("Brindle Labs?", [["received", null, "cs"]]));

    expect(progress).toMatchObject({ language: "cs", title: "Jak odpověď vznikla" });
    expect(progress?.steps.map(({ label }) => label)).toEqual(["Otázka přijata"]);
  });

  it("speaks English until a status reports the language, whatever the question looks like", () => {
    const progress = describeChatProgress(
      turnWith("Na čem teď Casey Morrow pracuje?", [["received"], ["checking"]]),
    );

    expect(progress?.language).toBe("en");
    expect(progress?.steps.map(({ label }) => label)).toEqual([
      "Question received",
      "Checking the question",
    ]);
  });

  it("keeps the first language the attempt reported", () => {
    const progress = describeChatProgress(
      turnWith(QUESTION, [["received", null, "cs"], ["checking", null, "en"], ["thinking"]]),
    );

    expect(progress?.language).toBe("cs");
    expect(progress?.announcement).toBe("Plánuji odpověď…");
  });

  it("switches to the language once it arrives on a later status", () => {
    const progress = describeChatProgress(
      turnWith(QUESTION, [["received"], ["checking", null, "cs"]]),
    );

    expect(progress?.language).toBe("cs");
    expect(progress?.steps.map(({ label }) => label)).toEqual([
      "Otázka přijata",
      "Kontroluji otázku",
    ]);
  });

  it("forgets the language of an attempt that was replaced", () => {
    const first = turnWith(
      QUESTION,
      [["received", null, "cs"]],
      [{ type: "error", code: "timeout", retryable: true }],
    );
    const again = [
      event({ type: "start" }),
      event({ type: "status", code: "received", at: "2026-12-07T10:00:05.000Z" }),
    ].reduce<ChatTurn>((turn, raw) => receiveChatEvent(turn, raw), restartChatTurn(first));

    expect(describeChatProgress(again)?.language).toBe("en");
  });

  it("drops a status reporting a language it does not know", () => {
    const progress = describeChatProgress(
      turnWith(QUESTION, [["received", null, "de"], ["checking"]]),
    );

    expect(progress?.language).toBe("en");
    expect(progress?.steps.map(({ label }) => label)).toEqual(["Checking the question"]);
  });

  it("speaks Czech to an attempt that reports Czech", () => {
    const progress = describeChatProgress(
      turnWith("Na čem teď Casey Morrow pracuje?", [
        ["received", null, "cs"],
        ["checking"],
        ["thinking"],
        ["reading", "list_experiences"],
        ["thinking"],
        ["verifying"],
        ["retrying"],
        ["compacting"],
      ]),
    );

    expect(progress?.language).toBe("cs");
    expect(progress?.steps.map(({ label }) => label)).toEqual([
      "Otázka přijata",
      "Kontroluji otázku",
      "Plánuji odpověď",
      "Čtu pracovní zkušenosti",
      "Píšu odpověď",
      "Ověřuji odpověď",
      "Zkouším to znovu",
      "Zhušťuji pracovní kontext",
    ]);
    expect(progress?.announcement).toBe("Zhušťuji pracovní kontext…");
  });

  it("titles the Czech summary in Czech", () => {
    const progress = describeChatProgress(
      turnWith(
        "Co Casey Morrow umí?",
        [["received", null, "cs"]],
        [{ type: "text_delta", text: "Hodně." }],
      ),
    );

    expect(progress?.title).toBe("Jak odpověď vznikla");
    expect(progress?.stoppedLabel).toBe("Zastaveno");
  });

  it("gives each stage its own key, stable as more stages come", () => {
    const early = describeChatProgress(turnWith(QUESTION, [["received"], ["thinking"]]));
    const later = describeChatProgress(
      turnWith(QUESTION, [["received"], ["thinking"], ["reading", "get_profile"]]),
    );

    expect(later?.steps.slice(0, 2).map(({ key }) => key)).toEqual(
      early?.steps.map(({ key }) => key),
    );
    expect(new Set(later?.steps.map(({ key }) => key)).size).toBe(3);
  });
});

describe("formatChatStepDuration", () => {
  it.each([
    [0, "en", "0.0 s"],
    [420, "en", "0.4 s"],
    [9_940, "en", "9.9 s"],
    [12_400, "en", "12 s"],
    [65_000, "en", "1 min 5 s"],
    [420, "cs", "0,4 s"],
    [65_000, "cs", "1 min 5 s"],
  ] as const)("says %d ms in %s as %j", (ms, language, text) => {
    expect(formatChatStepDuration(ms, language)).toBe(text);
  });
});
