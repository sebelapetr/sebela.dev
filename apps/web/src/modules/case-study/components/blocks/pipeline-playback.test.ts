import { describe, expect, it } from "vitest";

import { scenarioPlayback } from "./pipeline-playback";

const STEPS = [{ id: "screen" }, { id: "route" }, { id: "answer" }, { id: "check" }];

describe("scenarioPlayback", () => {
  it("reveals one reached step per frame and the outcome at the end", () => {
    const playback = scenarioPlayback(STEPS, {
      steps: [
        { stage: "screen", verdict: "pass", text: "Clean." },
        { stage: "route", verdict: "info", text: "To the profile." },
        { stage: "answer", verdict: "pass", text: "Answered." },
        { stage: "check", verdict: "pass", text: "Cited." },
      ],
    });

    expect(playback.frames).toBe(4);
    expect(playback.stagesAt(0).map((view) => view.kind)).toEqual([
      "pending",
      "pending",
      "pending",
      "pending",
    ]);
    expect(playback.stagesAt(2)).toEqual([
      { kind: "reached", verdict: "pass", text: "Clean." },
      { kind: "reached", verdict: "info", text: "To the profile." },
      { kind: "pending" },
      { kind: "pending" },
    ]);
    expect(playback.outcomeAt(3)).toBe(false);
    expect(playback.outcomeAt(4)).toBe(true);
  });

  it("marks the steps after an early stop as not reached on the last frame", () => {
    const playback = scenarioPlayback(STEPS, {
      steps: [
        { stage: "screen", verdict: "pass", text: "Clean." },
        { stage: "route", verdict: "block", text: "Refused." },
      ],
    });

    expect(playback.frames).toBe(2);
    expect(playback.stagesAt(1).map((view) => view.kind)).toEqual([
      "reached",
      "pending",
      "pending",
      "pending",
    ]);
    expect(playback.stagesAt(2)).toEqual([
      { kind: "reached", verdict: "pass", text: "Clean." },
      { kind: "reached", verdict: "block", text: "Refused." },
      { kind: "not-reached" },
      { kind: "not-reached" },
    ]);
    expect(playback.outcomeAt(2)).toBe(true);
  });

  it("shows a skipped step as not reached once the playback passes it", () => {
    const playback = scenarioPlayback(STEPS, {
      steps: [
        { stage: "screen", verdict: "pass", text: "Clean." },
        { stage: "answer", verdict: "warn", text: "No source." },
      ],
    });

    expect(playback.frames).toBe(3);
    expect(playback.stagesAt(2).map((view) => view.kind)).toEqual([
      "reached",
      "not-reached",
      "pending",
      "pending",
    ]);
    expect(playback.stagesAt(3).map((view) => view.kind)).toEqual([
      "reached",
      "not-reached",
      "reached",
      "not-reached",
    ]);
  });

  it("clamps frames outside the playback to its ends", () => {
    const playback = scenarioPlayback(STEPS, {
      steps: [{ stage: "screen", verdict: "block", text: "Refused." }],
    });

    expect(playback.stagesAt(-3)).toEqual(playback.stagesAt(0));
    expect(playback.stagesAt(99)).toEqual(playback.stagesAt(playback.frames));
    expect(playback.outcomeAt(99)).toBe(true);
  });
});
