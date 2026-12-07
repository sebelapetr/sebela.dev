// The gradual reveal of an approved answer: a purely visual effect over text that is already whole
// in the page and the accessibility tree. It starts only once the Output Guard approved the answer
// and the API sent it, so no unapproved word is ever shown.

/** The part of the text shown so far and the part still to come; together always the text. */
export interface ChatReveal {
  readonly shown: string;
  readonly rest: string;
  readonly done: boolean;
}

/** How long one word takes to appear. */
const msPerWord = 30;

/** The longest a reveal takes, however long the answer. */
const maxRevealMs = 1500;

/** The words of a text, each with the space after it (the first also with the space before it). */
function wordsOf(text: string): string[] {
  return text.match(/\s*\S+\s*/gu) ?? [];
}

function msPerWordOf(count: number): number {
  return count === 0 ? 0 : Math.min(msPerWord, maxRevealMs / count);
}

/** How long the whole text takes to appear: 30 ms a word, never more than 1.5 s. */
export function chatRevealDurationMs(text: string): number {
  const count = wordsOf(text).length;
  return count * msPerWordOf(count);
}

/**
 * The text as shown `elapsedMs` after its reveal began: whole words only, more (never fewer) as
 * time passes, all of it once `chatRevealDurationMs` passed. Pure.
 */
export function revealChatText(text: string, elapsedMs: number): ChatReveal {
  const words = wordsOf(text);
  const perWord = msPerWordOf(words.length);
  const count =
    perWord === 0 ? words.length : Math.min(words.length, Math.floor(elapsedMs / perWord + 1e-9));
  if (count >= words.length) return { shown: text, rest: "", done: true };
  const shown = words.slice(0, count).join("");
  return { shown, rest: text.slice(shown.length), done: false };
}
