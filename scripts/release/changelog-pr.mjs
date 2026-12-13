// The one pending changelog pull request (docs/release-workflow.md, "Changelog"). Every release
// adds its section to the branch `changelog/pending`, on top of the versions that branch already
// holds and master does not, instead of opening a pull request of its own; so two changelog pull
// requests never conflict, and the one open pull request names every version it holds. Plain Node
// without dependencies; tested in changelog-pr.test.mjs. The release workflow runs it as
//
//   VERSION=<tag> NOTES_FILE=<path> BODY_FILE=<path> BASE=<master commit> \
//     [PENDING=<pending branch ref>] node scripts/release/changelog-pr.mjs prepare
//
// `prepare` reads CHANGELOG.md of BASE and, when given, of PENDING; adds the notes in NOTES_FILE as
// the section of VERSION, dated today in UTC (or DATE), on top of the sections only PENDING has;
// and writes a commit with that CHANGELOG.md. Without PENDING it is BASE's tree on BASE. With it,
// it is PENDING's tree on PENDING while BASE's CHANGELOG.md is still the one PENDING was cut from,
// and otherwise BASE's tree on both PENDING and BASE. Pushing it to the branch is therefore always
// a fast-forward, and the pull request's change (from the merge base) is CHANGELOG.md alone.
// Neither the checkout nor its index is touched. It writes the pull request's body to BODY_FILE
// and prints, for $GITHUB_OUTPUT, `commit=<sha>`, `title=<title>` and `versions=<every version
// held, oldest first>`. It reads GITHUB_REPOSITORY (owner/name) for its links, and the commit's
// author and committer from Git's environment. On a refusal it writes nothing.
//
//   gh pr list --head changelog/pending --state open \
//     --json number,headRefName,isCrossRepository | node scripts/release/changelog-pr.mjs pull-request
//
// prints the number of the open pull request from this repository's changelog/pending, or
// nothing; a fork's pull request from a branch of the same name is never chosen.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { addToChangelog } from "./deployment.mjs";

/** The branch that holds the changelog of every version not yet merged into master. */
export const PENDING_BRANCH = "changelog/pending";

const HEADING = /^## \[(v(\d+)\.(\d+)\.(\d+))\] - (\d{4}-\d{2}-\d{2})\n\n/;

const isBlank = (line) => line.trim() === "";
const isReference = (line) => /^\[[^\]]+\]: /.test(line);

/**
 * The released sections of a CHANGELOG.md text: { version, parts, date, notes, section }, where
 * `section` is the section's text exactly as it stands, up to the blank and link lines after it.
 */
