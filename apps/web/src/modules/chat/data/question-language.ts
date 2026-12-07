// The language the assistant answers a question in, chosen without a model exactly as the agent
// chooses it (`select_language` in packages/llm-agent, guardrails/input.py), so the stages of an
// answer are labelled in the language its text will be in. Keep the two in step: the word lists,
// the request shapes and the order of the checks below mirror the agent's.

/** The language the stages are labelled in. */
export type ChatProgressLanguage = "en" | "cs";

// --- The question's own language ----------------------------------------------------------------

/** Python's `\w`: a letter, a digit or the underscore. */
const W = String.raw`[\p{L}\p{N}_]`;
const czechLetters = /[áčďéěíňóřšťúůýž]/iu;
const czechWords = new Set([
  "aby",
  "ale",
  "byl",
  "byla",
  "co",
  "jak",
  "jaký",
  "jaké",
  "je",
  "jsi",
  "kde",
  "kdo",
  "kdy",
  "mi",
  "mě",
  "mít",
  "na",
  "nebo",
  "potom",
  "proč",
  "prosím",
  "se",
  "si",
  "ve",
  "za",
]);
/** A Czech past-tense form about a woman ("postavila"); only a lowercase one counts. */
const czechPastFeminine = new RegExp(String.raw`^${W}{3,}(?:ila|ala|ela|ěla|yla)$`, "u");
const wordPattern = new RegExp(`${W}+`, "gu");
/** Common English words that do not occur as Czech words. */
const englishWords = new Set([
  "about",
  "and",
  "are",
  "can",
  "could",
  "did",
  "does",
  "for",
  "has",
  "have",
  "her",
  "how",
  "is",
  "me",
  "of",
  "she",
  "tell",
  "the",
  "there",
  "was",
  "what",
  "when",
  "where",
  "which",
  "who",
  "why",
  "with",
  "you",
]);

function isLower(word: string): boolean {
  return word === word.toLowerCase() && word !== word.toUpperCase();
}

/** The question's own language, or null when it is too short or mixed to tell. */
function detected(question: string): ChatProgressLanguage | null {
  const raw = question.match(wordPattern) ?? [];
  const words = raw.map((word) => word.toLowerCase());
  let czech = raw.filter(
    (word, index) =>
      czechWords.has(words[index] ?? "") || (isLower(word) && czechPastFeminine.test(word)),
  ).length;
  if (words[0] === "a" && words[1] === "co") czech += 1;
  const english = words.filter((word) => englishWords.has(word)).length;
  if (czech >= 2 && czech > english) return "cs";
  if (english >= 2) return "en";
  if (czechLetters.test(question) || czech >= 2) return "cs";
  return null;
}

// --- Explicit requests for a language ------------------------------------------------------------
//
// Matched on lower-case words without diacritics. The question is split into clauses at sentence
// punctuation, commas, "and", "but" and "ale"; a clause of polite words only joins the clause it
// is comma-separated from. A clause is a request only when it matches one of the shapes as a whole.

type Phrase = readonly string[];
/** Phrases by their first word; `any` is one word that is no negation. */
type Phrases = ReadonlyMap<string, readonly Phrase[]> | "any";
type Repeat = "one" | "optional" | "many";
type Shape = readonly (readonly [Phrases, Repeat])[];
/** Which language word of a matched clause is the requested one. */
type Pick = "first" | "last";

function phrases(...groups: string[]): Phrases {
  const index = new Map<string, Phrase[]>();
  for (const group of groups) {
    for (const phrase of group.split("|")) {
      const words = phrase.split(" ");
      const first = words[0] ?? "";
      index.set(first, [...(index.get(first) ?? []), words]);
    }
  }
  return index;
}

const negations = new Set([
  "not",
  "no",
  "never",
  "don't",
  "dont",
  "without",
  "nor",
  "ne",
  "nikdy",
  "bez",
]);

const enRequesting =
  "please|pls|kindly|now|from now on|from here on|going forward|instead|only|just|if possible" +
  "|if you can|for me|i'd like you to|i would like you to|i want you to|i'd prefer" +
  "|i would prefer|let's|lets|let us";
const enQuestionForm = "can you|could you|would you|will you|would you mind|you can";
const enFiller = "so|ok|okay|also|then|no wait|wait|actually|sorry|hey|thanks|thank you|again|too";
const enImperative =
  "answer|reply|respond|write|continue|speak|talk|switch|explain|describe|say|translate|repeat" +
  "|tell me|tell us|give me|go on|keep going";
const enTelling = "tell me|tell us|explain|describe|say";
const enGerund = "answering|replying|responding|writing|continuing|speaking|talking|explaining";
const enObject =
  "me|to me|us|it|that|this|everything|more|a bit|a little|a bit more|some more|the rest" +
  "|the answer|your answer|answers|back|again|please|only|just|from now on|about it|about that" +
  "|about her|about him";
