#!/usr/bin/env node
// Checks the licences of every installed dependency against scripts/checks/licences-policy.json
// (docs/testing.md, CI): the npm packages of the whole pnpm workspace, transitive and development
// ones included (`pnpm licenses list --json --recursive`), and the Python packages uv installed
// into the root `.venv` (`uv sync --locked --all-packages`), read from their metadata. A licence
// passes when the policy's allow-list admits it (one side of an OR, both sides of an AND), or
// when an exception names the package and exactly the licence it declares, with a reason.
// Metadata without a usable licence needs a resolution, also with a reason. Plain Node, no
// dependencies; it needs the installed workspace.
//
//   node scripts/checks/licences.mjs [--report <file>]   check; optionally write a Markdown report

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Values that name no licence: pnpm's placeholder, npm's `UNLICENSED` and file pointers. */
const NO_LICENCE = /^(unknown|unlicensed|none|see licen[cs]e in .*)$/i;
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9.+-]*$/;

/**
 * The tokens of an SPDX licence expression, or null when it is not one.
 *
 * @param {string} expression
 * @returns {string[] | null}
 */
function tokens(expression) {
  const parts = expression
    .replace(/([()])/g, " $1 ")
    .trim()
    .split(/\s+/);
  return parts.every((part) => part === "(" || part === ")" || IDENTIFIER.test(part))
    ? parts
    : null;
}

/**
 * Parses an SPDX expression into a tree of `{ or }`, `{ and }` and licence strings (an
 * identifier, or `<id> WITH <exception>`). Throws on a malformed expression.
 */
function parse(expression) {
  const list = tokens(expression);
  if (!list) throw new Error(`not an SPDX expression: ${expression}`);
  let position = 0;
  const peek = () => list[position];
  const take = () => list[position++];
  const operand = () => {
    const token = take();
    if (token === "(") {
      const inner = disjunction();
      if (take() !== ")") throw new Error("unbalanced parenthesis");
      return inner;
    }
    if (token === undefined || token === ")" || /^(AND|OR|WITH)$/.test(token))
      throw new Error(`unexpected ${token ?? "end"}`);
    if (peek() === "WITH") {
      take();
      const exception = take();
      if (!exception || !IDENTIFIER.test(exception) || /^(AND|OR)$/.test(exception))
        throw new Error("WITH without an exception");
      return `${token} WITH ${exception}`;
    }
    return token;
  };
  const conjunction = () => {
    const items = [operand()];
    while (peek() === "AND") {
      take();
      items.push(operand());
    }
    return items.length === 1 ? items[0] : { and: items };
  };
  const disjunction = () => {
    const items = [conjunction()];
    while (peek() === "OR") {
      take();
      items.push(conjunction());
    }
    return items.length === 1 ? items[0] : { or: items };
  };
  const tree = disjunction();
  if (position !== list.length) throw new Error(`unexpected ${peek()}`);
  return tree;
}

/**
 * The SPDX expression for a declared licence: an alias of the policy replaced, a valid
 * expression kept, anything else (missing, unknown, a pointer to a file, free text) null.
 *
 * @param {string | undefined | null} raw
 * @param {Record<string, string | null>} aliases
 * @returns {string | null}
 */
export function normalise(raw, aliases) {
  const value = raw?.trim();
  if (!value || NO_LICENCE.test(value)) return null;
  if (Object.hasOwn(aliases, value)) return aliases[value];
  // A classifier-derived AND of aliases: "(A) AND (B)".
  const grouped =
    value.startsWith("(") && value.endsWith(")") && value.includes(") AND (")
      ? value.slice(1, -1).split(") AND (")
      : null;
  if (grouped) {
    // Each part keeps its parentheses: "(A OR B) AND (C)" must not become "A OR B AND C".
    const parts = grouped.map((part) => normalise(part, aliases));
    return parts.every(Boolean) ? parts.map((part) => `(${part})`).join(" AND ") : null;
  }
  try {
    parse(value);
    return value;
  } catch {
    return null;
  }
}

/**
 * Whether the allow-list admits an SPDX expression: an identifier on the list, one side of an
 * OR, every side of an AND. A malformed expression is not admitted.
 *
 * @param {string} expression
 * @param {string[]} allowed
 * @returns {boolean}
 */
export function admits(expression, allowed) {
  const set = new Set(allowed);
  const test = (node) =>
    typeof node === "string" ? set.has(node) : node.or ? node.or.some(test) : node.and.every(test);
  try {
    return test(parse(expression));
  } catch {
    return false;
  }
}

