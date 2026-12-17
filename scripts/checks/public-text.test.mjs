// Behaviour of the public-text rule (docs/permissions.md, Public text): what text sent to GitHub
// never contains, and the scheduled scan of issues, pull requests and their comments. Every value
// here is fictional: documentation-range addresses, placeholder users and made-up session IDs.

import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { parseTerms, termMatcher } from "./private-terms.mjs";
import {
  CZECH_PROSE_THRESHOLD,
  publicTextProblems,
  reportLines,
  scanPublicText,
} from "./public-text.mjs";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const kinds = (text, options) => publicTextProblems(text, options);
// Local addresses are sample text, kept as data so the hard-coded configuration check, which reads
// executable files, does not take them for configuration.
const SAMPLES = JSON.parse(
  fs.readFileSync(
    path.join(import.meta.dirname, "fixtures", "public-text", "local-addresses.json"),
    "utf8",
  ),
);
// Czech sample text and the threshold of the Czech-prose rule, kept as data beside the samples.
const CZECH = JSON.parse(
  fs.readFileSync(
    path.join(import.meta.dirname, "fixtures", "public-text", "czech-prose.json"),
    "utf8",
  ),
);

test("a clean text has no problems", () => {
  assert.deepEqual(
    kinds(
      "## Summary\nThe server runs the release. Tested with `pnpm test`.\n" +
        "See https://github.com/owner/repo/pull/12 and docs/permissions.md.",
    ),
    [],
  );
});

test("a Claude Code session link is a problem; a placeholder is not", () => {
  assert.deepEqual(kinds("Session: https://claude.ai/code/session_01AbCdEfGh"), [
    "a Claude Code session link",
  ]);
  assert.deepEqual(kinds("Claude-Session: https://claude.ai/code/session_x1"), [
    "a Claude Code session link",
    "a Claude-Session trailer",
  ]);
  assert.deepEqual(kinds("links like `https://claude.ai/code/session_…` are dropped"), []);
  assert.deepEqual(kinds("https://claude.ai/code/session_<id>"), []);
  // Case does not hide it.
  assert.deepEqual(kinds("HTTPS://CLAUDE.AI/CODE/SESSION_01ABCD"), ["a Claude Code session link"]);
});

// Review of #674: the trailer form is refused even with a placeholder, as a merge body or a commit
// message would carry it; a mention of the trailer's name is not.
test("a Claude-Session trailer is a problem, also with a placeholder", () => {
  for (const text of [
    "Adds the thing.\n\nClaude-Session: <id>",
    "claude-session: https://claude.ai/code/session_<id>",
    "  Claude-Session : x",
    '--body "Claude-Session: x"',
    "--body='Claude-Session: x'",
    "--body=Claude-Session:x",
    // #677: with its colon, also in prose or quotes; backticks are the way to name it.
    "Remove the Claude-Session: line",
    'the "Claude-Session:" line',
  ]) {
    assert.ok(kinds(text).includes("a Claude-Session trailer"), text);
  }
  for (const text of [
    "No `Claude-Session` trailer and no session link.",
    "the `Claude-Session:` trailer is refused",
    "a Claude-Session trailer",
    "X-Claude-Session: y",
  ]) {
    assert.deepEqual(kinds(text), [], text);
  }
});

test("a public IPv4 address is a problem; loopback, private and documentation ranges are not", () => {
  for (const address of ["8.8.4.4", "1.2.3.4", "151.101.1.1", "223.255.255.1"]) {
    assert.deepEqual(kinds(`reached ${address}.`), ["a public IPv4 address"], address);
  }
  for (const address of SAMPLES.nonPublicAddresses) {
    assert.deepEqual(kinds(`bound to ${address}`), [], address);
  }
  // Not an address: an octet over 255, a longer dotted number, part of a word.
  assert.deepEqual(kinds("110.20.30.401, 1.2.3.4.5, v1.2.3.4, a1.2.3.4"), []);
  // A four-part version, only where the text says so: `v` or the word "version".
  for (const text of ["version 8.8.4.4", "Version: 8.8.4.4", "versions 8.8.4.4"]) {
    assert.deepEqual(kinds(text), [], text);
  }
  // Nothing else exempts an address: an account before it, "from", "to".
  for (const text of [
    "ssh to 8.8.4.4",
    "deploy@8.8.4.4",
    "git@8.8.4.4:repo",
    "DEPLOY_HOST=deploy@8.8.4.4",
    "requests from 8.8.4.4",
    "FROM 8.8.4.4",
    "moved the DNS from 1.1.1.2 to 8.8.4.4",
  ]) {
    assert.deepEqual(kinds(text), ["a public IPv4 address"], text);
  }
});

