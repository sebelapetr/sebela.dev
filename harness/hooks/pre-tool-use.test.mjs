import { after, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const fixture = fs.mkdtempSync(path.join(os.tmpdir(), "sebela-env-guard-"));
const repo = path.join(fixture, "repo");
const worktree = path.join(repo, ".worktrees", "fixture");
fs.mkdirSync(repo);
const git = (...args) =>
  execFileSync("git", ["-c", "core.hooksPath=/dev/null", "-C", repo, ...args], {
    stdio: "ignore",
  });
git("init", "-b", "master");
git(
  "-c",
  "user.name=Fixture",
  "-c",
  "user.email=fixture@example.invalid",
  "commit",
  "--allow-empty",
  "-m",
  "fixture",
);
git("worktree", "add", "-b", "fixture", worktree);
after(() => fs.rmSync(fixture, { recursive: true, force: true }));

function verdict(toolName, filePath, cwd = worktree) {
  const run = spawnSync(
    process.execPath,
    [fileURLToPath(new URL("./pre-tool-use.mjs", import.meta.url))],
    {
      cwd,
      env: { ...process.env, CLAUDE_PROJECT_DIR: repo, SEBELA_UNATTENDED: "1" },
      input: JSON.stringify({
        cwd,
        agent_id: "fixture",
        tool_name: toolName,
        tool_input: { file_path: filePath },
      }),
      encoding: "utf8",
    },
  );
  assert.ifError(run.error);
  assert.equal(run.status, 0, run.stderr);
  assert.equal(run.stderr, "");
  return run.stdout ? JSON.parse(run.stdout).hookSpecificOutput.permissionDecision : "allow";
}

test("the hook recognises a Git worktree and allows its local environment file", () => {
  for (const tool of ["Read", "Write", "Edit"]) assert.equal(verdict(tool, ".env.local"), "allow");
  assert.equal(verdict("Read", path.join(repo, ".env.local")), "deny");
  assert.equal(verdict("Read", ".env.local", repo), "deny");
  assert.equal(verdict("Read", ".env.production"), "deny");
});

test("the hook refuses a local environment file linked outside the worktree", () => {
  const folder = path.join(worktree, "linked");
  fs.mkdirSync(folder);
  fs.writeFileSync(path.join(repo, ".env.local"), "FIXTURE=true\n");
  fs.symlinkSync(path.join(repo, ".env.local"), path.join(folder, ".env.local"));
  assert.equal(verdict("Read", "linked/.env.local"), "deny");
});

test("permission settings leave scoped local environment access to the guard", () => {
  const settings = JSON.parse(
    fs.readFileSync(new URL("../../.claude/settings.json", import.meta.url), "utf8"),
  );
  assert.ok(!settings.permissions.deny.includes("Read(./.env.local)"));
  assert.ok(!settings.permissions.deny.includes("Read(**/.env.local)"));
  assert.ok(settings.permissions.deny.includes("Read(**/.env.production)"));
});

// --- the state of a phase pull request (issue #371) --------------------------

// A stand-in for gh on the PATH: `gh pr view <selector> --json headRefName -q .headRefName`
// answers the head branch the fixture gives that pull request, and fails for any other.
const bin = path.join(fixture, "bin");
fs.mkdirSync(bin);
fs.writeFileSync(
  path.join(bin, "gh"),
  '#!/bin/sh\ncase "$3" in\n  50) echo phase/07-ai-service ;;\n  51) echo feat/12-thing ;;\n  *) exit 1 ;;\nesac\n',
  { mode: 0o755 },
);

function shellVerdict(command, { unattended = false, subagent = false } = {}) {
  const env = { ...process.env, CLAUDE_PROJECT_DIR: repo, PATH: `${bin}:${process.env.PATH}` };
  delete env.SEBELA_UNATTENDED;
  if (unattended) env.SEBELA_UNATTENDED = "1";
  const run = spawnSync(
    process.execPath,
    [fileURLToPath(new URL("./pre-tool-use.mjs", import.meta.url))],
    {
      cwd: worktree,
      env,
      input: JSON.stringify({
        cwd: worktree,
        ...(subagent ? { agent_id: "fixture" } : {}),
        tool_name: "Bash",
        tool_input: { command },
      }),
      encoding: "utf8",
    },
  );
  assert.equal(run.status, 0, run.stderr);
  return run.stdout ? JSON.parse(run.stdout).hookSpecificOutput : { permissionDecision: "allow" };
}

test("the hook refuses a loop step that changes the state of a phase pull request", () => {
  for (const command of ["gh pr ready 50", "gh pr close 50", "gh pr reopen 50"]) {
    for (const session of [{ unattended: true }, { subagent: true }]) {
      const output = shellVerdict(command, session);
      assert.equal(output.permissionDecision, "deny", command);
      assert.match(output.permissionDecisionReason, /phase pull request/);
    }
  }
  assert.equal(shellVerdict("gh pr ready 51", { unattended: true }).permissionDecision, "allow");
  // A pull request gh cannot find is not assumed to be harmless.
  assert.equal(shellVerdict("gh pr ready 52", { unattended: true }).permissionDecision, "deny");
});

test("the hook asks the owner in an interactive session instead of refusing", () => {
  const output = shellVerdict("gh pr ready 50");
  assert.equal(output.permissionDecision, "ask");
  assert.match(output.permissionDecisionReason, /phase pull request/);
  assert.equal(shellVerdict("gh pr close 51").permissionDecision, "allow");
});

// --- private infrastructure details in text sent to GitHub or into Git history ----------------

// Fictional terms only: a provider, an address and a server path.
const TERMS = "acmehost, 10.20.30.40\n/srv/fictional-panel";
const bodies = path.join(worktree, "bodies");
fs.mkdirSync(bodies);
fs.writeFileSync(path.join(bodies, "clean.md"), "A summary of the change.\n");
fs.writeFileSync(path.join(bodies, "leaky.md"), "Deployed on the AcmeHost server.\n");
fs.writeFileSync(path.join(bodies, "fields.json"), '{"body":"runs at 10.20.30.40"}\n');

function publishVerdict(command, { terms = TERMS, subagent = true, cwd = worktree } = {}) {
  const env = { ...process.env, CLAUDE_PROJECT_DIR: repo, PATH: `${bin}:${process.env.PATH}` };
  delete env.SEBELA_UNATTENDED;
  delete env.PRIVATE_TERMS;
  if (terms !== null) env.PRIVATE_TERMS = terms;
  const run = spawnSync(
    process.execPath,
    [fileURLToPath(new URL("./pre-tool-use.mjs", import.meta.url))],
    {
      cwd,
      env,
      input: JSON.stringify({
        cwd,
        ...(subagent ? { agent_id: "fixture" } : {}),
        tool_name: "Bash",
        tool_input: { command },
      }),
      encoding: "utf8",
    },
  );
  assert.equal(run.status, 0, run.stderr);
  assert.equal(run.stderr, "");
  const output = run.stdout
    ? JSON.parse(run.stdout).hookSpecificOutput
    : { permissionDecision: "allow" };
  for (const term of ["acmehost", "10.20.30.40", "/srv/fictional-panel", "fictional-panel"]) {
    assert.ok(
      !String(output.permissionDecisionReason ?? "")
        .toLowerCase()
        .includes(term),
      `the refusal of ${command} names a term`,
    );
  }
  return output;
}

const refused = (command, options) => {
  const output = publishVerdict(command, options);
  assert.equal(output.permissionDecision, "deny", command);
  assert.match(output.permissionDecisionReason, /Private infrastructure details/);
  return output.permissionDecisionReason;
};
const allowed = (command, options) =>
  assert.equal(publishVerdict(command, options).permissionDecision, "allow", command);

test("text for an issue, a pull request, a release or a gist that names a private term is refused", () => {
  for (const command of [
    'gh issue create --title "Deploy" --body "Runs on acmehost now"',
    "gh issue edit 12 --body 'see 10.20.30.40'",
    'gh issue comment 12 --body "logs in /srv/fictional-panel/logs"',
    'gh pr create --draft --title "x" --body "AcmeHost"',
    "gh pr edit 51 --title 'acmehost migration'",
    'gh pr comment 51 -b "ACMEHOST"',
    'gh pr review 51 --comment --body "on acmehost"',
    'gh pr merge 51 --squash --subject "move to acmehost" --body "Moved."',
    'gh release create v1.0.0 --notes "acmehost"',
    "gh release edit v1.0.0 --notes 'acmehost'",
    'gh gist create --desc "acmehost notes" notes.md',
  ]) {
    // In an interactive main session, where the merge rules let the orchestrator merge.
    assert.match(refused(command, { subagent: false }), /the command text/i, command);
  }
});

test("the same calls without a private term are allowed", () => {
  for (const command of [
    'gh issue create --title "Deploy" --body "Runs on the server now"',
    'gh pr comment 51 --body "Looks good"',
    "gh pr merge 51 --squash --subject 'feat: thing' --body 'Adds the thing.'",
    'gh release create v1.0.0 --notes "First release"',
  ]) {
    allowed(command, { subagent: false });
  }
});

test("terms match whole words, case-insensitively", () => {
  refused('gh issue comment 12 --body "Served by ACMEHOST."');
  allowed('gh issue comment 12 --body "Served by superacmehost and acmehosting."');
  allowed('gh issue comment 12 --body "address 110.20.30.401"');
});

test("a heredoc body is text of the command", () => {
  refused(
    "gh pr create --draft --title x --body-file - <<'EOF'\n## Summary\nMoved to acmehost.\nEOF",
  );
  refused("gh issue comment 12 --body \"$(cat <<'EOF'\nat 10.20.30.40\nEOF\n)\"");
  allowed("gh pr create --draft --title x --body-file - <<'EOF'\n## Summary\nMoved.\nEOF");
});

test("the file of --body-file, --notes-file, git -F and gh api --input is read, relative to the cwd", () => {
  assert.match(
    refused("gh issue create --title x --body-file bodies/leaky.md"),
    /the file passed as --body-file/i,
  );
  refused("gh pr create --draft --title x -F bodies/leaky.md");
  refused(`gh pr comment 51 --body-file=${path.join(bodies, "leaky.md")}`);
  refused("gh release create v1 --notes-file bodies/leaky.md");
  refused("git commit -F bodies/leaky.md");
  refused("git commit --file=bodies/leaky.md");
  refused("gh api repos/o/r/issues/1/comments --input bodies/fields.json");
  refused("gh api repos/o/r/issues/1/comments -F body=@bodies/leaky.md");
  refused("gh gist create bodies/leaky.md");
  allowed("gh issue create --title x --body-file bodies/clean.md");
  allowed("git commit -F bodies/clean.md");
  allowed("gh api repos/o/r/issues/1/comments -F body=@bodies/clean.md");
  // A cd earlier in the command moves where a relative file is found.
  refused("cd bodies && gh issue create --title x --body-file leaky.md");
  allowed("cd bodies && gh issue create --title x --body-file clean.md");
});

test("a file that cannot be read for a publishing command is refused", () => {
  assert.match(
    refused("gh issue create --title x --body-file bodies/missing.md"),
    /could not be read/,
  );
  assert.match(refused('gh issue create --title x --body-file "$BODY"'), /could not be read/);
  refused("git commit -F bodies/missing.md");
});

test("gh api calls that send text are checked, plain reads are not", () => {
  refused('gh api repos/o/r/issues/1/comments -f body="on acmehost"');
  refused("gh api repos/o/r/issues/1/comments --raw-field 'body=10.20.30.40'");
  refused("gh api -X PATCH repos/o/r/issues/1 --field=title=acmehost");
  refused(
    "gh api graphql -f query='mutation { addComment(input: {body: \"acmehost\"}) { clientMutationId } }'",
  );
  allowed('gh api repos/o/r/issues/1/comments -f body="on the server"');
  // A plain read does not publish.
  allowed("gh api repos/o/r/contents/srv/fictional-panel");
});

test("commit, tag and notes messages that name a private term are refused", () => {
  refused('git commit -m "fix: config for acmehost"');
  refused("git commit -am 'deploy to 10.20.30.40'");
  refused('git -C . commit --message="acmehost"');
  refused('git tag -a v1 -m "acmehost release"');
  refused('git notes add -m "acmehost" HEAD');
  allowed('git commit -m "fix: config for the server"');
  allowed('git tag -a v1 -m "release"');
});

test("a publishing command is found anywhere in a command line", () => {
  for (const command of [
    'cd bodies && gh issue comment 12 --body "acmehost"',
    'GH_PAGER= gh issue comment 12 --body "acmehost"',
    'timeout 30 gh issue comment 12 --body "acmehost"',
    'echo start; git commit -m "acmehost" | cat',
    '(cd bodies && git commit -m "acmehost")',
    "bash -c 'git commit -m acmehost'",
    'env FOO=1 git commit -m "acmehost"',
  ]) {
    refused(command);
  }
});

test("without PRIVATE_TERMS the terms are not checked, silently", () => {
  allowed('gh issue comment 12 --body "acmehost"', { terms: null });
  allowed('git commit -m "acmehost"', { terms: "" });
  // The public-text patterns still apply, so a file that cannot be read is still refused.
  assert.match(
    refusedPublic("gh issue create --title x --body-file bodies/missing.md", { terms: null }),
    /could not be read/,
  );
});

test("commands that do not publish are untouched", () => {
  for (const command of [
    "grep -r acmehost docs/",
    "echo 10.20.30.40",
    "git log --grep acmehost",
    "gh issue view 12",
    "gh pr list --search acmehost",
    "ls /srv/fictional-panel",
  ]) {
    allowed(command);
  }
});

test("an interactive main session is refused too, not asked", () => {
  const output = publishVerdict('gh issue comment 12 --body "acmehost"', { subagent: false });
  assert.equal(output.permissionDecision, "deny");
});

test("file options are found after switches, in clusters and after gh's flags", () => {
  refused("gh pr create -d -F bodies/leaky.md");
  refused("gh -R o/r issue create --title x --body-file bodies/leaky.md", { subagent: false });
  refused("git commit -aF bodies/leaky.md");
  refused("git commit -a -F bodies/leaky.md");
  refused("git notes add -F bodies/leaky.md HEAD");
  refused("git tag -a v1 -F bodies/leaky.md");
  refused("gh gist create -p bodies/leaky.md");
  allowed("gh gist create -d notes bodies/clean.md");
});

test("a path the command only works in is not published text", () => {
  // A folder whose path names a term: working there, or sending a file from it, is allowed.
  const place = path.join(bodies, "acmehost");
  fs.mkdirSync(place);
  fs.writeFileSync(path.join(place, "clean.md"), "A summary.\n");
  allowed(`cd ${place} && git commit -m "fix: thing"`);
  allowed(`git -C ${place} commit -m "fix: thing"`);
  allowed(`gh issue create --title x --body-file ${path.join(place, "clean.md")}`);
  allowed(`cat bodies/clean.md > ${path.join(place, "out.md")}; gh pr comment 51 --body ok`);
  // The same path inside the text is still found.
  refused(`gh issue comment 12 --body "logs are in ${place}/logs"`);
});

// --- the rest of the public-text rule: patterns checked with or without PRIVATE_TERMS ---------

// Fictional values only: a made-up session ID, a public test address outside the private and
// documentation ranges, a placeholder user.
const SESSION_LINK = "https://claude.ai/code/session_01FictionalSessionId";
fs.writeFileSync(path.join(bodies, "session.md"), `## Summary\nDone.\n\n${SESSION_LINK}\n`);
fs.writeFileSync(path.join(bodies, "home.md"), "Logs: /home/alice/run.log\n");
fs.writeFileSync(path.join(bodies, "placeholder.md"), "Logs: /home/<user>/run.log at 192.0.2.10\n");
fs.writeFileSync(path.join(bodies, "session.json"), `{"body":"${SESSION_LINK}"}\n`);

// Local addresses are sample text, kept as data for the hard-coded configuration check.
const LOCAL_SAMPLES = JSON.parse(
  fs.readFileSync(
    fileURLToPath(
      new URL("../../scripts/checks/fixtures/public-text/local-addresses.json", import.meta.url),
    ),
    "utf8",
  ),
);

const refusedPublic = (command, options) => {
  const output = publishVerdict(command, options);
  assert.equal(output.permissionDecision, "deny", command);
  assert.match(output.permissionDecisionReason, /Public text/);
  return output.permissionDecisionReason;
};

test("a Claude Code session link in GitHub or commit text is refused, also without PRIVATE_TERMS", () => {
  for (const terms of [TERMS, null]) {
    for (const command of [
      `gh issue create --title x --body "${SESSION_LINK}"`,
      `gh issue comment 12 --body "${SESSION_LINK}"`,
      `gh pr create --draft --title x --body "${SESSION_LINK}"`,
      `gh pr edit 51 --body "${SESSION_LINK}"`,
      `gh pr comment 51 --body "${SESSION_LINK}"`,
      `gh pr review 51 --comment --body "${SESSION_LINK}"`,
      `git commit -m "fix: thing" -m "Claude-Session: ${SESSION_LINK}"`,
    ]) {
      const reason = refusedPublic(command, { terms, subagent: false });
      assert.match(reason, /session link/, command);
      assert.ok(!reason.includes("01FictionalSessionId"), "the refusal never echoes the text");
    }
  }
});

test("--body-file, gh api --input and -f body= are checked for the patterns", () => {
  assert.match(
    refusedPublic("gh pr create --draft --title x --body-file bodies/session.md", { terms: null }),
    /the file passed as --body-file/i,
  );
  refusedPublic("gh issue comment 12 -F bodies/home.md", { terms: null });
  refusedPublic("gh api repos/o/r/issues/1/comments --input bodies/session.json", { terms: null });
  refusedPublic(`gh api repos/o/r/issues/1/comments -f body="${SESSION_LINK}"`, { terms: null });
  refusedPublic("gh api repos/o/r/pulls/1/reviews -F body=@bodies/home.md", { terms: null });
  allowed("gh issue comment 12 -F bodies/placeholder.md", { terms: null });
  allowed("gh api repos/o/r/issues/1/comments --input bodies/fields.json", { terms: null });
});

// Issue #672: a squash merge's message is public text too. Without an explicit body GitHub builds
// it from the branch's commit messages, which the hook cannot see.
test("a squash merge needs an explicit body, which is checked like other public text", () => {
  // In an interactive main session, where the merge rules let the orchestrator merge: refused,
  // not put to the owner.
  const output = publishVerdict("gh pr merge 51 --squash --delete-branch", {
    terms: null,
    subagent: false,
  });
  assert.equal(output.permissionDecision, "deny");
  assert.match(output.permissionDecisionReason, /--body/);
  assert.match(
    refusedPublic("gh pr merge 51 --squash --subject 'feat: thing' --body-file bodies/session.md", {
      terms: null,
      subagent: false,
    }),
    /the file passed as --body-file/i,
  );
  assert.match(
    refusedPublic(
      'gh pr merge 51 --squash --subject "feat: thing" --body "Claude-Session: https://claude.ai/code/session_EXAMPLE"',
      { terms: null, subagent: false },
    ),
    /session link/,
  );
  fs.writeFileSync(path.join(bodies, "trailer.md"), "Adds the thing.\n\nClaude-Session: <id>\n");
  assert.match(
    refusedPublic("gh pr merge 51 --squash --subject 'feat: thing' --body-file bodies/trailer.md", {
      terms: null,
      subagent: false,
    }),
    /Claude-Session trailer/,
  );
  assert.match(
    refusedPublic(
      "gh pr merge 51 --squash --subject 'feat: thing' --body \"Adds it.\n\nClaude-Session: <id>\"",
      { terms: null, subagent: false },
    ),
    /Claude-Session trailer/,
  );
  allowed("gh pr merge 51 --squash --subject 'feat: thing' --body-file bodies/clean.md", {
    terms: null,
    subagent: false,
  });
});

test("public addresses, local services beside production, home and scratch paths are refused", () => {
  assert.match(
    refusedPublic('gh issue comment 12 --body "reachable at 8.8.4.4"', { terms: null }),
    /public IPv4 address/,
  );
  assert.match(
    refusedPublic(`gh pr comment 51 --body "${LOCAL_SAMPLES.localServiceBesideProduction[0]}"`, {
      terms: null,
    }),
    /local address with a port/,
  );
  assert.match(
    refusedPublic('gh issue comment 12 --body "see /Users/bob/notes"', { terms: null }),
    /home path/,
  );
  assert.match(
    refusedPublic('gh issue comment 12 --body "in /tmp/claude-1000/p/s/scratchpad/x.txt"', {
      terms: null,
    }),
    /scratch folder/,
  );
  allowed('gh issue comment 12 --body "bound to 192.0.2.10 and 10.1.2.3"', { terms: null });
  allowed(`gh pr comment 51 --body "${LOCAL_SAMPLES.localServiceElsewhere[0]}"`, { terms: null });
  allowed('gh issue comment 12 --body "under /home/<user>/checkout"', { terms: null });
  allowed('gh pr comment 51 --body "Looks good"', { terms: null });
});

// Issue #677: a provider request ID and a run of Czech prose are refused too, with a reason that
// says how to write it instead. Made-up values only.
test("a provider request ID and Czech prose are refused, with how to write them instead", () => {
  const id = refusedPublic('gh issue comment 12 --body "failed: req_011FictionalRequest0000"', {
    terms: null,
  });
  assert.match(id, /request or message ID/);
  assert.match(id, /summar/i);
  assert.ok(!id.includes("FictionalRequest"), "the refusal never echoes the text");
  fs.writeFileSync(
    path.join(bodies, "czech.md"),
    "## Summary\nNasazení proběhlo v pořádku a zálohy jsou hotové.\n",
  );
  const czech = refusedPublic("gh pr create --draft --title x --body-file bodies/czech.md", {
    terms: null,
  });
  assert.match(czech, /Czech prose/);
  assert.match(czech, /English paraphrase/);
  assert.match(
    refusedPublic(
      'git commit -m "fix: thing" -m "Opravil jsem přihlášení, ale ještě to chce kontrolu."',
      {
        terms: null,
      },
    ),
    /Czech prose/,
  );
  // Czech output quoted in a closed fenced code block passes; the owner approved it for #677.
  fs.writeFileSync(
    path.join(bodies, "czech-fenced.md"),
    "## Summary\nThe answer was wrong:\n\n```text\nNasazení proběhlo v pořádku a zálohy jsou hotové.\n```\n",
  );
  allowed("gh issue comment 12 --body-file bodies/czech-fenced.md", { terms: null });
  allowed('gh pr comment 51 --body "Petr Šebela reviewed it in Brno; req_body is fine."', {
    terms: null,
  });
});

test("the folders a publishing command works in are not its text for the patterns either", () => {
  const place = path.join(bodies, "home", "alice");
  fs.mkdirSync(place, { recursive: true });
  fs.writeFileSync(path.join(place, "clean.md"), "A summary.\n");
  allowed(`gh issue create --title x --body-file ${path.join(place, "clean.md")}`, {
    terms: null,
  });
  allowed('git commit -m "fix: thing"', { terms: null });
  allowed("echo https://claude.ai/code/session_01Fictional", { terms: null });
});
