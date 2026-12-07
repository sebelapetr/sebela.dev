// The gradual reveal of an approved answer: a purely visual effect over text already shown whole
// to assistive technology.

/** The part of the text shown so far and the part still to come; together always the text. */
export interface ChatReveal {
  readonly shown: string;
  readonly rest: string;
  readonly done: boolean;
}

export function chatRevealDurationMs(text: string): number {
  throw new Error("not implemented", { cause: text });
}

export function revealChatText(text: string, elapsedMs: number): ChatReveal {
  throw new Error("not implemented", { cause: [text, elapsedMs] });
}
