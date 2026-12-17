#!/usr/bin/env node
// Checks the links inside the repository from the documentation: README.md, CONTRIBUTING.md,
// SECURITY.md, the Markdown of docs/ and every AGENTS.md. A link must lead to a file or folder
// Git tracks (an untracked file is missing on GitHub), and an anchor to a heading or an explicit
// HTML anchor of the Markdown file it names, using GitHub's heading slugs. Outside links
// (`https:`, `mailto:` and any other scheme) are left to the weekly external link check,
// .github/workflows/links.yml (docs/testing.md, CI). Plain Node, no dependencies.
//
//   node scripts/checks/doc-links.mjs          every documentation file Git tracks
//   node scripts/checks/doc-links.mjs --list   only print those files, one per line (the input
//                                              of the weekly external link check)

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT_DOCUMENTS = new Set(["README.md", "CONTRIBUTING.md", "SECURITY.md"]);

/**
 * The documentation files the check reads, in the order given.
 *
 * @param {string[]} tracked repository-relative paths Git tracks
 * @returns {string[]}
 */
export function documentationFiles(tracked) {
  return tracked.filter(
    (file) =>
      ROOT_DOCUMENTS.has(file) ||
      (file.startsWith("docs/") && file.endsWith(".md")) ||
      file === "AGENTS.md" ||
      file.endsWith("/AGENTS.md"),
  );
}

/**
 * GitHub's anchor for a heading's text (the github-slugger rule): lower case, every character
 * but letters, marks, digits, connector punctuation, spaces and hyphens removed, then each space
 * a hyphen.
 *
 * @param {string} text the heading as rendered, without Markdown formatting
 * @returns {string}
 */
export function githubSlug(text) {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, "")
    .replace(/ /g, "-");
}

/**
 * The lines of a Markdown text with fenced code blocks blanked out, so neither headings nor links
 * are read from code. A fence may be indented (inside a list item) or quoted.
 *
 * @param {string} markdown
 * @returns {string[]}
 */
