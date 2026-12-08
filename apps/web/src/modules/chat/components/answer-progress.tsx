"use client";

import { Check, ChevronDown, CircleSlash, LoaderCircle } from "lucide-react";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@sebela/ui/components/collapsible";
import { cn } from "@sebela/ui/lib/utils";

import { formatChatStepDuration, type ChatProgress, type ChatProgressStep } from "../data/progress";

function StepIcon({ state }: { readonly state: ChatProgressStep["state"] }) {
  const className = "size-4 shrink-0";
  switch (state) {
    case "done":
      return <Check aria-hidden="true" className={className} />;
    case "current":
      // The one looping motion of the site, stopped for reduced motion (docs/design.md, Motion).
      return (
        <LoaderCircle
          aria-hidden="true"
          className={cn(className, "animate-spin motion-reduce:animate-none")}
        />
      );
    case "stopped":
      return <CircleSlash aria-hidden="true" className={className} />;
  }
}

/** The stages in order: a check and the time taken for each finished one, a spinner on the current. */
function Steps({ progress }: { readonly progress: ChatProgress }) {
  const { language, title, steps, stoppedLabel } = progress;
  return (
    <ol lang={language} aria-label={title} className="flex flex-col gap-1 text-sm">
      {steps.map(({ key, label, state, durationMs }) => (
        <li
          key={key}
          aria-current={state === "current" ? "step" : undefined}
          className={cn(
            "flex min-h-6 flex-wrap items-center gap-x-2",
            state === "current" ? "text-foreground" : "text-muted-foreground",
          )}
        >
          <StepIcon state={state} />
          <span>{label}</span>
          {/* Read as "Question received · 0.4 s"; the gap shows the space. */}
          {state === "stopped" ? (
            <>
              {" "}
              <span>· {stoppedLabel}</span>
            </>
          ) : durationMs === null ? null : (
            <>
              {" "}
              <span className="tabular-nums">· {formatChatStepDuration(durationMs, language)}</span>
            </>
          )}
        </li>
      ))}
    </ol>
  );
}

/**
 * How an answer is being prepared: the stages as they come while nothing of the answer arrived,
 * then folded into a disclosure, collapsed, that shows which stages and readings it took.
 */
export function AnswerProgress({ progress }: { readonly progress: ChatProgress }) {
  if (progress.mode === "live") return <Steps progress={progress} />;
  return (
    <Collapsible className="flex flex-col gap-1">
      <CollapsibleTrigger
        lang={progress.language}
        className="group/progress inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-medium text-muted-foreground underline-offset-4 hover:underline focus-visible:underline"
      >
        {progress.title}
        <ChevronDown
          aria-hidden="true"
          className="size-4 group-data-[panel-open]/progress:rotate-180"
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <Steps progress={progress} />
      </CollapsibleContent>
    </Collapsible>
  );
}
