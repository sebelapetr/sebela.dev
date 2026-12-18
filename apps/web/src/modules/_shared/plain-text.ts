// Markdown reduced to plain words, for text that is not rendered as Markdown: the Ask page's
// answers, page descriptions, structured data and llms.txt. Links, images and tags are found by
// one forward scan, never by a backtracking pattern, so any text takes time linear in its length.

/**
 * The first paragraph of a Markdown text as plain words on one line, without marks or link
 * targets, cut at a word with an ellipsis to at most `max` characters (with any separator left at
 * the cut dropped); empty without words.
 */
export function plainText(markdown: string, max = 280): string {
  const paragraph = markdown.trim().split(/\n\s*\n/, 1)[0] ?? "";
  const lines = paragraph
    .split("\n")
    .map((line) => line.replace(/^\s*(?:#{1,6}\s+|[-*+]\s+|\d+[.)]\s+|>\s?)/, ""))
    .join(" ");
  const words = withoutLinkTargets(lines)
    .replace(/[*_~`]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (words.length <= max) return words;
  const cut = words.slice(0, max - 1);
  const space = words[max - 1] === " " ? cut.length : cut.lastIndexOf(" ");
  const kept = (space > 0 ? cut.slice(0, space) : cut).trimEnd();
  const trimmed = kept.replace(DANGLING_END, "");
  return `${trimmed === "" ? kept : trimmed}…`;
}

/**
 * Separators that would dangle before the "…": whitespace, dashes, ",", ";", ":", "|" and "·".
 * Other punctuation, such as "%", "#", a closing quote or a period, belongs to the word and stays.
 */
const DANGLING_END = /[\s\p{Pd},;:|·]+$/u;

/**
 * The text with images and inline HTML tags taken out whole: an image (`![alt](target)`,
 * `![alt][ref]` or `![alt]`) with its alt text, and a tag (`<` followed by a letter, `/`, `!` or
 * `?`, up to the next `>`) leaving the text around it. Anything else stays as it is.
 */
export function withoutImagesAndTags(text: string): string {
  const next = nextIndex(text);
  let kept = "";
  let at = 0;
  while (at < text.length) {
    const end = text.startsWith("![", at) ? imageEnd(text, at, next) : tagEnd(text, at, next);
    if (end === -1) {
      kept += text.charAt(at);
      at += 1;
    } else {
      at = end;
    }
  }
  return kept;
}

/** Every link and image (`[label](target)`, `![label](target)`) as its label alone. */
function withoutLinkTargets(text: string): string {
  const next = nextIndex(text);
  let kept = "";
  let at = 0;
  while (at < text.length) {
    const open = text.startsWith("![", at) ? at + 1 : text[at] === "[" ? at : -1;
    const close = open === -1 ? -1 : next("]", open + 1);
    const end = close !== -1 && text[close + 1] === "(" ? next(")", close + 2) : -1;
    if (end === -1) {
      kept += text.charAt(at);
      at += 1;
    } else {
      kept += text.slice(open + 1, close);
      at = end + 1;
    }
  }
  return kept;
}

/** Where the image starting at `at` ends (just past it), or -1 when none starts there. */
function imageEnd(text: string, at: number, next: NextIndex): number {
  const close = next("]", at + 2);
  if (close === -1) return -1;
  const after = text[close + 1];
  const end = after === "(" ? next(")", close + 2) : after === "[" ? next("]", close + 2) : -1;
  return (end === -1 ? close : end) + 1;
}

/** Where the tag starting at `at` ends (just past it), or -1 when none starts there. */
function tagEnd(text: string, at: number, next: NextIndex): number {
  if (text[at] !== "<" || !/^[A-Za-z/!?]/.test(text.slice(at + 1, at + 2))) return -1;
  const close = next(">", at + 2);
  return close === -1 ? -1 : close + 1;
}

/** The index of a character's next occurrence at or after `from` (-1 for none). */
type NextIndex = (char: string, from: number) => number;

/**
 * A `NextIndex` over `text` that remembers each character's last answer, so a scan that asks with
 * a `from` that never decreases reads every character at most once per character asked for.
 */
function nextIndex(text: string): NextIndex {
  const last = new Map<string, { from: number; index: number }>();
  return (char, from) => {
    const known = last.get(char);
    if (known !== undefined && from >= known.from && (known.index === -1 || known.index >= from)) {
      return known.index;
    }
    const index = text.indexOf(char, from);
    last.set(char, { from, index });
    return index;
  };
}