test("a local address with a port is a problem beside production, prod or server", () => {
  for (const text of SAMPLES.localServiceBesideProduction) {
    assert.deepEqual(
      kinds(text),
      ["a local address with a port, next to production or server"],
      text,
    );
  }
  for (const text of SAMPLES.localServiceElsewhere) assert.deepEqual(kinds(text), [], text);
});

test("an absolute home path is a problem; a placeholder or the hosted runner's home is not", () => {
  for (const text of [
    "saved to /home/alice/notes.md",
    "see /Users/bob/project/file",
    "in /root/.cache/x",
    "path=/home/carol/.claude/projects/x",
    "the folder /home/alice",
    "open file:///home/alice/x",
    "see //home/alice/x",
  ]) {
    assert.deepEqual(kinds(text), ["an absolute home path"], text);
  }
  for (const text of [
    "under /home/<user>/checkout",
    "under /Users/<user>/checkout",
    "CI wrote /home/runner/work/repo/file",
    "https://example.com/home/alice/page",
    "the home/alice folder",
  ]) {
    assert.deepEqual(kinds(text), [], text);
  }
});

test("a path into a Claude Code scratch folder is a problem", () => {
  assert.deepEqual(kinds("the log is in /tmp/claude-1000/project/session/scratchpad/out.txt"), [
    "a path into a Claude Code scratch folder",
  ]);
  for (const text of [
    "in /tmp/claude-1000",
    "file:///tmp/claude-1000/p/x",
    "//tmp/claude-1000/x",
  ]) {
    assert.deepEqual(kinds(text), ["a path into a Claude Code scratch folder"], text);
  }
  assert.deepEqual(kinds("written to /tmp/build/out.txt"), []);
});

test("a private term is a problem when terms are given, and is never echoed", () => {
  const privateTerms = termMatcher(parseTerms("acmehost, /srv/fictional-panel"));
  assert.deepEqual(kinds("moved to AcmeHost", { privateTerms }), ["a private infrastructure term"]);
  assert.deepEqual(kinds("moved to AcmeHost"), []);
  const all = kinds("acmehost at 8.8.4.4, https://claude.ai/code/session_01Ab and /home/alice/x", {
    privateTerms,
  });
  assert.deepEqual(all, [
    "a private infrastructure term",
    "a Claude Code session link",
    "a public IPv4 address",
    "an absolute home path",
  ]);
  for (const kind of all) assert.ok(!/acmehost|8\.8|alice|01Ab/i.test(kind));
});

// Issue #677: a model provider's request or message ID (`req_…`, `msg_…` and a long base62 tail)
// is refused like a session link. The provider's documented IDs carry 24 base62 characters after
// the prefix, other providers 24 to 48; the rule takes 20 or more with at least one digit, so
// identifiers such as `req_body` or `msg_count` and placeholders pass. The IDs here are made up.
test("a provider request or message ID is a problem; identifiers and placeholders are not", () => {
  for (const text of [
    "the run failed with request-id req_011FictionalRequest0000",
    "request_id: req_0000000000Fictional00000",
    "message msg_01FictionalMessageId00000 was cut off",
    "(msg_01FictionalMessageId00000)",
    "id=req_0a1b2c3d4e5f60718293a4b5c6d7e8f9",
    "MSG: msg_00000000000000000000000000000000000000000000Fict",
  ]) {
    assert.deepEqual(kinds(text), ["a model provider request or message ID"], text);
  }
  for (const text of [
    "reads req_body and msg_count",
    "req_headers_too_large and msg_id",
    "the request ID (`req_…`) and the message ID (`msg_<id>`)",
    "req_01Short and msg_0123456789abcdefghi",
    "msg_aVeryLongCamelCaseIdentifierName",
    "a_req_0000000000Fictional00000 and req_0000000000Fictional00000_x",
    "a requestId and a messageId",
  ]) {
    assert.deepEqual(kinds(text), [], text);
  }
});

