// What the chat says about an answer being prepared: the stages its attempt reported, labelled for
// the visitor in the language the assistant answers in, with how long each took by the API's
// clock. The stream carries only codes and read tool names; every word the visitor sees is chosen
// here.
import type { ChatReadToolName, ChatStatus, ChatStatusCode } from "@sebela/contracts";

import { isChatTurnOpen, type ChatTurn } from "./conversation";
import { chatProgressLanguage, type ChatProgressLanguage } from "./question-language";

/** One stage as shown: finished, the one in progress, or where an answer stopped. */
export interface ChatProgressStep {
  /** Stable for the stage while more stages come. */
  readonly key: string;
  readonly label: string;
  readonly state: "done" | "current" | "stopped";
  /** How long it took by the API's clock; null while in progress, where it stopped or unknown. */
  readonly durationMs: number | null;
}

/** The progress of one answer: live while prepared, a summary once it arrived or ended. */
export interface ChatProgress {
  readonly mode: "live" | "summary";
  readonly language: ChatProgressLanguage;
  /** The name of the summary that lists the stages once the answer arrived or ended. */
  readonly title: string;
  readonly steps: readonly ChatProgressStep[];
  /** What a stopped stage says in place of its duration. */
  readonly stoppedLabel: string;
  /**
   * What a screen reader hears while the answer is open: the latest stage, kept once the answer
   * begins to arrive so nothing new is said; null once the answer ended.
   */
  readonly announcement: string | null;
}

type Labels = Record<ChatProgressLanguage, string>;

type StageLabel = Exclude<ChatStatusCode, "reading"> | "drafting";

const stageLabels: Record<StageLabel, Labels> = {
  received: { en: "Question received", cs: "Otázka přijata" },
  checking: { en: "Checking the question", cs: "Kontroluji otázku" },
  thinking: { en: "Planning the answer", cs: "Plánuji odpověď" },
  drafting: { en: "Drafting the answer", cs: "Píšu odpověď" },
  verifying: { en: "Checking the answer", cs: "Ověřuji odpověď" },
  compacting: { en: "Compacting the working context", cs: "Zhušťuji pracovní kontext" },
  retrying: { en: "Trying again", cs: "Zkouším to znovu" },
  done: { en: "Answer ready", cs: "Odpověď hotová" },
};

/** The fixed table of what each read tool reads, in words a visitor knows. */
const toolLabels: Record<ChatReadToolName, Labels> = {
  get_profile: { en: "Reading the profile", cs: "Čtu profil" },
  get_contact: { en: "Reading the contact details", cs: "Čtu kontaktní údaje" },
  list_experiences: { en: "Reading the experience", cs: "Čtu pracovní zkušenosti" },
  list_projects: { en: "Reading the projects", cs: "Čtu projekty" },
  get_project: { en: "Reading a project", cs: "Čtu projekt" },
  list_services: { en: "Reading the services", cs: "Čtu nabízené služby" },
  list_explorations: { en: "Reading the independent R&D", cs: "Čtu nezávislý výzkum a vývoj" },
  get_exploration: { en: "Reading an R&D exploration", cs: "Čtu výzkumný projekt" },
  list_education: { en: "Reading the education", cs: "Čtu vzdělání" },
  list_current_focus: { en: "Reading the current focus", cs: "Čtu aktuální zaměření" },
  get_roadmap: { en: "Reading the AI Roadmap", cs: "Čtu AI Roadmap" },
  get_roadmap_area: { en: "Reading a roadmap area", cs: "Čtu oblast roadmapy" },
  get_learning_diary: { en: "Reading the learning diary", cs: "Čtu studijní deník" },
  get_learning_statistics: { en: "Reading the learning statistics", cs: "Čtu statistiky studia" },
  list_books: { en: "Reading the bookshelf", cs: "Čtu seznam knih" },
  list_events: { en: "Reading the events", cs: "Čtu konference a akce" },
};

const unknownToolLabel: Labels = { en: "Reading the profile records", cs: "Čtu záznamy profilu" };

const titles: Labels = { en: "How this answer was prepared", cs: "Jak odpověď vznikla" };

const stoppedLabels: Labels = { en: "Stopped", cs: "Zastaveno" };

/**
 * The language each turn's stages are labelled in, in order: the language the assistant answers it
 * in, where a question that says none keeps the language of the turn before it.
 */
export function chatTurnLanguages(turns: readonly ChatTurn[]): ChatProgressLanguage[] {
  const languages: ChatProgressLanguage[] = [];
  for (const turn of turns) {
    languages.push(chatProgressLanguage(turn.question, languages.at(-1)));
  }
  return languages;
}

