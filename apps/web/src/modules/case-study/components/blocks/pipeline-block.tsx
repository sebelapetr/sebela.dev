"use client";

import { useEffect, useState } from "react";
import { CircleDashed, Info, Pause, Play } from "lucide-react";

import { Button } from "@sebela/ui/components/button";

import type { CaseStudyBlock } from "../../../profile";
import { useEnhanced } from "../../hooks/use-enhanced";
import { BlockFrame } from "./block-frame";
import { scenarioPlayback, verdictLabel, type StageView } from "./pipeline-playback";
import { ToggleChip } from "./toggle-chip";
import { VerdictTag } from "./verdict-tag";

type PipelineProps = Extract<CaseStudyBlock, { type: "pipeline" }>["props"];
type Scenario = NonNullable<PipelineProps["scenarios"]>[number];

/** How long playback stays on one step. */
const STEP_MS = 1000;

const number = (index: number) => String(index + 1).padStart(2, "0");

/**
 * A pipeline: its steps in order on a rail (number, name, what it does, what it hands on), an
 * optional example input, and the scenarios that run through it with what each step decided and
 * how it ended; a scenario that stops early marks the steps it never reached. The note says the
 * scenarios are illustrative and is always shown.
 *
 * Without JavaScript every scenario shows its whole trace. With it, chips pick one scenario,
 * selecting a step marks it current, and Play walks the steps (or the picked scenario) one a
 * second until it ends or is stopped; nothing plays on its own. A live caption says each step.
 */
export function PipelineBlock({ props }: { readonly props: PipelineProps }) {
  const enhanced = useEnhanced();
  const { steps, example, scenarios = [], note } = props;
  const [picked, setPicked] = useState(0);
  const scenario = scenarios[picked];
  const playback = scenario === undefined ? null : scenarioPlayback(steps, scenario);
  // `null` shows the whole trace; a number shows the playback up to that frame.
  const [frame, setFrame] = useState<number | null>(null);
  const [current, setCurrent] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);

  // Each tick moves one step on; the last step (or the scenario's last frame) ends the playback.
  const withScenario = playback !== null;
  const last = playback === null ? steps.length - 1 : playback.frames;
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      if (withScenario) {
        setFrame((at) => {
          const next = Math.min((at ?? 0) + 1, last);
          setCurrent(next - 1);
          if (next >= last) setPlaying(false);
          return next;
        });
      } else {
        setCurrent((at) => {
          const next = Math.min(at === null ? 0 : at + 1, last);
          if (next >= last) setPlaying(false);
          return next;
        });
      }
    }, STEP_MS);
    return () => {
      clearInterval(timer);
    };
  }, [playing, withScenario, last]);

  const shownFrame = frame ?? playback?.frames ?? 0;

  function captionFor(): string {
    if (scenario !== undefined && frame === 0 && current === null) {
      return `${scenario.label}: ${scenario.input}`;
    }
    if (current === null) return "";
    const step = steps[current];
    if (step === undefined) return "";
    const start = `Step ${String(current + 1)} of ${String(steps.length)}: ${step.label}.`;
    if (scenario === undefined || playback === null) return `${start} ${step.does}`;
    const view = playback.stagesAt(shownFrame)[current];
    const said =
      view?.kind === "reached"
        ? `${verdictLabel[view.verdict]}: ${view.text}`
        : view?.kind === "not-reached"
          ? "Not reached."
          : "";
    const outcome =
      playback.outcomeAt(shownFrame) && current === playback.frames - 1
        ? ` Outcome: ${verdictLabel[scenario.outcome.verdict]}. ${scenario.outcome.text}`
        : "";
    return `${start} ${said}${outcome}`;
  }

  function play() {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (playback === null) {
      setCurrent(0);
    } else {
      setFrame(0);
      setCurrent(null);
    }
    setPlaying(true);
  }

  function select(index: number) {
    setPlaying(false);
    setCurrent(index);
    if (playback !== null) setFrame(Math.min(index + 1, playback.frames));
  }

  function pick(index: number) {
    setPlaying(false);
    setPicked(index);
    setFrame(null);
    setCurrent(null);
  }

  const stepLabels = steps.map((step) => step.label);

  return (
    <BlockFrame common={props} wide slot="case-study-pipeline">
      {example === undefined ? null : (
        <p className="flex flex-col gap-1 border-l border-border pl-4">
          <span className="type-label">{example.label}</span>
          <span className="text-pretty">{example.input}</span>
        </p>
      )}
      {enhanced ? (
        <div>
          <Button variant="outline" onClick={play} data-slot="pipeline-play">
            {playing ? (
              <Pause aria-hidden="true" data-icon="inline-start" />
            ) : (
              <Play aria-hidden="true" data-icon="inline-start" />
            )}
            {playing ? "Stop" : scenario === undefined ? "Play the steps" : "Play the scenario"}
          </Button>
        </div>
      ) : null}
      <ol aria-label="Steps" className="flex flex-col">
        {steps.map((step, index) => {
          const isCurrent = enhanced && current === index;
          const body = (
            <>
              <span
                aria-hidden="true"
                className={`type-tag z-10 flex size-8 shrink-0 items-center justify-center rounded-full border font-mono ${
                  isCurrent
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-background"
                }`}
              >
                {number(index)}
              </span>
              <span className="flex min-w-0 flex-col gap-1 pt-1 pb-6 text-left">
                <span className="font-semibold text-pretty">{step.label}</span>
                <span className="text-sm text-pretty text-muted-foreground">{step.does}</span>
                {step.output === undefined ? null : (
                  <span className="type-label text-pretty">→ {step.output}</span>
                )}
              </span>
            </>
          );
          return (
            <li
              key={step.id}
              aria-current={isCurrent ? "step" : undefined}
              className="relative before:absolute before:top-8 before:bottom-0 before:left-4 before:w-px before:bg-border last:before:hidden"
            >
              {enhanced ? (
                <button
                  type="button"
                  onClick={() => {
                    select(index);
                  }}
                  className="flex w-full min-w-0 gap-4 rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {body}
                </button>
              ) : (
                <div className="flex min-w-0 gap-4">{body}</div>
              )}
            </li>
          );
        })}
      </ol>
      {scenarios.length === 0 ? null : (
        <div className="flex flex-col gap-4">
          <p className="type-label">Scenarios</p>
          {enhanced ? (
            <>
              <div role="group" aria-label="Scenario" className="flex flex-wrap gap-2">
                {scenarios.map((each, index) => (
                  <ToggleChip
                    key={each.id}
                    pressed={picked === index}
                    onPressedChange={() => {
                      pick(index);
                    }}
                  >
                    {each.label}
                  </ToggleChip>
                ))}
              </div>
              {scenario === undefined || playback === null ? null : (
                <ScenarioTrace
                  scenario={scenario}
                  stepLabels={stepLabels}
                  views={playback.stagesAt(shownFrame)}
                  outcome={playback.outcomeAt(shownFrame)}
                  current={current}
                />
              )}
            </>
          ) : (
            scenarios.map((each) => {
              const full = scenarioPlayback(steps, each);
              return (
                <ScenarioTrace
                  key={each.id}
                  scenario={each}
                  stepLabels={stepLabels}
                  views={full.stagesAt(full.frames)}
                  outcome
                  current={null}
                />
              );
            })
          )}
        </div>
      )}
      <p
        aria-live="polite"
        data-slot="pipeline-caption"
        className="text-sm text-pretty empty:hidden"
      >
        {enhanced ? captionFor() : ""}
      </p>
      {note === undefined ? null : (
        <p className="flex items-start gap-2 text-sm text-pretty text-muted-foreground">
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{note}</span>
        </p>
      )}
    </BlockFrame>
  );
}

