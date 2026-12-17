#!/usr/bin/env node
// The public-text rule (docs/permissions.md, Public text): what text sent to GitHub — issues, pull
// requests, reviews, comments, commit messages — never contains. It is for text sent to GitHub,
// not for tracked files: no tracked-file check applies it, and a tracked file may keep a Czech
// passage on purpose. `publicTextProblems` names the
// kinds of private detail a text holds, never the matched text; the guard hook applies it before
// a command publishes (harness/hooks/pre-tool-use.mjs), and this script's scan applies it to what
// is already public. Plain Node, no dependencies.
//
// The scan (`.github/workflows/public-text.yml`, weekly and on demand) reads the issues, pull
// requests, issue comments, review comments and reviews changed in the last SINCE_DAYS days (all
// of them when it is empty or 0) and fails when any holds a problem. A finding is reported by
// number and comment or review ID only, because the Actions log is public. It edits nothing.
//
//   GITHUB_TOKEN=<token> GITHUB_REPOSITORY=<owner/repo> GITHUB_API_URL=https://api.github.com \
//     [SINCE_DAYS=8] [PRIVATE_TERMS=…] node scripts/checks/public-text.mjs

import { parseTerms, termMatcher } from "./private-terms.mjs";

// A real session ID follows the prefix, in any case; a placeholder (`session_…`, `session_<id>`)
// does not.
export const SESSION_LINK = /claude\.ai\/code\/session_[a-z0-9]/i;
// The trailer form, also with a placeholder after it: at a line start, after a space or as an
// option's value (`--body "Claude-Session: …"`), so also in prose ("remove the Claude-Session:
// line"). Its name without a colon is not, nor the name and colon in backticks.
const SESSION_TRAILER = /(?:^|[\s"'=])Claude-Session[ \t]*:/im;
// Four dotted numbers, unless the text marks them as a version: right after `v` (part of the
// word) or after "version" or "versions". Nothing else does: an account before it (`deploy@…`)
// or "from … to …" is exactly how a server's address is written.
const IPV4 = /(?<![\w.])(?<!\bversions?:?\s+)(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?!\.?\w)/gi;
const LOCAL_SERVICE = /(?<![\w.-])(?:\blocalhost\b|\b127(?:\.\d{1,3}){3}|\[::1\]):\d{1,5}(?!\d)/;
// Production, prod or server. The development forms of "server" do not count: a dev,
// development, test or e2e server, `webServer` and a server component.
const PRODUCTION_WORD = /\b(?:production|prod|servers?)\b/i;
const DEVELOPMENT_SERVER =
  /\b(?:dev|development|test|e2e)\s+servers?\b|\bwebServer\b|\bserver\s+components?\b/gi;
// A user's home: /home/<name>, /Users/<name>, /root — with or without what follows, also in a
// file URL or after `//`. A placeholder (`/home/<user>`) and the hosted runner's home are public.
const HOME_PATH =
  /(?<![\w.~-])\/(?:(?:home|Users)\/(?!runner(?![\w.-]))[A-Za-z0-9._-]+|root(?![\w.-]))/;
const SCRATCH_PATH = /(?<![\w.~-])\/tmp\/claude-\d+(?!\d)/;

// A model provider's request or message ID: `req_` or `msg_` and a base62 tail. The provider's
// documented IDs carry 24 characters after the prefix, other providers' 24 to 48; 20 or more with
// at least one digit catches them, while identifiers (`req_body`, `msg_count`, a long camelCase
// name) and placeholders (`req_…`, `msg_<id>`) pass.
const PROVIDER_ID = /(?<![\w])(?:req|msg)_(?=[A-Za-z0-9]*\d)[A-Za-z0-9]{20,}(?!\w)/;

// Czech prose: a sentence or line of the NFC-normalised text with at least CZECH_PROSE_THRESHOLD
// Czech words, one of them a strong sign. A Czech word is a lowercase word of two or more letters
// with a Czech diacritic, an all-caps one with a diacritic, or a lowercase Czech function word that
// is not also English. A strong sign is a function word or a word with a Czech-only letter, so
// accented loanwords alone ("café", "résumé") pass. Capitalised words never count, so names and
// places (people, cities, the owner's name) and a sentence's first word pass, and so does a single
// quoted Czech term; nor does a word after an apostrophe between letters (English "we've"),
// while Czech in single quotes still counts. Czech inside a closed fenced code block (``` or ~~~)
// passes, so chatbot or eval output can be quoted there; inline backticks exempt nothing.
// scripts/checks/fixtures/public-text/czech-prose.json holds the cases on both sides.
export const CZECH_PROSE_THRESHOLD = 3;
const CZECH_LETTER = /[áčďéěíňóřšťúůýž]/;
const CZECH_ONLY_LETTER = /[čďěňřšťůž]/;
const CZECH_FUNCTION_WORDS = new Set(
  (
    "je jsou jsem jsme jste jsi není se si na ve ze že nebo aby když kde který která které " +
    "také taky jen už ještě bude byl byla bylo byly protože proto jako podle než ani jestli " +
    "tady tohle toto tento tato nic něco prosím díky ano mezi při před přes musí bych"
  ).split(" "),
);
const SENTENCE_BREAK = /[.!?;:\n]+/;
// An apostrophe between letters (we've, O'Brien, don’t); one used as a quote mark exempts nothing.
const APOSTROPHE = /^['\u2019]$/;
const LETTER = /^\p{L}$/u;

// An opening fence: up to three spaces, then three or more tildes, or three or more backticks with
// no backtick after them on the line (CommonMark). A closing fence: the same character, at least
// as long, with nothing after it. `(?!`)` keeps a long run of backticks from being tried again
// at every shorter length.
const OPENING_FENCE = /^ {0,3}(?:(`{3,})(?!`)(?!.*`)|(~{3,}))/;
const CLOSING_FENCE = /^ {0,3}(`{3,}|~{3,})\s*$/;

// `text` without its closed fenced code blocks, fences included. An opening fence without a
// closing one is kept as text and exempts nothing after it, unlike Markdown, which runs it to the
// end. Linear: the longest closing fence of each character after a line is known in advance, so
// an opening fence that cannot be closed is passed over without a search, and a search that
// succeeds consumes the lines it reads.
function withoutClosedFences(text) {
  const lines = text.split("\n");
  const closers = lines.map((line) => CLOSING_FENCE.exec(line)?.[1] ?? "");
  // longestAfter[i]: the longest closing fence of each character in lines i and later.
  const longestAfter = new Array(lines.length + 1);
  longestAfter[lines.length] = { "`": 0, "~": 0 };
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const next = { ...longestAfter[index + 1] };
    const fence = closers[index];
    if (fence) next[fence[0]] = Math.max(next[fence[0]], fence.length);
    longestAfter[index] = next;
  }
  const kept = [];
  for (let index = 0; index < lines.length; index += 1) {
    const match = OPENING_FENCE.exec(lines[index]);
    const opening = match ? (match[1] ?? match[2]) : "";
    if (opening && longestAfter[index + 1][opening[0]] >= opening.length) {
      let closing = index + 1;
      while (!(closers[closing][0] === opening[0] && closers[closing].length >= opening.length)) {
        closing += 1;
      }
      index = closing;
      continue;
    }
    kept.push(lines[index]);
  }
  return kept.join("\n");
}

function czechWord(word) {
  const lower = word.toLowerCase();
  if (word === lower) {
    return (lower.length >= 2 && CZECH_LETTER.test(lower)) || CZECH_FUNCTION_WORDS.has(lower);
  }
  // All caps: only a word with a diacritic, so acronyms ("API", "NA") never count.
  return word === word.toUpperCase() && lower.length >= 2 && CZECH_LETTER.test(lower);
}

function hasCzechProse(text) {
  const normalised = withoutClosedFences(text.normalize("NFC"));
  for (const sentence of normalised.split(SENTENCE_BREAK)) {
    let czech = 0;
    let strong = false;
    for (const match of sentence.matchAll(/\p{L}+/gu)) {
      const word = match[0];
      if (
        APOSTROPHE.test(sentence[match.index - 1] ?? "") &&
        LETTER.test(sentence[match.index - 2] ?? "")
      ) {
        continue;
      }
      if (!czechWord(word)) continue;
      const lower = word.toLowerCase();
      czech += 1;
      strong ||= CZECH_ONLY_LETTER.test(lower) || CZECH_FUNCTION_WORDS.has(lower);
      if (czech >= CZECH_PROSE_THRESHOLD && strong) return true;
    }
  }
  return false;
}

// Loopback, private, shared, link-local, documentation, benchmark and reserved ranges.
function isPublicAddress([a, b, c, d]) {
  if ([a, b, c, d].some((octet) => octet > 255)) return false;
  if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && b === 168) return false;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return false;
  if (a === 198 && (b === 18 || b === 19)) return false;
  if (a === 198 && b === 51 && c === 100) return false;
  if (a === 203 && b === 0 && c === 113) return false;
  return true;
}

function hasPublicAddress(text) {
  for (const match of text.matchAll(IPV4)) {
    if (isPublicAddress(match.slice(1, 5).map(Number))) return true;
  }
  return false;
}

const hasLocalServiceBesideProduction = (text) =>
  text
    .split("\n")
    .some(
      (line) =>
        LOCAL_SERVICE.test(line) && PRODUCTION_WORD.test(line.replace(DEVELOPMENT_SERVER, " ")),
    );

export const PROVIDER_ID_KIND = "a model provider request or message ID";
export const CZECH_PROSE = "Czech prose";
// In the order they are reported.
const RULES = [
  ["a Claude Code session link", (text) => SESSION_LINK.test(text)],
  ["a Claude-Session trailer", (text) => SESSION_TRAILER.test(text)],
  ["a public IPv4 address", hasPublicAddress],
  ["a local address with a port, next to production or server", hasLocalServiceBesideProduction],
  ["an absolute home path", (text) => HOME_PATH.test(text)],
  ["a path into a Claude Code scratch folder", (text) => SCRATCH_PATH.test(text)],
  [PROVIDER_ID_KIND, (text) => PROVIDER_ID.test(text)],
  [CZECH_PROSE, hasCzechProse],
];
export const PRIVATE_TERM = "a private infrastructure term";

/**
 * The kinds of private detail `text` holds, in a fixed order; empty when it is clean. The private
 * terms (a matcher from private-terms.mjs) are checked when given. The result never quotes the
 * text.
 */
export function publicTextProblems(text, { privateTerms = null } = {}) {
  const value = String(text ?? "");
  const problems = [];
  if (privateTerms?.test(value)) problems.push(PRIVATE_TERM);
  for (const [kind, holds] of RULES) if (holds(value)) problems.push(kind);
  return problems;
}

// --- the scan of what is already public --------------------------------------------------------

const PER_PAGE = 100;
const numberFrom = (url) => Number(/\/(\d+)$/.exec(url ?? "")?.[1]);

async function listAll(request, pathname, query) {
  const items = [];
  for (let page = 1; ; page += 1) {
    const params = new URLSearchParams({
      ...query,
      per_page: String(PER_PAGE),
      page: String(page),
    });
    const batch = await request(`${pathname}?${params}`);
    items.push(...batch);
    if (batch.length < PER_PAGE) return items;
  }
}

/**
 * The findings among the issues, pull requests, comments and reviews of `repository` changed since
 * `since` (an ISO time, or null for all): [{ number, where, problems }]. `request(pathAndQuery)`
 * returns the parsed JSON of a GET to the REST API.
 */
export async function scanPublicText({ request, repository, since, privateTerms = null }) {
  const base = `/repos/${repository}`;
  const query = since ? { since } : {};
  const findings = [];
  const check = (number, where, text) => {
    const problems = publicTextProblems(text, { privateTerms });
    if (problems.length > 0) findings.push({ number, where, problems });
  };

  const issues = await listAll(request, `${base}/issues`, {
    state: "all",
    sort: "updated",
    direction: "asc",
    ...query,
  });
  for (const issue of issues) {
    check(issue.number, "title", issue.title);
    check(issue.number, "body", issue.body);
  }
  const comments = await listAll(request, `${base}/issues/comments`, query);
  for (const comment of comments) {
    check(numberFrom(comment.issue_url), `issue comment ${comment.id}`, comment.body);
  }
  const reviewComments = await listAll(request, `${base}/pulls/comments`, query);
  for (const comment of reviewComments) {
    check(numberFrom(comment.pull_request_url), `review comment ${comment.id}`, comment.body);
  }
  // Reviews have no listing by time: those of the pull requests that changed.
  for (const issue of issues.filter((item) => item.pull_request)) {
    const reviews = await listAll(request, `${base}/pulls/${issue.number}/reviews`, {});
    for (const review of reviews) check(issue.number, `review ${review.id}`, review.body);
  }
  return findings.sort((a, b) => a.number - b.number);
}

/** One line per finding: the number, where, and the kinds — never the text. */
export function reportLines(findings) {
  return findings.map(
    ({ number, where, problems }) => `#${number} ${where}: ${problems.join(", ")}`,
  );
}

async function main() {
  const token = process.env["GITHUB_TOKEN"];
  const repository = process.env["GITHUB_REPOSITORY"];
  // GitHub Actions sets the last two; run by hand, set GITHUB_API_URL=https://api.github.com.
  const api = process.env["GITHUB_API_URL"];
  if (!token || !repository || !api) {
    console.error("public-text: set GITHUB_TOKEN, GITHUB_REPOSITORY and GITHUB_API_URL.");
    return 2;
  }
  const days = Number(process.env["SINCE_DAYS"] || "0");
  if (!Number.isFinite(days) || days < 0) {
    console.error("public-text: SINCE_DAYS is not a number of days.");
    return 2;
  }
  const since = days > 0 ? new Date(Date.now() - days * 86_400_000).toISOString() : null;
  const terms = parseTerms(process.env["PRIVATE_TERMS"]);
  const request = async (pathAndQuery) => {
    const response = await fetch(`${api}${pathAndQuery}`, {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
      },
    });
    if (!response.ok) throw new Error(`GitHub answered ${response.status} for a listing`);
    return response.json();
  };
  const findings = await scanPublicText({
    request,
    repository,
    since,
    privateTerms: termMatcher(terms),
  });
  const scope = since ? `changed since ${since}` : "all";
  const termsNote = terms.length > 0 ? `${terms.length} private terms` : "no private terms";
  if (findings.length === 0) {
    console.log(
      `public-text: no private details in issues and pull requests (${scope}, ${termsNote}).`,
    );
    return 0;
  }
  for (const entry of reportLines(findings)) console.error(entry);
  console.error(
    `public-text: ${findings.length} finding(s) (${scope}, ${termsNote}). Delete a leaking comment and post a clean one; edit a leaking body, then the owner deletes its earlier revisions, which GitHub keeps (or GitHub Support does) (docs/permissions.md, Public text).`,
  );
  return 1;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().then(
    (status) => process.exit(status),
    (error) => {
      console.error(`public-text: ${error.message}`);
      process.exit(2);
    },
  );
}