/**
 * The declared licence of a Python distribution from its METADATA headers: `License-Expression`,
 * else a one-line `License`, else its `License ::` classifiers (several joined with AND).
 *
 * @param {string} metadata the METADATA file's text
 * @returns {string | null}
 */
export function pythonLicence(metadata) {
  const headerText = metadata.split(/\r?\n\r?\n/, 1)[0];
  const headers = [];
  for (const line of headerText.split(/\r?\n/)) {
    if (/^\s/.test(line) && headers.length > 0) headers[headers.length - 1].continued = true;
    else {
      const match = /^([A-Za-z-]+):\s?(.*)$/.exec(line);
      if (match) headers.push({ name: match[1].toLowerCase(), value: match[2].trim() });
    }
  }
  const expression = headers.find((header) => header.name === "license-expression");
  if (expression?.value) return expression.value;
  const licence = headers.find((header) => header.name === "license");
  if (licence?.value && !licence.continued && licence.value.length <= 80) return licence.value;
  const classifiers = headers
    .filter((header) => header.name === "classifier" && header.value.startsWith("License :: "))
    .map((header) => header.value.slice("License :: ".length));
  if (classifiers.length === 1) return classifiers[0];
  if (classifiers.length > 1) return classifiers.map((value) => `(${value})`).join(" AND ");
  return null;
}

/**
 * The npm packages of `pnpm licenses list --json`, one per name and version.
 *
 * @param {Record<string, { name: string, versions: string[], license?: string }[]>} list
 * @returns {{ ecosystem: "npm", name: string, version: string, declared: string | undefined }[]}
 */
export function npmPackages(list) {
  const packages = [];
  for (const [group, entries] of Object.entries(list))
    for (const entry of entries)
      for (const version of entry.versions)
        packages.push({
          ecosystem: "npm",
          name: entry.name,
          version,
          declared: entry.license ?? group,
        });
  return packages;
}

/** A Python distribution name as PyPI compares it (PEP 503): lower case, runs of `-`, `_`, `.` as `-`. */
function pypiName(name) {
  return name.toLowerCase().replace(/[-_.]+/g, "-");
}

/**
 * Whether a policy entry names the package: `*` matches any run of characters, and Python names
 * are compared as PyPI compares them.
 */
function names(entry, pkg) {
  if (entry.ecosystem !== pkg.ecosystem) return false;
  const normal = pkg.ecosystem === "python" ? pypiName : (name) => name;
  const expression = normal(entry.name)
    .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, ".*");
  return new RegExp(`^${expression}$`).test(normal(pkg.name));
}

const describeEntry = (kind, entry) =>
  `${kind} ${entry.ecosystem} ${entry.name} (${entry.licence})`;

/**
 * Applies the policy to the installed packages.
 *
 * @param {{ ecosystem: string, name: string, version: string, declared?: string | null }[]} packages
 * @param {{ allowed: string[], aliases: Record<string, string | null>,
 *   resolutions: { ecosystem: string, name: string, licence: string, reason: string }[],
 *   exceptions: { ecosystem: string, name: string, licence: string, reason: string }[] }} policy
 * @returns {{ packages: object[], problems: string[], unused: string[] }}
 */
export function evaluate(packages, policy) {
  const problems = [];
  const used = new Set();
  for (const [kind, list] of [
    ["resolution", policy.resolutions],
    ["exception", policy.exceptions],
  ])
    for (const entry of list)
      if (!entry.reason?.trim()) problems.push(`${describeEntry(kind, entry)} has no reason`);

  const results = packages.map((pkg) => {
    const label = `${pkg.ecosystem} ${pkg.name}@${pkg.version}`;
    let licence = normalise(pkg.declared, policy.aliases);
    let resolution = null;
    if (!licence) {
      resolution = policy.resolutions.find((entry) => names(entry, pkg));
      if (!resolution) {
        problems.push(
          `${label}: no licence in its metadata (declared: ${pkg.declared ?? "none"}); add a resolution with a reason`,
        );
        return { ...pkg, licence: null, status: "unknown" };
      }
      used.add(resolution);
      licence = resolution.licence;
    }
    if (admits(licence, policy.allowed))
      return { ...pkg, licence, status: "allowed", reason: resolution?.reason };
    const exception = policy.exceptions.find(
      (entry) => names(entry, pkg) && entry.licence === licence,
    );
    if (!exception) {
      problems.push(`${label}: ${licence} is outside the allow-list and has no exception`);
      return { ...pkg, licence, status: "refused" };
    }
    used.add(exception);
    return { ...pkg, licence, status: "exception", reason: exception.reason };
  });

  const unused = [
    ...policy.resolutions
      .filter((entry) => !used.has(entry))
      .map((entry) => describeEntry("resolution", entry)),
    ...policy.exceptions
      .filter((entry) => !used.has(entry))
      .map((entry) => describeEntry("exception", entry)),
  ];
  return { packages: results, problems, unused };
}

