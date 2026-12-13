// Behaviour of the one pending changelog pull request (docs/release-workflow.md, "Changelog"): a
// newer release adds its section on top of the versions the pending branch already holds, on the
// current master, and the pull request's title and body name every version it holds. The fixtures
// in fixtures/changelog-pr/ are CHANGELOG.md on master (v0.9.0 newest) and on a pending branch that
// holds one (v0.9.1) or two (v0.9.1, v0.9.2) versions master does not have yet.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";

import { changelogPullRequest, openPullRequest, pendingChangelog } from "./changelog-pr.mjs";
import { addToChangelog } from "./deployment.mjs";

const REPOSITORY = "example/site";
const GITHUB = `https://github.com/${REPOSITORY}`;
const fixture = (name) =>
  fs.readFileSync(path.join(import.meta.dirname, "fixtures", "changelog-pr", name), "utf8");
const MASTER = fixture("master.md");
const PENDING_ONE = fixture("pending-one.md");
const PENDING_TWO = fixture("pending-two.md");

const notesOf = (version, number, previous) =>
  `### Fixes\n\n- **api**\n  - a fix in ${version} ([#${number}](${GITHUB}/pull/${number}))\n\n` +
  `**Full Changelog**: [${previous}...${version}](${GITHUB}/compare/${previous}...${version})\n`;

const release = (version, date, number, previous) => ({
  version,
  date,
  notes: notesOf(version, number, previous),
});

