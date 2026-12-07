// The language the agent answers a question in, chosen the way it chooses it.
import type { ChatProgressLanguage } from "./progress";

const czechLetters = /[čďěňřšťůž]/iu;

const czechWords = new Set(["co", "jak", "kde", "kdy", "kdo", "proč", "je", "se", "na"]);

/** The language to label a question's stages in; `earlier` when the question says none. */
export function chatProgressLanguage(
  question: string,
  earlier: ChatProgressLanguage = "en",
): ChatProgressLanguage {
  if (czechLetters.test(question)) return "cs";
  const words = question.toLowerCase().match(/\p{L}+/gu) ?? [];
  return words.some((word) => czechWords.has(word)) ? "cs" : earlier;
}
