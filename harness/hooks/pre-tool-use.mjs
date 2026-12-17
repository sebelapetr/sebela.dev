#!/usr/bin/env node
// PreToolUse hook: refuses the actions listed in docs/permissions.md. Rules: ../lib/guard.mjs.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parseTerms, termMatcher } from "../../scripts/checks/private-terms.mjs";
import {
  CZECH_PROSE,
  PRIVATE_TERM,
  PROVIDER_ID_KIND,
  publicTextProblems,
} from "../../scripts/checks/public-text.mjs";
import { evaluateToolCall, publishedSources } from "../lib/guard.mjs";
import { secretsEnvironment } from "../with-secrets.mjs";
import { mainRootFrom } from "../worktree.mjs";
import { readHookInput } from "./read-input.mjs";

function lookupPrBase(number) {
  return execFileSync(
    "gh",
    ["pr", "view", String(number), "--json", "baseRefName", "-q", ".baseRefName"],
    {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 15_000,
    },
  ).trim();
}

// The head branch of a pull request named by its number, URL or branch.
function lookupPrHead(selector) {
  return execFileSync(
    "gh",
    ["pr", "view", String(selector), "--json", "headRefName", "-q", ".headRefName"],
    {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 15_000,
    },
  ).trim();
}

function isLink(target) {
  try {
    return fs.lstatSync(target).isSymbolicLink();
  } catch {
    return false;
  }
}

