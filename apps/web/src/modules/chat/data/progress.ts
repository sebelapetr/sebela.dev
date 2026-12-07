// What the chat says about an answer being prepared: the stages its attempt reported, labelled for
// the visitor in the language of the question, with how long each took.
import type { ChatTurn } from "./conversation";

/** The language the stages are labelled in, chosen from the question. */
export type ChatProgressLanguage = "en" | "cs";

/** One stage as shown: finished, the one in progress, or where an answer stopped. */
export interface ChatProgressStep {
  readonly key: string;
  readonly label: string;
  readonly state: "done" | "current" | "stopped";
  /** How long it took by the API's clock; null while in progress or when unknown. */
  readonly durationMs: number | null;
}

/** The progress of one answer: live while prepared, a summary once it arrived or ended. */
export interface ChatProgress {
  readonly mode: "live" | "summary";
  readonly language: ChatProgressLanguage;
  readonly title: string;
  readonly steps: readonly ChatProgressStep[];
  /** What a screen reader hears for the stage in progress; null once none is. */
  readonly announcement: string | null;
}

export function chatProgressLanguage(question: string): ChatProgressLanguage {
  throw new Error("not implemented", { cause: question });
}

export function chatToolLabel(tool: string, language: ChatProgressLanguage): string {
  throw new Error("not implemented", { cause: [tool, language] });
}

export function describeChatProgress(turn: ChatTurn): ChatProgress | null {
  throw new Error("not implemented", { cause: turn });
}

export function formatChatStepDuration(ms: number, language: ChatProgressLanguage): string {
  throw new Error("not implemented", { cause: [ms, language] });
}