/** What a read tool reads, in the visitor's language; an unknown tool gets a generic label. */
export function chatToolLabel(tool: string, language: ChatProgressLanguage): string {
  const labels = Object.hasOwn(toolLabels, tool)
    ? toolLabels[tool as ChatReadToolName]
    : unknownToolLabel;
  return labels[language];
}

interface Stage {
  readonly status: ChatStatus;
  /** When the next stage (or `done`) began; undefined while none has. */
  readonly endsAt: string | undefined;
}

/** The reported stages without `done`, a stage repeated at once merged into its first report. */
function stagesOf(statuses: readonly ChatStatus[]): { stages: Stage[]; finished: boolean } {
  const starts: ChatStatus[] = [];
  let doneAt: string | undefined;
  for (const status of statuses) {
    if (doneAt !== undefined) break;
    if (status.code === "done") {
      doneAt = status.at;
      continue;
    }
    const last = starts.at(-1);
    if (last?.code === status.code && last.tool === status.tool) continue;
    starts.push(status);
  }
  const stages = starts.map((status, index) => ({
    status,
    endsAt: starts[index + 1]?.at ?? doneAt,
  }));
  return { stages, finished: doneAt !== undefined };
}

function labelOf(stage: ChatStatus, drafting: boolean, language: ChatProgressLanguage): string {
  if (stage.code === "reading") return chatToolLabel(stage.tool ?? "", language);
  if (stage.code === "thinking" && drafting) return stageLabels.drafting[language];
  return stageLabels[stage.code][language];
}

/** A stage quicker than this shows no time: "0.0 s" would say nothing. */
const minimumShownMs = 100;

function durationOf(stage: Stage): number | null {
  if (stage.endsAt === undefined) return null;
  const ms = Date.parse(stage.endsAt) - Date.parse(stage.status.at);
  return Number.isFinite(ms) && ms >= minimumShownMs ? ms : null;
}

/**
 * The progress of a turn, or null before its attempt reported a stage. While the answer is open
 * and nothing of it arrived the stages are live, the last one in progress. Once the approved
 * answer arrives or the turn ends they fold into a summary: every stage finished when the answer
 * arrived, completed or reported `done`; the last one is where it stopped when the turn failed or
 * was stopped, even after `done`. Labels are in `language` (`chatTurnLanguages` gives a turn's in
 * its conversation). Durations come only from the API's timestamps, none under 0.1 s. Pure.
 */
export function describeChatProgress(
  turn: ChatTurn,
  language: ChatProgressLanguage = chatProgressLanguage(turn.question),
): ChatProgress | null {
  const { stages, finished } = stagesOf(turn.statuses);
  if (stages.length === 0) return null;

  const live = isChatTurnOpen(turn) && turn.text === "";
  // An attempt reports `done` for a timed-out or unavailable result too: a failed or stopped turn
  // ends where it stopped whatever its attempt reported.
  const ended = turn.status === "failed" || turn.status === "interrupted" || turn.error !== null;
  const complete = !ended && (finished || turn.text !== "" || turn.status === "complete");
  const lastState: ChatProgressStep["state"] = complete ? "done" : live ? "current" : "stopped";

  let thoughtBefore = false;
  const steps = stages.map((stage, index): ChatProgressStep => {
    const { code, tool } = stage.status;
    const label = labelOf(stage.status, thoughtBefore, language);
    if (code === "thinking") thoughtBefore = true;
    const isLast = index === stages.length - 1;
    const state = isLast ? lastState : "done";
    return {
      key: `${String(index)}-${code}-${tool ?? ""}`,
      label,
      state,
      durationMs: state === "done" ? durationOf(stage) : null,
    };
  });

  const latest = isChatTurnOpen(turn) ? steps.at(-1) : undefined;
  return {
    mode: live ? "live" : "summary",
    language,
    title: titles[language],
    steps,
    stoppedLabel: stoppedLabels[language],
    announcement: latest === undefined ? null : `${latest.label}…`,
  };
}

/**
 * How long a stage took, said briefly: tenths of a second under ten seconds ("0.4 s", "0,4 s" in
 * Czech), whole seconds under a minute ("12 s"), then minutes and seconds ("1 min 5 s").
 */
export function formatChatStepDuration(ms: number, language: ChatProgressLanguage): string {
  const tenths = Math.floor(Math.max(0, ms) / 100);
  if (tenths < 100) {
    const text = (tenths / 10).toFixed(1);
    return `${language === "cs" ? text.replace(".", ",") : text} s`;
  }
  const seconds = Math.floor(tenths / 10);
  if (seconds < 60) return `${String(seconds)} s`;
  return `${String(Math.floor(seconds / 60))} min ${String(seconds % 60)} s`;
}