const enLang = "english|czech";
const enPrep = "in|to|into";
const enTarget = "in english|in czech|into english|into czech|to english|to czech";

const csRequesting =
  "prosim|prosimte|prosim vas|ted|uz|od ted|odted|nadale|dal|jen|jenom|pouze|radsi|radeji" +
  "|hned|zkus|zkuste|chci|chtel bych|chtela bych|potreboval bych|potrebovala bych|at";
const csQuestionForm =
  "muzes|muzete|mohl bys|mohla bys|mohl byste|mohla byste|mohli byste|budes|budete" +
  "|jestli muzes|jestli muzete|slo by";
const csFiller =
  "diky|dik|dekuji|dekuju|tak|no|ok|dobre|vlastne|zase|znovu|i|taky|take|klidne|pak|a|mi|nam" +
  "|to|ji|vic|vice|vse|vsechno|zbytek|odpoved|odpovedi";
const csImperative =
  "odpovidej|odpovidejte|odpovez|odpovezte|pis|piste|napis|napiste|mluv|mluvte|pokracuj" +
  "|pokracujte|prepni|prepnete|rekni|reknete|povez|povezte|vysvetli|vysvetlete|popis|popiste" +
  "|povidej|povidejte|preloz|prelozte|komunikuj|komunikujte|zopakuj|zopakujte";
const csTelling = "rekni|reknete|povez|povezte|vysvetli|vysvetlete|popis|popiste|napis|napiste";
const csInfinitive =
  "odpovidat|odpovedet|psat|napsat|mluvit|pokracovat|prepnout|rict|rikat|vysvetlit|popsat" +
  "|prelozit|komunikovat|zopakovat";
const csLang = [
  ...["anglick", "cesk"].flatMap((stem) => ["y", "u"].map((ending) => stem + ending)),
  ...["anglictin", "cestin"].flatMap((stem) =>
    ["e", "o", "u", "y", "a", "ou"].map((ending) => stem + ending),
  ),
].join("|");
const csPrep = "v|po|na|do";
const csTarget =
  "anglicky|cesky|anglictinou|cestinou|v anglictine|v cestine|po anglicku|po cesku" +
  "|do anglictiny|do cestiny|na anglictinu|na cestinu";

interface Vocabulary {
  readonly requesting: string;
  readonly questionForm: string;
  readonly filler: string;
  readonly imperative: string;
  readonly telling: string;
  readonly verb: string;
  readonly objects: string;
  readonly lang: string;
  readonly prep: string;
  readonly target: string;
  readonly languageWord: string;
}

function shapes(v: Vocabulary): (readonly [Shape, Pick])[] {
  const polite = phrases(v.requesting, v.questionForm, v.filler);
  const plainPolite = phrases(v.requesting, v.filler);
  const langSet = phrases(v.lang);
  const suffix = [
    [phrases(v.languageWord), "optional"],
    [polite, "many"],
  ] as const;
  const ending: Shape[] = [
    // "Please tell me about her projects in Czech"
    [
      [plainPolite, "many"],
      [phrases(v.imperative), "one"],
      ["any", "many"],
      [phrases(v.target), "one"],
      ...suffix,
    ],
    // "Could you answer in Czech from now on"
    [
      [polite, "many"],
      [phrases(v.imperative, v.verb), "one"],
      [phrases(v.objects), "many"],
      [phrases(v.prep), "optional"],
      [langSet, "one"],
      ...suffix,
    ],
    // "Ok, now in Czech"
    [[polite, "many"], [phrases(v.prep), "one"], [langSet, "one"], ...suffix],
    // "Please, Czech"
    [
      [polite, "many"],
      [phrases(v.requesting), "one"],
      [polite, "many"],
      [langSet, "one"],
      ...suffix,
    ],
    // "Czech only, please"
    [
      [polite, "many"],
      [langSet, "one"],
      [phrases(v.languageWord), "optional"],
      [polite, "many"],
      [phrases(v.requesting), "one"],
      [polite, "many"],
    ],
  ];
  // "Tell me in Czech what she built": the requested language is the first language word.
  const leading: Shape = [
    [plainPolite, "many"],
    [phrases(v.telling), "one"],
    [phrases(v.objects), "many"],
    [phrases(v.target), "one"],
    [phrases(v.languageWord), "optional"],
    ["any", "many"],
  ];
  return [...ending.map((shape) => [shape, "last"] as const), [leading, "first"]];
}

/** A bare language word that is exclaimed or introduces the rest ("English!", "Anglicky: …"). */
function exclaimed(lang: string, languageWord: string, ...polite: string[]): Shape {
  const words = phrases(...polite);
  return [
    [words, "many"],
    [phrases(lang), "one"],
    [phrases(languageWord), "optional"],
    [words, "many"],
  ];
}