function releasesOf(text) {
  return text
    .split(/^(?=## \[)/m)
    .filter((part) => part.startsWith("## ["))
    .map((part) => {
      const lines = part.split("\n");
      while (lines.length > 0 && (isBlank(lines.at(-1)) || isReference(lines.at(-1)))) lines.pop();
      const section = `${lines.join("\n")}\n`;
      const match = HEADING.exec(section);
      if (!match)
        throw new Error(`A changelog heading is not "## [vX.Y.Z] - YYYY-MM-DD": ${lines[0]}`);
      return {
        version: match[1],
        parts: match.slice(2, 5).map(Number),
        date: match[5],
        notes: section.slice(match[0].length),
        section,
      };
    });
}

const compare = (a, b) => a.parts.reduce((order, part, index) => order || part - b.parts[index], 0);

const parse = (version) => {
  const match = /^v(\d+)\.(\d+)\.(\d+)$/.exec(version ?? "");
  if (!match) throw new Error(`Not a vX.Y.Z version: ${String(version)}`);
  return { version, parts: match.slice(1).map(Number) };
};

/**
 * CHANGELOG.md for the pending branch: `changelog` (master's text) with every section that only
 * `pending` (the pending branch's text, or null when there is none) holds, oldest first and copied
 * verbatim, and then `release` ({ version, date, notes }) on top. Returns { changelog, versions },
 * `versions` being every version it holds that master lacks, oldest first. Throws, writing
 * nothing, when the release is already pending, when it is not newer than the newest pending
 * version, when it or a pending version is not newer than master's newest version (a section
 * never goes below a newer one), or when a section of master or of the pending branch would not
 * stand byte for byte in the result (`addToChangelog`).
 */
export function pendingChangelog({ changelog, pending, release, repository }) {
  const onMaster = releasesOf(changelog);
  const masterVersions = new Set(onMaster.map(({ version }) => version));
  const newestOnMaster = [...onMaster].sort(compare).at(-1);
  const carried = (pending ? releasesOf(pending) : [])
    .filter(({ version }) => !masterVersions.has(version))
    .sort(compare);
  if (carried.some(({ version }) => version === release.version)) {
    throw new Error(`The pending changelog already has ${release.version}; nothing was written.`);
  }
  const added = parse(release.version);
  const newestPending = carried.at(-1);
  if (newestPending && compare(added, newestPending) <= 0) {
    throw new Error(
      `${release.version} is not newer than the pending ${newestPending.version}; nothing was written.`,
    );
  }
  if (newestOnMaster) {
    const older = carried.find((pendingRelease) => compare(pendingRelease, newestOnMaster) <= 0);
    if (older) {
      throw new Error(
        `The pending ${older.version} is not newer than ${newestOnMaster.version}, the newest version on master; nothing was written.`,
      );
    }
    if (compare(added, newestOnMaster) <= 0) {
      throw new Error(
        `${release.version} is not newer than ${newestOnMaster.version}, the newest version on master; nothing was written.`,
      );
    }
  }
  const result = [...carried, release].reduce(
    (text, { version, date, notes }) => addToChangelog(text, { version, date, notes, repository }),
    changelog,
  );
  // Each carried section stands in the result exactly as it stood on the pending branch.
  const written = new Map(releasesOf(result).map(({ version, section }) => [version, section]));
  for (const { version, section } of carried) {
    if (written.get(version) !== section) {
      throw new Error(
        `The pending section of ${version} would not be carried verbatim; nothing was written.`,
      );
    }
  }
  return { changelog: result, versions: [...carried, release].map(({ version }) => version) };
}

/**
 * The number of the open pull request from this repository's `changelog/pending`, or null, in
 * `list` as `gh pr list --head changelog/pending --json number,headRefName,isCrossRepository`
 * gives it. `--head` matches the branch name in any repository, so a pull request from a fork's
 * branch of the same name is ignored: the release job must never rewrite someone else's pull
 * request.
 */
export function openPullRequest(list) {
  const found = list.find(
    ({ headRefName, isCrossRepository }) =>
      headRefName === PENDING_BRANCH && isCrossRepository === false,
  );
  return found ? found.number : null;
}

/** "a", "a and b", "a, b and c". */
const listed = (items) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

/**
 * The title and body of the changelog pull request that holds `versions` (oldest first). The title
 * is the squash commit's header, a changelog commit that later release notes leave out.
 */
export function changelogPullRequest({ versions, repository }) {
  const github = `https://github.com/${repository}`;
  const newestFirst = [...versions].reverse();
  const title = `chore(release): changelog for ${listed(versions)}`;
  const body = [
    versions.length === 1
      ? "The section of this version in CHANGELOG.md, the notes of its GitHub release:"
      : "The sections of these versions in CHANGELOG.md, newest first, each the notes of its GitHub release:",
    "",
    ...newestFirst.map((version) => `- [${version}](${github}/releases/tag/${version})`),
    "",
    `Every newer release adds its section to this pull request (branch \`${PENDING_BRANCH}\`) instead of opening another, so changelog pull requests never conflict. Squash-merge it; it changes no image, so merging it releases nothing (docs/release-workflow.md, Changelog).`,
    "",
  ].join("\n");
  return { title, body };
}

// --- Command line ------------------------------------------------------------------------------

function git(args, options = {}) {
  return execFileSync("git", args, { encoding: "utf8", ...options });
}

function prepareCommand() {
  const version = process.env.VERSION ?? "";
  const notesFile = process.env.NOTES_FILE ?? "";
  const bodyFile = process.env.BODY_FILE ?? "";
  const base = process.env.BASE ?? "";
  const pendingRef = process.env.PENDING ?? "";
  const repository = process.env.GITHUB_REPOSITORY ?? "";
  if (!notesFile) throw new Error("Set NOTES_FILE to the release notes.");
  if (!bodyFile) throw new Error("Set BODY_FILE to where the pull request's body goes.");
  if (!base) throw new Error("Set BASE to the master commit.");
  if (!/^[\w.-]+\/[\w.-]+$/.test(repository)) {
    throw new Error("Set GITHUB_REPOSITORY to the repository (owner/name).");
  }
  const baseCommit = git(["rev-parse", "--verify", `${base}^{commit}`]).trim();
  const pendingCommit = pendingRef
    ? git(["rev-parse", "--verify", `${pendingRef}^{commit}`]).trim()
    : null;
  const read = (commit) => git(["show", `${commit}:CHANGELOG.md`]);
  const { changelog, versions } = pendingChangelog({
    changelog: read(baseCommit),
    pending: pendingCommit ? read(pendingCommit) : null,
    release: {
      version,
      date: process.env.DATE || new Date().toISOString().slice(0, 10),
      notes: fs.readFileSync(notesFile, "utf8"),
    },
    repository,
  });
  // Where the commit goes: on the pending branch alone while master's CHANGELOG.md is the one
  // the branch was cut from, so the push brings none of master's other changes (GITHUB_TOKEN may
  // not push a change to a workflow file); otherwise on the branch and master both, with master's
  // tree, so the pull request never conflicts with the CHANGELOG.md master has now.
  const onBranchAlone =
    pendingCommit !== null &&
    read(git(["merge-base", pendingCommit, baseCommit]).trim()) === read(baseCommit);
  const from = onBranchAlone ? pendingCommit : baseCommit;
  const parents =
    pendingCommit === null
      ? [baseCommit]
      : onBranchAlone
        ? [pendingCommit]
        : [pendingCommit, baseCommit];
  // That tree with the new CHANGELOG.md, built in a temporary index.
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "changelog-pr-"));
  try {
    const env = { ...process.env, GIT_INDEX_FILE: path.join(directory, "index") };
    git(["read-tree", from], { env });
    const blob = git(["hash-object", "-w", "--stdin"], { input: changelog }).trim();
    git(["update-index", "--cacheinfo", `100644,${blob},CHANGELOG.md`], { env });
    const tree = git(["write-tree"], { env }).trim();
    const commit = git(
      [
        "commit-tree",
        tree,
        ...parents.flatMap((parent) => ["-p", parent]),
        "-m",
        `chore(release): changelog for ${version}`,
      ],
      { env },
    ).trim();
    const { title, body } = changelogPullRequest({ versions, repository });
    fs.writeFileSync(bodyFile, body);
    process.stdout.write(`commit=${commit}\ntitle=${title}\nversions=${versions.join(" ")}\n`);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

function pullRequestCommand() {
  const number = openPullRequest(JSON.parse(fs.readFileSync(0, "utf8")));
  process.stdout.write(number === null ? "" : `${number}\n`);
}

const COMMANDS = { prepare: prepareCommand, "pull-request": pullRequestCommand };

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const command = COMMANDS[process.argv[2] ?? ""];
  if (!command) {
    process.stderr.write(
      `usage: node scripts/release/changelog-pr.mjs ${Object.keys(COMMANDS).join("|")}\n`,
    );
    process.exitCode = 2;
  } else {
    try {
      command();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`changelog-pr ${process.argv[2]}: ${message}\n`);
      process.exitCode = 1;
    }
  }
}
