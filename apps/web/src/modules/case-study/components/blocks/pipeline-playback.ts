/** A verdict a scenario reaches at a step or at its end. */
export type Verdict = "pass" | "block" | "warn" | "info";

export interface ScenarioStep {
  readonly stage: string;
  readonly verdict: Verdict;
  readonly text: string;
}

/** What one step of the pipeline shows at a frame of a scenario's playback. */
export type StageView =
  | { readonly kind: "reached"; readonly verdict: Verdict; readonly text: string }
  | { readonly kind: "not-reached" }
  | { readonly kind: "pending" };

/** A scenario's playback, from nothing shown (frame 0) to its whole trace (`frames`). */
export interface ScenarioPlayback {
  /** The last frame, which shows every step and the outcome. */
  readonly frames: number;
  /** What each step of the pipeline shows at `frame`, in the pipeline's order. */
  readonly stagesAt: (frame: number) => readonly StageView[];
  /** Whether the outcome shows at `frame`. */
  readonly outcomeAt: (frame: number) => boolean;
}

/**
 * Plays a scenario through the pipeline's steps: each frame reveals the next step up to the last
 * one the scenario reaches; the final frame also marks every step it never reached and shows the
 * outcome. A step the scenario skips shows as not reached when the playback passes it.
 */
export function scenarioPlayback(
  steps: readonly { readonly id: string }[],
  scenario: { readonly steps: readonly ScenarioStep[] },
): ScenarioPlayback {
  const reached = new Map(scenario.steps.map((step) => [step.stage, step]));
  const frames = steps.reduce((last, step, index) => (reached.has(step.id) ? index : last), -1) + 1;
  const clamp = (frame: number) => Math.min(Math.max(frame, 0), frames);

  return {
    frames,
    stagesAt: (frame) => {
      const at = clamp(frame);
      return steps.map((step, index): StageView => {
        if (index >= at && at < frames) return { kind: "pending" };
        const trace = reached.get(step.id);
        return trace === undefined
          ? { kind: "not-reached" }
          : { kind: "reached", verdict: trace.verdict, text: trace.text };
      });
    },
    outcomeAt: (frame) => clamp(frame) === frames,
  };
}

/** A verdict in words, with the icon's name that goes with it; never colour alone. */
export const verdictLabel: Readonly<Record<Verdict, string>> = {
  pass: "Pass",
  block: "Blocked",
  warn: "Warning",
  info: "Info",
};