// Issue #677: the repository is written in English. A sentence or line with a run of Czech prose
// is refused; names, places and a single quoted Czech term pass. The fixture holds the threshold
// and the cases on both sides of it.
test("a run of Czech prose is a problem; names and a quoted Czech term are not", () => {
  assert.equal(CZECH_PROSE_THRESHOLD, CZECH.threshold);
  for (const text of CZECH.czechProse) {
    assert.deepEqual(kinds(text), ["Czech prose"], text);
  }
  for (const text of CZECH.notCzechProse) {
    assert.deepEqual(kinds(text), [], text);
  }
});

// Review of #684: removing closed fences is linear, so many fences that never close are fast.
test("the fence handling stays fast on hostile text", () => {
  for (const text of [
    "```x\n".repeat(13_000),
    "```\n".repeat(13_000) + "Tohle je jen test a nic víc",
    "````\n```\n".repeat(7_000),
    "~~~\n```\n".repeat(7_000),
    "it's café ".repeat(100_000),
    `${"`".repeat(65_000)}x\``,
  ]) {
    const started = performance.now();
    kinds(text);
    const took = performance.now() - started;
    assert.ok(took < 1_000, `${text.slice(0, 10)}… took ${Math.round(took)} ms`);
  }
});

// The Czech-prose rule is for text sent to GitHub. A tracked file may keep a Czech passage on
// purpose (the recorded grading guidance), and no tracked-file check applies the public-text
// patterns: only the scan and the guard hook use them.
test("the Czech-prose rule is not applied to tracked files", () => {
  const criteria = fs.readFileSync(path.join(ROOT, "docs/evals/grading-criteria.md"), "utf8");
  assert.ok(kinds(criteria).includes("Czech prose"), "the recorded guidance is Czech prose");
  const users = [];
  for (const folder of ["scripts/checks", "scripts/release", "harness/lib", "harness/hooks"]) {
    for (const name of fs.readdirSync(path.join(ROOT, folder))) {
      if (!name.endsWith(".mjs") || name.endsWith(".test.mjs")) continue;
      const source = fs.readFileSync(path.join(ROOT, folder, name), "utf8");
      if (/\bpublicTextProblems\b/.test(source)) users.push(`${folder}/${name}`);
    }
  }
  assert.deepEqual(users.sort(), [
    "harness/hooks/pre-tool-use.mjs",
    "scripts/checks/public-text.mjs",
  ]);
});

// --- the scheduled scan ----------------------------------------------------------------------

// A fake of the REST endpoints the scan reads, keyed by path; it records every request.
function fakeGitHub(pages) {
  const requests = [];
  const request = async (pathAndQuery) => {
    requests.push(pathAndQuery);
    const url = new URL(pathAndQuery, "https://api.example");
    const page = Number(url.searchParams.get("page") ?? "1");
    const items = pages[url.pathname] ?? [];
    return items.slice((page - 1) * 100, page * 100);
  };
  return { request, requests };
}

const LEAK = "see https://claude.ai/code/session_01AbCdEf";

test("the scan reports issues, pull requests, comments and reviews by number and ID only", async () => {
  const { request, requests } = fakeGitHub({
    "/repos/owner/repo/issues": [
      { number: 1, title: "Clean", body: "nothing here" },
      { number: 2, title: "Deploy to 8.8.4.4", body: LEAK },
      { number: 3, title: "A pull request", body: "fine", pull_request: {} },
      { number: 4, title: "Paid run", body: "failed: req_011FictionalRequest0000" },
      { number: 5, title: "Note", body: "Nasazení proběhlo v pořádku a zálohy jsou hotové." },
    ],
    "/repos/owner/repo/issues/comments": [
      { id: 501, issue_url: "https://api.example/repos/owner/repo/issues/1", body: "ok" },
      {
        id: 502,
        issue_url: "https://api.example/repos/owner/repo/issues/3",
        body: "/home/alice/x",
      },
    ],
    "/repos/owner/repo/pulls/comments": [
      {
        id: 601,
        pull_request_url: "https://api.example/repos/owner/repo/pulls/3",
        body: LEAK,
      },
    ],
    "/repos/owner/repo/pulls/3/reviews": [
      { id: 701, body: "" },
      { id: 702, body: "acmehost" },
    ],
  });
  const findings = await scanPublicText({
    request,
    repository: "owner/repo",
    since: "2026-12-01T00:00:00Z",
    privateTerms: termMatcher(parseTerms("acmehost")),
  });
  assert.deepEqual(findings, [
    { number: 2, where: "title", problems: ["a public IPv4 address"] },
    { number: 2, where: "body", problems: ["a Claude Code session link"] },
    { number: 3, where: "issue comment 502", problems: ["an absolute home path"] },
    { number: 3, where: "review comment 601", problems: ["a Claude Code session link"] },
    { number: 3, where: "review 702", problems: ["a private infrastructure term"] },
    { number: 4, where: "body", problems: ["a model provider request or message ID"] },
    { number: 5, where: "body", problems: ["Czech prose"] },
  ]);
  // Only what changed since the last run is read, and reviews only of changed pull requests.
  for (const listing of ["issues", "issues/comments", "pulls/comments"]) {
    assert.ok(
      requests.some(
        (entry) =>
          entry.startsWith(`/repos/owner/repo/${listing}?`) &&
          entry.includes("since=2026-12-01T00%3A00%3A00Z"),
      ),
      listing,
    );
  }
  assert.ok(!requests.some((entry) => entry.startsWith("/repos/owner/repo/pulls/2/")));
  assert.ok(requests.some((entry) => entry.includes("state=all")));
});

