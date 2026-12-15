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
 * are read from code.
 *
 * @param {string} markdown
 * @returns {string[]}
 */
function proseLines(markdown) {
  const lines = markdown.split(/\r?\n/);
  let fence = null;
  return lines.map((line) => {
    const opening = /^ {0,3}(`{3,}|~{3,})/.exec(line);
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

/** A line without its inline code spans. */
function withoutInlineCode(line) {
  return line.replace(/(`+)(?:(?!\1).)+?\1/g, "");
}

/** A heading's rendered text: inline code kept as text, links as their text, no emphasis or tags. */
function headingText(raw) {
  let text = raw.replace(/(`+)((?:(?!\1).)+?)\1/g, "$2").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1");
  // HTML tags, removed until none is left, so removing one cannot leave another behind.
  let previous;
  do {
    previous = text;
    text = text.replace(/<[^<>]*>/g, "");
  } while (text !== previous);
  return text.replace(/\*+/g, "").trim();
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
    const atx = /^ {0,3}#{1,6}(?:\s+(.*?))?(?:\s+#+)?\s*$/.exec(line);
    if (atx) add(atx[1] ?? "");
    else if (
      /^ {0,3}(=+|-+)\s*$/.test(line) &&
      index > 0 &&
      lines[index - 1].trim() !== "" &&
      !/^ {0,3}([-*+]\s|#|>|\|)/.test(lines[index - 1])
    )
      add(lines[index - 1]);
    for (const match of withoutInlineCode(line).matchAll(/<a\s[^>]*\b(?:id|name)="([^"]+)"/gi))
      anchors.add(match[1]);
  });
  return anchors;
}

/** The target of an inline link starting at `start` (just after its opening parenthesis). */
function inlineTarget(line, start) {
  const rest = line.slice(start).replace(/^\s+/, "");
  if (rest.startsWith("<")) {
    const end = rest.indexOf(">");
    return end === -1 ? null : rest.slice(1, end);
  }
  let depth = 0;
  let target = "";
  for (const char of rest) {
    if (char === "(") depth += 1;
    else if (char === ")") {
      if (depth === 0) return target;
      depth -= 1;
    } else if (/\s/.test(char) && depth === 0) return target;
    target += char;
  }
  return null;
}

/**
 * Every link target of a Markdown text with its line: inline links and images, reference
 * definitions and the `href` or `src` of HTML elements, outside code.
 *
 * @param {string} markdown
 * @returns {{ target: string, line: number }[]}
 */
export function extractLinks(markdown) {
  const links = [];
  proseLines(markdown).forEach((raw, index) => {
    const line = withoutInlineCode(raw);
    const found = [];
    const definition = /^ {0,3}\[[^\]]+\]:\s*<?([^\s>]+)>?/.exec(line);
    if (definition) found.push({ at: 0, target: definition[1] });
    for (const match of line.matchAll(/\]\(/g)) {
      const target = inlineTarget(line, match.index + 2);
      if (target) found.push({ at: match.index, target });
    }
    for (const match of line.matchAll(/<[a-z]+\s[^>]*\b(?:href|src)="([^"]+)"/gi))
      found.push({ at: match.index, target: match[1] });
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

      if (anchor && trackedFiles.has(destination) && destination.endsWith(".md")) {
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