const headings = (changelog) => changelog.match(/^## \[v[\d.]+\]/gm);

describe("the fixtures", () => {
  it("are what the release workflow wrote: each pending file adds one section to the one before", () => {
    const add = (changelog, version, date, number, previous) =>
      addToChangelog(changelog, {
        ...release(version, date, number, previous),
        repository: REPOSITORY,
      });
    assert.equal(add(MASTER, "v0.9.1", "2026-12-02", 11, "v0.9.0"), PENDING_ONE);
    assert.equal(add(PENDING_ONE, "v0.9.2", "2026-12-03", 12, "v0.9.1"), PENDING_TWO);
  });
});

describe("pending changelog", () => {
  it("with nothing pending, adds the release to master's changelog and holds that version alone", () => {
    const result = pendingChangelog({
      changelog: MASTER,
      pending: null,
      release: release("v0.9.1", "2026-12-02", 11, "v0.9.0"),
      repository: REPOSITORY,
    });
    assert.equal(result.changelog, PENDING_ONE);
    assert.deepEqual(result.versions, ["v0.9.1"]);
  });

  it("with one pending version, adds the newer release on top and holds both", () => {
    const result = pendingChangelog({
      changelog: MASTER,
      pending: PENDING_ONE,
      release: release("v0.9.2", "2026-12-03", 12, "v0.9.1"),
      repository: REPOSITORY,
    });
    assert.equal(result.changelog, PENDING_TWO);
    assert.deepEqual(result.versions, ["v0.9.1", "v0.9.2"]);
  });

  it("with two pending versions, adds the third on top, every section and link once, newest first", () => {
    const result = pendingChangelog({
      changelog: MASTER,
      pending: PENDING_TWO,
      release: release("v0.9.3", "2026-12-04", 13, "v0.9.2"),
      repository: REPOSITORY,
    });
    assert.deepEqual(result.versions, ["v0.9.1", "v0.9.2", "v0.9.3"]);
    assert.deepEqual(headings(result.changelog), [
      "## [v0.9.3]",
      "## [v0.9.2]",
      "## [v0.9.1]",
      "## [v0.9.0]",
      "## [v0.8.0]",
    ]);
    assert.ok(
      result.changelog.endsWith(
        ["v0.9.3", "v0.9.2", "v0.9.1", "v0.9.0", "v0.8.0"]
          .map((version) => `[${version}]: ${GITHUB}/releases/tag/${version}\n`)
          .join(""),
      ),
      result.changelog,
    );
    // The pending sections are carried byte for byte, dates included.
    const pendingSections = PENDING_TWO.slice(
      PENDING_TWO.indexOf("## [v0.9.2]"),
      PENDING_TWO.indexOf("## [v0.9.0]"),
    );
    assert.ok(
      result.changelog.includes(
        `## [v0.9.3] - 2026-12-04\n\n${notesOf("v0.9.3", 13, "v0.9.2")}\n${pendingSections}`,
      ),
      result.changelog,
    );
  });

  it("builds on the current master: a pending branch cut from an older master loses nothing master gained", () => {
    // Master gained v0.9.1 by hand (Recovery) after the pending branch was cut with v0.9.1 too:
    // only the versions master lacks are pending.
    const result = pendingChangelog({
      changelog: PENDING_ONE,
      pending: PENDING_TWO,
      release: release("v0.9.3", "2026-12-04", 13, "v0.9.2"),
      repository: REPOSITORY,
    });
    assert.deepEqual(result.versions, ["v0.9.2", "v0.9.3"]);
    assert.equal(headings(result.changelog).length, 5);
  });

  it("holds the new version alone when master already has every pending version (merged)", () => {
    const result = pendingChangelog({
      changelog: PENDING_TWO,
      pending: PENDING_TWO,
      release: release("v0.9.3", "2026-12-04", 13, "v0.9.2"),
      repository: REPOSITORY,
    });
    assert.deepEqual(result.versions, ["v0.9.3"]);
    assert.equal(
      result.changelog,
      addToChangelog(PENDING_TWO, {
        ...release("v0.9.3", "2026-12-04", 13, "v0.9.2"),
        repository: REPOSITORY,
      }),
    );
  });

  it("refuses a release the pending branch already holds", () => {
    assert.throws(
      () =>
        pendingChangelog({
          changelog: MASTER,
          pending: PENDING_ONE,
          release: release("v0.9.1", "2026-12-02", 11, "v0.9.0"),
          repository: REPOSITORY,
        }),
      /already/,
    );
  });

  it("refuses a release older than a pending version, naming both", () => {
    assert.throws(
      () =>
        pendingChangelog({
          changelog: MASTER,
          pending: PENDING_TWO,
          release: release("v0.9.0", "2026-12-04", 13, "v0.8.0"),
          repository: REPOSITORY,
        }),
      { message: "v0.9.0 is not newer than the pending v0.9.2; nothing was written." },
    );
  });

  it("refuses, with nothing pending, a release not newer than master's newest version", () => {
    for (const version of ["v0.9.0", "v0.8.5"]) {
      assert.throws(
        () =>
          pendingChangelog({
            changelog: MASTER,
            pending: null,
            release: release(version, "2026-12-04", 13, "v0.8.0"),
            repository: REPOSITORY,
          }),
        {
          message: `${version} is not newer than v0.9.0, the newest version on master; nothing was written.`,
        },
      );
    }
  });

  it("refuses a pending version not newer than master's newest version", () => {
    // Master gained v0.9.2 without v0.9.1, which the pending branch still carries.
    const master = addToChangelog(MASTER, {
      ...release("v0.9.2", "2026-12-03", 12, "v0.9.1"),
      repository: REPOSITORY,
    });
    assert.throws(
      () =>
        pendingChangelog({
          changelog: master,
          pending: PENDING_ONE,
          release: release("v0.9.3", "2026-12-04", 13, "v0.9.2"),
          repository: REPOSITORY,
        }),
      {
        message:
          "The pending v0.9.1 is not newer than v0.9.2, the newest version on master; nothing was written.",
      },
    );
  });

  it("carries a pending section verbatim, whatever its notes look like", () => {
    // Trailing spaces, a run of blank lines and a reference-style line inside the notes.
    const notes = "### Fixes\n\n- a fix  \n\n\n[note]: inside the notes\n\nlast line\n";
    const pending = addToChangelog(MASTER, {
      version: "v0.9.1",
      date: "2026-12-02",
      notes,
      repository: REPOSITORY,
    });
    const result = pendingChangelog({
      changelog: MASTER,
      pending,
      release: release("v0.9.2", "2026-12-03", 12, "v0.9.1"),
      repository: REPOSITORY,
    });
    assert.ok(result.changelog.includes(`## [v0.9.1] - 2026-12-02\n\n${notes}\n## [v0.9.0]`));
  });
});

describe("open pull request", () => {
  // As `gh pr list --head changelog/pending --json number,headRefName,isCrossRepository` lists
  // them: `--head` matches the branch name in any repository, forks included.
  it("is the open pull request from this repository's changelog/pending", () => {
    assert.equal(
      openPullRequest([{ number: 7, headRefName: "changelog/pending", isCrossRepository: false }]),
      7,
    );
  });

  it("ignores a pull request from a fork's branch of the same name", () => {
    const fork = { number: 8, headRefName: "changelog/pending", isCrossRepository: true };
    assert.equal(openPullRequest([fork]), null);
    assert.equal(
      openPullRequest([
        fork,
        { number: 9, headRefName: "changelog/pending", isCrossRepository: false },
      ]),
      9,
    );
  });

  it("ignores another branch and is null without any", () => {
    assert.equal(
      openPullRequest([{ number: 3, headRefName: "changelog/v0.9.1", isCrossRepository: false }]),
      null,
    );
    assert.equal(openPullRequest([]), null);
  });

  it("is printed by the pull-request command from gh's JSON on standard input", () => {
    const script = path.join(import.meta.dirname, "changelog-pr.mjs");
    const run = (list) =>
      execFileSync(process.execPath, [script, "pull-request"], {
        input: JSON.stringify(list),
        encoding: "utf8",
      });
    assert.equal(
      run([
        { number: 8, headRefName: "changelog/pending", isCrossRepository: true },
        { number: 9, headRefName: "changelog/pending", isCrossRepository: false },
      ]),
      "9\n",
    );
    assert.equal(
      run([{ number: 8, headRefName: "changelog/pending", isCrossRepository: true }]),
      "",
    );
  });
});

describe("changelog pull request", () => {
  it("names the one version it holds", () => {
    const { title, body } = changelogPullRequest({ versions: ["v0.9.1"], repository: REPOSITORY });
    assert.equal(title, "chore(release): changelog for v0.9.1");
    assert.match(body, new RegExp(`\\[v0\\.9\\.1\\]\\(${GITHUB}/releases/tag/v0\\.9\\.1\\)`));
    assert.match(body, /releases nothing/);
  });

  it("names every version it holds, oldest first in the title and newest first in the body", () => {
    const { title, body } = changelogPullRequest({
      versions: ["v0.9.1", "v0.9.2"],
      repository: REPOSITORY,
    });
    assert.equal(title, "chore(release): changelog for v0.9.1 and v0.9.2");
    assert.ok(body.indexOf("[v0.9.2](") < body.indexOf("[v0.9.1]("), body);
    const three = changelogPullRequest({
      versions: ["v0.9.1", "v0.9.2", "v0.9.3"],
      repository: REPOSITORY,
    });
    assert.equal(three.title, "chore(release): changelog for v0.9.1, v0.9.2 and v0.9.3");
  });

  it("keeps the title a changelog commit that later release notes leave out", () => {
    const { title } = changelogPullRequest({
      versions: ["v0.9.1", "v0.9.2"],
      repository: REPOSITORY,
    });
    assert.match(title, /^chore\(release\): changelog for v\d+\.\d+\.\d+\b/);
  });
});

describe("prepare command", () => {
  const script = path.join(import.meta.dirname, "changelog-pr.mjs");
  const roots = [];
  after(() => {
    for (const root of roots) fs.rmSync(root, { recursive: true, force: true });
  });

  // A Git repository in `<root>/repo`; the notes and body files of `prepare` go in `<root>`.
  function repository() {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "changelog-pr-"));
    roots.push(root);
    const directory = path.join(root, "repo");
    fs.mkdirSync(directory);
    const git = (...args) => execFileSync("git", args, { cwd: directory, encoding: "utf8" }).trim();
    git("init", "--quiet", "--initial-branch", "master");
    git("config", "user.email", "test@example.com");
    git("config", "user.name", "Test");
    git("config", "commit.gpgsign", "false");
    const commit = (files, message) => {
      for (const [name, text] of Object.entries(files)) {
        fs.writeFileSync(path.join(directory, name), text);
      }
      git("add", "--all");
      git("commit", "--quiet", "--message", message);
      return git("rev-parse", "HEAD");
    };
    return { directory, git, commit };
  }

  function prepare(directory, env) {
    const notesFile = path.join(directory, "..", "notes.md");
    const bodyFile = path.join(directory, "..", "body.md");
    fs.writeFileSync(notesFile, env.notes);
    const stdout = execFileSync(process.execPath, [script, "prepare"], {
      cwd: directory,
      encoding: "utf8",
      env: {
        ...process.env,
        GITHUB_REPOSITORY: REPOSITORY,
        GIT_AUTHOR_NAME: "Release",
        GIT_AUTHOR_EMAIL: "release@example.com",
        GIT_COMMITTER_NAME: "Release",
        GIT_COMMITTER_EMAIL: "release@example.com",
        VERSION: env.version,
        DATE: env.date,
        NOTES_FILE: notesFile,
        BODY_FILE: bodyFile,
        BASE: env.base,
        ...(env.pending ? { PENDING: env.pending } : {}),
      },
    });
    const outputs = Object.fromEntries(
      stdout
        .split("\n")
        .filter(Boolean)
        .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)]),
    );
    return { outputs, body: fs.readFileSync(bodyFile, "utf8") };
  }

  it("with no pending branch, commits the section on master, changing CHANGELOG.md alone", () => {
    const { directory, git, commit } = repository();
    const base = commit({ "CHANGELOG.md": MASTER, "app.txt": "app\n" }, "feat: the app");
    const status = git("status", "--porcelain");
    const { outputs, body } = prepare(directory, {
      ...release("v0.9.1", "2026-12-02", 11, "v0.9.0"),
      base: "master",
    });
    assert.equal(outputs.title, "chore(release): changelog for v0.9.1");
    assert.equal(outputs.versions, "v0.9.1");
    assert.match(body, /\[v0\.9\.1\]\(/);
    assert.equal(git("rev-parse", `${outputs.commit}^@`), base, "one parent: master");
    assert.equal(git("diff", "--name-only", base, outputs.commit), "CHANGELOG.md");
    assert.equal(git("show", `${outputs.commit}:CHANGELOG.md`) + "\n", PENDING_ONE);
    assert.equal(git("log", "-1", "--format=%s", outputs.commit), outputs.title);
    assert.equal(git("rev-parse", "HEAD"), base, "the checkout is left alone");
    assert.equal(git("status", "--porcelain"), status);
  });

  it("with one pending version on a branch from an older master, adds on top of the branch alone", () => {
    // Master moved on without touching CHANGELOG.md (a workflow file, say). The new commit has
    // the branch as its only parent and keeps the branch's other files, so the push brings none
    // of master's changes, which GITHUB_TOKEN may not push when they touch a workflow; the pull
    // request's change, from the merge base, is still CHANGELOG.md alone.
    const { directory, git, commit } = repository();
    const older = commit({ "CHANGELOG.md": MASTER, "app.txt": "app\n" }, "feat: the app");
    git("switch", "--quiet", "--create", "changelog/pending");
    const pending = commit({ "CHANGELOG.md": PENDING_ONE }, "chore(release): changelog for v0.9.1");
    git("switch", "--quiet", "master");
    const base = commit({ "app.txt": "app 2\n" }, "fix: the app");
    const { outputs, body } = prepare(directory, {
      ...release("v0.9.2", "2026-12-03", 12, "v0.9.1"),
      base: "master",
      pending: "changelog/pending",
    });
    assert.equal(outputs.title, "chore(release): changelog for v0.9.1 and v0.9.2");
    assert.equal(outputs.versions, "v0.9.1 v0.9.2");
    assert.match(body, /\[v0\.9\.2\]\([^)]+\)[\s\S]*\[v0\.9\.1\]\(/);
    assert.equal(git("rev-parse", `${outputs.commit}^@`), pending, "one parent: the branch");
    assert.equal(git("diff", "--name-only", pending, outputs.commit), "CHANGELOG.md");
    assert.equal(git("diff", "--name-only", `${base}...${outputs.commit}`), "CHANGELOG.md");
    assert.equal(git("merge-base", base, outputs.commit), older);
    assert.equal(git("show", `${outputs.commit}:CHANGELOG.md`) + "\n", PENDING_TWO);
    assert.equal(
      git("log", "-1", "--format=%s", outputs.commit),
      "chore(release): changelog for v0.9.2",
    );
  });

  it("when master's CHANGELOG.md changed since the branch, builds on master too, so the two never conflict", () => {
    // v0.9.1 reached master by hand (Recovery) while the branch still holds it.
    const { directory, git, commit } = repository();
    commit({ "CHANGELOG.md": MASTER }, "feat: the app");
    git("switch", "--quiet", "--create", "changelog/pending");
    const pending = commit({ "CHANGELOG.md": PENDING_ONE }, "chore(release): changelog for v0.9.1");
    git("switch", "--quiet", "master");
    const base = commit({ "CHANGELOG.md": PENDING_ONE }, "docs: add the changelog of v0.9.1");
    const { outputs } = prepare(directory, {
      ...release("v0.9.2", "2026-12-03", 12, "v0.9.1"),
      base: "master",
      pending: "changelog/pending",
    });
    assert.equal(outputs.versions, "v0.9.2");
    assert.equal(outputs.title, "chore(release): changelog for v0.9.2");
    assert.deepEqual(git("rev-parse", `${outputs.commit}^@`).split("\n"), [pending, base]);
    assert.equal(git("diff", "--name-only", base, outputs.commit), "CHANGELOG.md");
    assert.equal(git("show", `${outputs.commit}:CHANGELOG.md`) + "\n", PENDING_TWO);
  });

  it("with two pending versions, holds all three", () => {
    const { directory, git, commit } = repository();
    const base = commit({ "CHANGELOG.md": MASTER }, "feat: the app");
    git("switch", "--quiet", "--create", "changelog/pending");
    commit({ "CHANGELOG.md": PENDING_TWO }, "chore(release): changelog for v0.9.2");
    const { outputs } = prepare(directory, {
      ...release("v0.9.3", "2026-12-04", 13, "v0.9.2"),
      base,
      pending: "changelog/pending",
    });
    assert.equal(outputs.versions, "v0.9.1 v0.9.2 v0.9.3");
    assert.equal(outputs.title, "chore(release): changelog for v0.9.1, v0.9.2 and v0.9.3");
  });

  it("refuses a release not newer than master's newest version, writing nothing", () => {
    const { directory, git, commit } = repository();
    commit({ "CHANGELOG.md": MASTER }, "feat: the app");
    const objects = git("count-objects", "-v");
    assert.throws(
      () =>
        prepare(directory, { ...release("v0.9.0", "2026-12-04", 13, "v0.8.0"), base: "master" }),
      /v0\.9\.0 is not newer than v0\.9\.0, the newest version on master; nothing was written\./,
    );
    assert.equal(fs.existsSync(path.join(directory, "..", "body.md")), false);
    assert.equal(git("count-objects", "-v"), objects, "no object was written");
  });
});