test("the scan follows pages until a short one", async () => {
  const many = Array.from({ length: 150 }, (_, index) => ({
    number: index + 1,
    title: "t",
    body: index === 140 ? LEAK : "",
  }));
  const { request, requests } = fakeGitHub({ "/repos/owner/repo/issues": many });
  const findings = await scanPublicText({ request, repository: "owner/repo", since: null });
  assert.deepEqual(findings, [
    { number: 141, where: "body", problems: ["a Claude Code session link"] },
  ]);
  assert.ok(requests.some((entry) => entry.includes("page=2")));
  // Without `since`, everything is read.
  assert.ok(!requests.some((entry) => entry.includes("since=")));
});

test("the report names numbers and IDs, never the matched text", () => {
  const lines = reportLines([
    { number: 2, where: "body", problems: ["a Claude Code session link", "an absolute home path"] },
  ]);
  assert.deepEqual(lines, ["#2 body: a Claude Code session link, an absolute home path"]);
});

test("the scheduled workflow reads with least privilege and passes the private terms", () => {
  const workflow = fs.readFileSync(path.join(ROOT, ".github/workflows/public-text.yml"), "utf8");
  assert.match(workflow, /schedule:/);
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /node scripts\/checks\/public-text\.mjs/);
  assert.match(workflow, /PRIVATE_TERMS: \$\{\{ secrets\.PRIVATE_TERMS \}\}/);
  assert.match(workflow, /^permissions: \{\}$/m);
  assert.match(workflow, /issues: read/);
  assert.match(workflow, /pull-requests: read/);
  assert.doesNotMatch(workflow, /: write/);
});

// Every probe the guard refused at the first version of this rule (a77bb37c) is still refused.
test("what the first version refused is still refused", () => {
  const probes = [
    ["Session: https://claude.ai/code/session_01AbCdEfGh", "a Claude Code session link"],
    // Since #672 the trailer form is a kind of its own too.
    [
      "Claude-Session: https://claude.ai/code/session_x1",
      ["a Claude Code session link", "a Claude-Session trailer"],
    ],
    ["reached 8.8.4.4.", "a public IPv4 address"],
    ["reached 1.2.3.4.", "a public IPv4 address"],
    ["reached 151.101.1.1.", "a public IPv4 address"],
    ["reached 223.255.255.1.", "a public IPv4 address"],
    ["deploy@8.8.4.4", "a public IPv4 address"],
    ["requests from 8.8.4.4", "a public IPv4 address"],
    ["saved to /home/alice/notes.md", "an absolute home path"],
    ["see /Users/bob/project/file", "an absolute home path"],
    ["in /root/.cache/x", "an absolute home path"],
    ["path=/home/carol/.claude/projects/x", "an absolute home path"],
    [
      "the log is in /tmp/claude-1000/p/s/scratchpad/out.txt",
      "a path into a Claude Code scratch folder",
    ],
  ];
  for (const [text, kind] of probes) assert.deepEqual(kinds(text), [kind].flat(), text);
  for (const text of SAMPLES.refusedAtFirstVersion) {
    assert.deepEqual(
      kinds(text),
      ["a local address with a port, next to production or server"],
      text,
    );
  }
});