const enShapes = shapes({
  requesting: enRequesting,
  questionForm: enQuestionForm,
  filler: enFiller,
  imperative: enImperative,
  telling: enTelling,
  verb: enGerund,
  objects: enObject,
  lang: enLang,
  prep: enPrep,
  target: enTarget,
  languageWord: "language",
});
const csShapes = shapes({
  requesting: csRequesting,
  questionForm: csQuestionForm,
  filler: csFiller,
  imperative: csImperative,
  telling: csTelling,
  verb: csInfinitive,
  objects: `${csRequesting}|${csQuestionForm}|${csFiller}`,
  lang: csLang,
  prep: csPrep,
  target: csTarget,
  languageWord: "jazyk|jazyce",
});
/** Shapes that end in the language come first. */
const allShapes = [...enShapes, ...csShapes].sort(
  (a, b) => Number(a[1] === "first") - Number(b[1] === "first"),
);
const exclaimedShapes: (readonly [Shape, Pick])[] = [
  [exclaimed(enLang, "language", enRequesting, enFiller), "last"],
  [exclaimed(csLang, "jazyk|jazyce", csRequesting, csFiller), "last"],
  ...allShapes,
];
const politeOnly: Shape = [
  [phrases(enRequesting, enQuestionForm, enFiller, csRequesting, csQuestionForm, csFiller), "many"],
];
const englishTargets = new Set(
  ["english", ...csLang.split("|")].filter(
    (word) => word.startsWith("english") || word.startsWith("anglic"),
  ),
);
const languageWords = new Set([...enLang.split("|"), ...csLang.split("|")]);
const tokenPattern = new RegExp(String.raw`${W}+(?:'${W}+)*|[.!?;:,\n]`, "gu");
const punctuation = new Set([".", "!", "?", ";", ":", ",", "\n"]);
const conjunctions = new Set(["and", "but", "ale"]);

/** The positions one phrase can end at when it starts at `start`. */
function ends(words: Phrase, start: number, options: Phrases): number[] {
  const word = words[start];
  if (word === undefined) return [];
  if (options === "any") return negations.has(word) ? [] : [start + 1];
  return (options.get(word) ?? [])
    .filter((phrase) => phrase.every((part, offset) => words[start + offset] === part))
    .map((phrase) => start + phrase.length);
}

/** Whether the whole clause has this shape; each position is visited once per element. */
function matches(words: Phrase, shape: Shape): boolean {
  let reachable = new Set([0]);
  for (const [options, repeat] of shape) {
    const after = new Set(repeat === "one" ? [] : reachable);
    const frontier = [...reachable];
    for (let start = frontier.pop(); start !== undefined; start = frontier.pop()) {
      for (const end of ends(words, start, options)) {
        if (after.has(end)) continue;
        after.add(end);
        if (repeat === "many") frontier.push(end);
      }
    }
    if (after.size === 0) return false;
    reachable = after;
  }
  return reachable.has(words.length);
}

/** The clauses of the question with the punctuation that ends each ("" when none does). */
function clauses(plain: string): [Phrase, string][] {
  const split: [Phrase, string][] = [];
  let words: string[] = [];
  for (const token of plain.match(tokenPattern) ?? []) {
    if (conjunctions.has(token) || punctuation.has(token)) {
      if (words.length > 0) split.push([words, conjunctions.has(token) ? "" : token]);
      words = [];
    } else {
      words.push(token);
    }
  }
  if (words.length > 0) split.push([words, ""]);
  const joined: [Phrase, string][] = [];
  let pending: Phrase = [];
  for (const [clause, end] of split) {
    const polite = matches(clause, politeOnly);
    const last = joined.at(-1);
    if (polite && last?.[1] === ",") {
      joined[joined.length - 1] = [[...last[0], ...clause], end];
    } else if (polite && end === ",") {
      pending = [...pending, ...clause];
    } else {
      joined.push([[...pending, ...clause], end]);
      pending = [];
    }
  }
  if (pending.length > 0) joined.push([pending, ""]);
  return joined;
}

/** The language the question explicitly asks for (the last request), or null. */
function requested(question: string): ChatProgressLanguage | null {
  const plain = question
    .toLowerCase()
    .replaceAll("’", "'")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "");
  let found: ChatProgressLanguage | null = null;
  for (const [words, end] of clauses(plain)) {
    const candidates = end === "!" || end === ":" ? exclaimedShapes : allShapes;
    const pick = candidates.find(([shape]) => matches(words, shape))?.[1];
    if (pick === undefined) continue;
    const ordered = pick === "last" ? [...words].reverse() : words;
    const lang = ordered.find((word) => languageWords.has(word));
    if (lang !== undefined) found = englishTargets.has(lang) ? "en" : "cs";
  }
  return found;
}

/**
 * The language the assistant answers this question in: an explicit request for English or Czech
 * wins (the last one), else the question's own language (common words decide before letters),
 * else `earlier`, the language of the conversation so far (English to begin with).
 */
export function chatProgressLanguage(
  question: string,
  earlier: ChatProgressLanguage = "en",
): ChatProgressLanguage {
  return requested(question) ?? detected(question) ?? earlier;
}