function currentBranchIn(cwd) {
  try {
    return execFileSync("git", ["-C", cwd, "branch", "--show-current"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return null;
  }
}

function worktreeRootIn(cwd, mainRoot) {
  try {
    const [root, common] = execFileSync(
      "git",
      ["-C", cwd, "rev-parse", "--show-toplevel", "--path-format=absolute", "--git-common-dir"],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    )
      .trim()
      .split("\n");
    return root !== mainRoot && path.dirname(common) === mainRoot ? root : null;
  } catch {
    return null;
  }
}

// Resolves symbolic links. A file that does not exist yet resolves through its nearest existing
// parent. A dangling link, or any error other than a missing path, returns null so the guard refuses.
function realpath(target) {
  const rest = [];
  let current = target;
  while (true) {
    try {
      return path.join(fs.realpathSync(current), ...rest);
    } catch (error) {
      if (error.code !== "ENOENT") return null;
      if (isLink(current)) return null;
      const parent = path.dirname(current);
      if (parent === current) return target;
      rest.unshift(path.basename(current));
      current = parent;
    }
  }
}

const PRIVATE_TERMS_RULE = "docs/permissions.md, Private infrastructure details";
const PUBLIC_TEXT_RULE = "docs/permissions.md, Public text";

// Text a command sends to GitHub or into Git history — issues, pull requests, comments, reviews,
// releases, gists, `gh api` fields and input, commit, tag and notes messages — must not hold a
// private detail (scripts/checks/public-text.mjs): a Claude Code session link, a public IPv4
// address, a local service beside production, a home or scratch path, a model provider's request
// or message ID, a run of Czech prose, or a private infrastructure term. GitHub keeps every revision, and Git history is not rewritten. The terms are PRIVATE_TERMS
// of the main checkout's secrets file, or of the environment, as the CI check reads them; without
// them the other patterns are still checked. A refusal names where the detail is and its kind,
// never the detail or the text around it.
function checkPublishedText(command, { cwd, mainRoot }) {
  if (!/\bg(?:h|it)\b/.test(command)) return null;
  let sources;
  try {
    sources = publishedSources(command, cwd);
  } catch {
    // A command line this parser cannot read is checked as text.
    sources = { text: command, files: [] };
  }
  if (!sources) return null;
  const privateTerms = termMatcher(parseTerms(secretsEnvironment({ cwd: mainRoot }).PRIVATE_TERMS));
  const verdict = (source, text) => {
    const problems = publicTextProblems(text, { privateTerms });
    if (problems.includes(PRIVATE_TERM)) {
      return {
        reason: `${source} names a private infrastructure detail — the hosting provider, its panel, the server's name, address or paths — and would be published: GitHub keeps every revision of what is sent and Git history is not rewritten (${PRIVATE_TERMS_RULE}). Describe it generically ("the server", "its hosting panel", "the data volume") and try again. If the detail is only a path the command works in, use a relative path or run the publishing command on its own.`,
      };
    }
    if (problems.length === 0) return null;
    const advice = [];
    if (problems.includes(PROVIDER_ID_KIND)) {
      advice.push(
        "Summarise a paid run's error output instead of pasting it, without its request or message IDs.",
      );
    }
    if (problems.includes(CZECH_PROSE)) {
      advice.push(
        "The repository is written in English: write an English paraphrase of the Czech text (names and a single quoted Czech term may stay).",
      );
    }
    return {
      reason: `${source} contains ${problems.join(", ")}, and would be published: GitHub keeps every revision of what is sent and Git history is not rewritten (${PUBLIC_TEXT_RULE}). ${advice.map((line) => `${line} `).join("")}Leave session links out (attribution is the Co-Authored-By trailer and the "Generated with Claude Code" line only), write placeholders (\`/home/<user>/…\`, \`<scratch>/…\`, an address from 192.0.2.0/24), write a four-part version as \`v1.2.3.4\` or after the word "version", name a local development address as the dev server's, and describe production ports and services generically, then try again. If the detail is only a path the command works in, use a relative path or run the publishing command on its own.`,
    };
  };
  const fromText = verdict("The command text", sources.text);
  if (fromText) return fromText;
  for (const { option, path: file } of sources.files) {
    let text = null;
    try {
      if (file !== null) text = fs.readFileSync(file, "utf8");
    } catch {
      text = null;
    }
    if (text === null) {
      return {
        reason: `The file passed as ${option} could not be read, so it could not be checked for private details before it is published (${PUBLIC_TEXT_RULE}; ${PRIVATE_TERMS_RULE}). Name an existing file in plain text, not from a variable or a substitution.`,
      };
    }
    const fromFile = verdict(`The file passed as ${option}`, text);
    if (fromFile) return fromFile;
  }
  return null;
}

try {
  const input = await readHookInput();
  const cwd = input.cwd ?? process.cwd();
  const isBash = input.tool_name === "Bash";
  const mainRoot = mainRootFrom(process.env.CLAUDE_PROJECT_DIR ?? cwd);
  let verdict = evaluateToolCall({
    toolName: input.tool_name,
    toolInput: input.tool_input,
    // The project directory comes from Claude Code, not from the tool call.
    mainRoot,
    cwd,
    worktreeRoot: worktreeRootIn(cwd, mainRoot),
    isSubagent: Boolean(input.agent_id),
    unattended: process.env.SEBELA_UNATTENDED === "1",
    lookupPrBase,
    lookupPrHead,
    realpath,
    currentBranch: isBash ? currentBranchIn(cwd) : null,
  });
  // Even the owner is not asked: a private detail is refused before it is sent.
  if (isBash && (!verdict || verdict.decision === "ask")) {
    const command = String(input.tool_input?.command ?? "");
    let privacy;
    try {
      privacy = checkPublishedText(command, { cwd, mainRoot });
    } catch (error) {
      privacy = {
        reason: `Could not check this command for private details (${error.message}), so it is not run (${PUBLIC_TEXT_RULE}; ${PRIVATE_TERMS_RULE}).`,
      };
    }
    if (privacy) verdict = privacy;
  }
  if (verdict) {
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          // "ask" hands the decision to the owner in an interactive session; everything else is
          // refused.
          permissionDecision: verdict.decision === "ask" ? "ask" : "deny",
          permissionDecisionReason: verdict.reason,
        },
      }),
    );
  }
} catch (error) {
  process.stderr.write(`pre-tool-use guard failed: ${error.message}\n`);
  // Unattended, nobody is watching: a broken guard refuses. Interactively, the owner sees the
  // error and the permission rules still decide.
  if (process.env.SEBELA_UNATTENDED === "1") {
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: "deny",
          permissionDecisionReason: `The guard failed (${error.message}); refusing while unattended.`,
        },
      }),
    );
  }
}