/** One scenario's trace: its input, what each step decided or that it was not reached, the outcome. */
function ScenarioTrace({
  scenario,
  stepLabels,
  views,
  outcome,
  current,
}: {
  readonly scenario: Scenario;
  readonly stepLabels: readonly string[];
  readonly views: readonly StageView[];
  readonly outcome: boolean;
  readonly current: number | null;
}) {
  return (
    <section
      aria-label={`Scenario: ${scenario.label}`}
      data-slot="pipeline-scenario"
      className="flex flex-col gap-4 rounded-md border border-border p-4"
    >
      <div className="flex flex-col gap-1">
        <p className="font-semibold text-pretty">{scenario.label}</p>
        <p className="type-label">Input</p>
        <p className="text-pretty">{scenario.input}</p>
      </div>
      <ol className="flex flex-col gap-3">
        {views.map((view, index) => (
          // A step's place in the pipeline is its identity here; steps never move.
          <li
            key={index}
            data-state={view.kind}
            aria-current={current === index ? "step" : undefined}
            className="flex flex-col gap-1 border-t border-border pt-3 aria-[current=step]:border-foreground sm:flex-row sm:items-baseline sm:gap-4"
          >
            <span
              className={`text-sm font-medium sm:w-40 sm:shrink-0 ${view.kind === "reached" ? "" : "text-muted-foreground"}`}
            >
              {stepLabels[index]}
            </span>
            <StageText view={view} />
          </li>
        ))}
      </ol>
      {outcome ? (
        <div
          data-slot="pipeline-outcome"
          className="flex flex-col gap-2 border-t border-foreground pt-3 sm:flex-row sm:items-baseline sm:gap-4"
        >
          <p className="text-sm font-semibold sm:w-40 sm:shrink-0">Outcome</p>
          <p className="flex flex-wrap items-baseline gap-2">
            <VerdictTag verdict={scenario.outcome.verdict} />
            <span className="text-pretty">{scenario.outcome.text}</span>
          </p>
        </div>
      ) : null}
    </section>
  );
}

function StageText({ view }: { readonly view: StageView }) {
  switch (view.kind) {
    case "reached":
      return (
        <span className="flex flex-wrap items-baseline gap-2">
          <VerdictTag verdict={view.verdict} />
          <span className="text-sm text-pretty">{view.text}</span>
        </span>
      );
    case "not-reached":
      return (
        <span className="type-tag inline-flex items-center gap-1 self-start rounded-sm border border-dashed border-border px-1.5 text-muted-foreground">
          <CircleDashed aria-hidden="true" className="size-3.5" />
          Not reached
        </span>
      );
    case "pending":
      return <span className="text-sm text-muted-foreground">Not yet played</span>;
  }
}