/**
 * A Markdown report: the totals, the count per ecosystem and licence, and every package that
 * passes through an exception or a resolution, with its reason.
 *
 * @param {{ packages: object[], problems: string[], unused: string[] }} result
 * @returns {string}
 */
export function markdownReport(result) {
  const npm = result.packages.filter((pkg) => pkg.ecosystem === "npm").length;
  const python = result.packages.length - npm;
  const counts = new Map();
  for (const pkg of result.packages) {
    const key = `${pkg.ecosystem}\u0000${pkg.licence ?? "unknown"}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const rows = [...counts]
    .map(([key, count]) => [...key.split("\u0000"), count])
    .sort((a, b) => a[0].localeCompare(b[0]) || b[2] - a[2] || a[1].localeCompare(b[1]));
  const lines = [
    "## Dependency licences",
    "",
    `${result.packages.length} packages: ${npm} npm, ${python} Python.`,
    "",
    "| Ecosystem | Licence | Packages |",
    "| --------- | ------- | -------- |",
    ...rows.map(([ecosystem, licence, count]) => `| ${ecosystem} | ${licence} | ${count} |`),
  ];
  const special = result.packages.filter((pkg) => pkg.reason);
  if (special.length > 0)
    lines.push(
      "",
      "### Exceptions and resolutions",
      "",
      "| Package | Licence | Status | Reason |",
      "| ------- | ------- | ------ | ------ |",
      ...special.map(
        (pkg) =>
          `| ${pkg.ecosystem} ${pkg.name}@${pkg.version} | ${pkg.licence} | ${pkg.status} | ${pkg.reason} |`,
      ),
    );
  if (result.problems.length > 0)
    lines.push("", "### Problems", "", ...result.problems.map((problem) => `- ${problem}`));
  if (result.unused.length > 0)
    lines.push(
      "",
      "### Policy entries no installed package uses",
      "",
      ...result.unused.map((entry) => `- ${entry}`),
    );
  return `${lines.join("\n")}\n`;
}

/** The Python distributions installed in the root `.venv`, read from their dist-info metadata. */
function pythonPackages(root) {
  const lib = path.join(root, ".venv", "lib");
  if (!fs.existsSync(lib)) throw new Error("no .venv: run `uv sync --locked --all-packages` first");
  const packages = [];
  for (const python of fs.readdirSync(lib)) {
    const site = path.join(lib, python, "site-packages");
    if (!fs.existsSync(site)) continue;
    for (const entry of fs.readdirSync(site)) {
      if (!entry.endsWith(".dist-info")) continue;
      const metadata = fs.readFileSync(path.join(site, entry, "METADATA"), "utf8");
      const name = /^Name:\s*(.+)$/m.exec(metadata)?.[1].trim();
      const version = /^Version:\s*(.+)$/m.exec(metadata)?.[1].trim();
      packages.push({ ecosystem: "python", name, version, declared: pythonLicence(metadata) });
    }
  }
  if (packages.length === 0) throw new Error("no Python packages in .venv");
  return packages;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
  const reportIndex = process.argv.indexOf("--report");
  const reportFile = reportIndex === -1 ? null : process.argv[reportIndex + 1];
  const policy = JSON.parse(
    fs.readFileSync(path.join(import.meta.dirname, "licences-policy.json"), "utf8"),
  );
  const listed = JSON.parse(
    execFileSync("pnpm", ["--silent", "licenses", "list", "--json", "--recursive"], {
      cwd: root,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    }),
  );
  const packages = [...npmPackages(listed), ...pythonPackages(root)].sort(
    (a, b) =>
      a.ecosystem.localeCompare(b.ecosystem) ||
      a.name.localeCompare(b.name) ||
      a.version.localeCompare(b.version),
  );
  const result = evaluate(packages, policy);
  if (reportFile) fs.writeFileSync(reportFile, markdownReport(result));
  for (const entry of result.unused) console.warn(`licences: not used here: ${entry}`);
  for (const problem of result.problems) console.error(`licences: ${problem}`);
  console.log(
    `licences: ${packages.length} packages, ${result.packages.filter((pkg) => pkg.status === "exception").length} through an exception, ${result.problems.length} problems`,
  );
  process.exit(result.problems.length === 0 ? 0 : 1);
}