function proseLines(markdown) {
  const lines = markdown.split(/\r?\n/);
  let fence = null;
  return lines.map((line) => {
    const opening = /^[ \t]*(?:>[ \t]*)*(`{3,}|~{3,})/.exec(line);
    if (fence) {
      if (opening && opening[1][0] === fence[0] && opening[1].length >= fence.length) fence = null;
      return "";
    }
    if (opening) {
      fence = opening[1];
      return "";
    }
    return line;
  });
}

/**
 * The inline code spans of a line, as `[start, end)` ranges including their backticks. A run of
 * backticks opens a span that the next run of the same length closes (CommonMark); one without a
 * closing run is literal text. Linear in the length of the line.
 *
 * @param {string} line
 * @returns {[number, number][]}
 */
function codeSpans(line) {
  const runs = [];
  for (let index = 0; index < line.length;) {
    if (line[index] !== "`") {
      index += 1;
      continue;
    }
    let end = index;
    while (line[end] === "`") end += 1;
    runs.push({ start: index, length: end - index });
    index = end;
  }
  const byLength = new Map();
  runs.forEach((run, position) => {
    if (!byLength.has(run.length)) byLength.set(run.length, { positions: [], cursor: 0 });
    byLength.get(run.length).positions.push(position);
  });
  const spans = [];
  let after = -1;
  runs.forEach((run, position) => {
    if (position <= after) return;
    const same = byLength.get(run.length);
    while (same.cursor < same.positions.length && same.positions[same.cursor] <= position)
      same.cursor += 1;
    if (same.cursor === same.positions.length) return;
    const closing = same.positions[same.cursor];
    spans.push([run.start, runs[closing].start + run.length]);
    after = closing;
  });
  return spans;
}

/** A line without its inline code spans. */
function withoutInlineCode(line) {
  let text = "";
  let from = 0;
  for (const [start, end] of codeSpans(line)) {
    text += `${line.slice(from, start)} `;
    from = end;
  }
  return text + line.slice(from);
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

/** Decodes the HTML entities GitHub renders as characters. */
function decodeEntities(text) {
  return text.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (entity, body) => {
    if (body[0] === "#") {
      const code =
        body[1] === "x" || body[1] === "X"
          ? Number.parseInt(body.slice(2), 16)
          : Number.parseInt(body.slice(1), 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : entity;
    }
    return ENTITIES[body.toLowerCase()] ?? entity;
  });
}

/**
 * A heading's text as GitHub renders it: code spans as their content, links (inline, reference,
 * collapsed and shortcut) as their text, no HTML tags, entities decoded, and no emphasis or
 * strike-through markers; an underscore inside a word stays.
 */
function headingText(raw) {
  // Code spans become private-use placeholders while the rest is reduced, then their text again.
  const code = [];
  let text = "";
  let from = 0;
  for (const [start, end] of codeSpans(raw)) {
    const content = raw.slice(start, end).replace(/^`+|`+$/g, "");
    text += `${raw.slice(from, start)}\uE000${code.length}\uE000`;
    code.push(content.length > 1 && /^ .* $/.test(content) ? content.slice(1, -1) : content);
    from = end;
  }
  text += raw.slice(from);
  text = text.replace(/!?\[([^[\]]*)\](?:\([^()]*\)|\[[^[\]]*\])?/g, "$1");
  // HTML tags, removed until none is left, so removing one cannot leave another behind.
  let previous;
  do {
    previous = text;
    text = text.replace(/<[^<>]*>/g, "");
  } while (text !== previous);
  text = decodeEntities(text)
    .replace(/[*~]+/g, "")
    .replace(/(?<![\p{L}\p{N}])_+|_+(?![\p{L}\p{N}])/gu, "");
  return text.replace(/\uE000(\d+)\uE000/g, (_, index) => code[Number(index)]).trim();
}

/**
 * The value of each named attribute in an HTML tag, double-quoted, single-quoted or unquoted.
 *
 * @param {string} tag the whole tag, `<a ...>`
 * @param {string[]} names lower-case attribute names
 * @returns {string[]}
 */
function attributes(tag, names) {
  const values = [];
  for (const match of tag.matchAll(/\s([a-z-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'<>`=]+))/gi))
    if (names.includes(match[1].toLowerCase())) values.push(match[2] ?? match[3] ?? match[4]);
  return values;
}

/** Every HTML start tag of a line, with its position. */
function tags(line) {
  return [...line.matchAll(/<[a-z][a-z0-9-]*(?:\s[^<>]*)?>/gi)].map((match) => ({
    at: match.index,
    tag: match[0],
    name: /^<([a-z0-9-]+)/i.exec(match[0])[1].toLowerCase(),
  }));
}

/**
 * The anchors a Markdown file offers: GitHub's slug of every heading, a repeated one numbered
 * `-1`, `-2` and so on, and the `id` or `name` of explicit HTML anchors.
 *
 * @param {string} markdown
 * @returns {Set<string>}
 */
export function markdownAnchors(markdown) {
  const anchors = new Set();
  const seen = new Map();
  const add = (text) => {
    const slug = githubSlug(headingText(text));
    const count = seen.get(slug) ?? 0;
    seen.set(slug, count + 1);
    anchors.add(count === 0 ? slug : `${slug}-${count}`);
  };
  const lines = proseLines(markdown);
  lines.forEach((line, index) => {
    const atx = /^ {0,3}#{1,6}(?:[ \t]+(.*?))?(?:[ \t]+#+)?[ \t]*$/.exec(line);
    if (atx) add(atx[1] ?? "");
    else if (
      /^ {0,3}(=+|-+)[ \t]*$/.test(line) &&
      index > 0 &&
      lines[index - 1].trim() !== "" &&
      !/^ {0,3}([-*+]\s|#|>|\|)/.test(lines[index - 1])
    )
      add(lines[index - 1]);
    for (const { tag, name } of tags(withoutInlineCode(line)))
      if (name === "a") for (const value of attributes(tag, ["id", "name"])) anchors.add(value);
  });
  return anchors;
}

/**
 * The targets of a line's inline links and images (`](target)`), each with its position. The
 * parentheses of the line are matched once, so the work is linear in the length of the line.
 *
 * @param {string} line
 * @returns {{ at: number, target: string }[]}
 */
function inlineTargets(line) {
  const closing = new Map();
  const open = [];
  for (let index = 0; index < line.length; index += 1) {
    if (line[index] === "(") open.push(index);
    else if (line[index] === ")" && open.length > 0) closing.set(open.pop(), index);
  }
  // For each position: the next whitespace, the next non-whitespace and the next `>`.
  const length = line.length;
  const nextSpace = new Array(length + 1).fill(length);
  const nextSolid = new Array(length + 1).fill(length);
  const nextGreater = new Array(length + 1).fill(-1);
  for (let index = length - 1; index >= 0; index -= 1) {
    const space = /\s/.test(line[index]);
    nextSpace[index] = space ? index : nextSpace[index + 1];
    nextSolid[index] = space ? nextSolid[index + 1] : index;
    nextGreater[index] = line[index] === ">" ? index : nextGreater[index + 1];
  }
  const found = [];
  for (let index = line.indexOf("]("); index !== -1; index = line.indexOf("](", index + 1)) {
    const parenthesis = index + 1;
    const start = nextSolid[parenthesis + 1];
    let target = null;
    if (line[start] === "<") {
      const end = nextGreater[start];
      if (end !== -1) target = line.slice(start + 1, end);
    } else if (closing.has(parenthesis)) {
      target = line.slice(start, Math.min(closing.get(parenthesis), nextSpace[start]));
    }
    if (target) found.push({ at: index, target });
  }
  return found;
}

/**
 * Every link target of a Markdown text with its line: inline links and images, reference
 * definitions and the `href` or `src` of HTML elements, outside code. Linear in the length of the
 * text.
 *
 * @param {string} markdown
 * @returns {{ target: string, line: number }[]}
 */
export function extractLinks(markdown) {
  const links = [];
  proseLines(markdown).forEach((raw, index) => {
    const line = withoutInlineCode(raw);
    const found = [];
    const definition = /^ {0,3}\[[^[\]]+\]:[ \t]*<?([^\s<>]+)>?/.exec(line);
    if (definition) found.push({ at: 0, target: definition[1] });
    found.push(...inlineTargets(line));
    for (const { at, tag } of tags(line))
      for (const target of attributes(tag, ["href", "src"])) if (target) found.push({ at, target });
    found.sort((a, b) => a.at - b.at);
    for (const { target } of found) links.push({ target, line: index + 1 });
  });
  return links;
}

/**
 * Checks every link inside the repository from the given documentation files.
 *
 * @param {object} options
 * @param {string[]} options.files the documentation files to read
 * @param {string[]} options.tracked every path Git tracks
 * @param {(file: string) => string} options.read a tracked file's text
 * @returns {{ file: string, line: number, target: string, reason: string }[]}
 */
export function checkLinks({ files, tracked, read }) {
  const trackedFiles = new Set(tracked);
  const folders = new Set();
  for (const file of tracked) {
    const parts = file.split("/");
    for (let end = 1; end < parts.length; end += 1) folders.add(parts.slice(0, end).join("/"));
  }
  const anchorCache = new Map();
  const anchorsOf = (file) => {
    if (!anchorCache.has(file)) anchorCache.set(file, markdownAnchors(read(file)));
    return anchorCache.get(file);
  };

  const problems = [];
  for (const file of files) {
    for (const { target, line } of extractLinks(read(file))) {
      if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith("//")) continue;
      const report = (reason) => problems.push({ file, line, target, reason });
      const hash = target.indexOf("#");
      const rawPath = (hash === -1 ? target : target.slice(0, hash)).replace(/\?.*$/, "");
      const anchor = hash === -1 ? null : target.slice(hash + 1);

      let destination = file;
      if (rawPath !== "") {
        let decoded;
        try {
          decoded = decodeURIComponent(rawPath);
        } catch {
          report("cannot decode the path");
          continue;
        }
        const joined = decoded.startsWith("/")
          ? path.posix.normalize(decoded.slice(1))
          : path.posix.join(path.posix.dirname(file), decoded);
        const normal = joined.replace(/\/+$/, "") || ".";
        if (normal === ".." || normal.startsWith("../")) {
          report("leads outside the repository");
          continue;
        }
        if (normal !== "." && !trackedFiles.has(normal) && !folders.has(normal)) {
          report(`no tracked file or folder ${normal}`);
          continue;
        }
        destination = normal;
      }

      // A line anchor (`#L5`, `#L5-L9`) or a link with a query (`?plain=1#L5`) points into the
      // source view, not to a heading.
      const lineAnchor = /^L\d+(C\d+)?(-L\d+(C\d+)?)?$/.test(anchor ?? "");
      const query = /\?/.test(hash === -1 ? target : target.slice(0, hash));
      if (
        anchor &&
        !lineAnchor &&
        !query &&
        trackedFiles.has(destination) &&
        destination.endsWith(".md")
      ) {
        let wanted;
        try {
          wanted = decodeURIComponent(anchor);
        } catch {
          wanted = anchor;
        }
        const anchors = anchorsOf(destination);
        if (!anchors.has(wanted) && !anchors.has(wanted.toLowerCase()))
          report(`${destination} has no anchor #${anchor}`);
      }
    }
  }
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
  const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8" })
    .split("\0")
    .filter(Boolean);
  const files = documentationFiles(tracked);
  if (process.argv.includes("--list")) {
    process.stdout.write(files.map((file) => `${file}\n`).join(""));
    process.exit(0);
  }
  const problems = checkLinks({
    files,
    tracked,
    read: (file) => fs.readFileSync(path.join(root, file), "utf8"),
  });
  for (const { file, line, target, reason } of problems)
    console.error(`${file}:${line}: ${target}: ${reason}`);
  if (problems.length === 0)
    console.log(`doc-links: ${files.length} files, no broken link inside the repository`);
  process.exit(problems.length === 0 ? 0 : 1);
}
