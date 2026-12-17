# Agents

How coding agents are organised in this repository.

## Principle: roles are agents, knowledge is `AGENTS.md`

There is a small number of agents, one per role. What differs between parts of the codebase is knowledge, and knowledge lives in an `AGENTS.md` file inside each app and package — not in more agents.

## Instruction files

| File                         | Holds                                                                                                      |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `AGENTS.md` (root)           | Repository-wide rules                                                                                      |
| `<app or package>/AGENTS.md` | Only what is specific to that part: how to add an endpoint, how to write a migration, how to run its tests |
| `.claude/rules/*.md`         | Short reminders that point to a document in `docs/`; some are scoped to paths                              |
| `docs/`                      | The full, binding description                                                                              |

There are no `CLAUDE.md` files. Claude Code reads `AGENTS.md` directly when no `CLAUDE.md` exists, and other coding agents read `AGENTS.md` too.

A subagent may start without project instructions loaded. Every agent therefore begins by reading the root `AGENTS.md` and the `AGENTS.md` of each part it will touch.

### Path-scoped rules

A rule with `paths` in its frontmatter loads when an agent reads, writes or edits a matching file; the others load in every session. Each scoped rule names the binding documents of its area and repeats only the few points most often missed. A rule is added when its area exists — no empty app or package is created to hold one — and is extended when an app or package arrives in a later phase.

| Rule                      | Loads for                                                                                                     | Points to                                                                          |
| ------------------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `shared-configuration.md` | `packages/config/`, every `eslint.config.js`, `prettier.config.js`, `.prettierignore`, every `tsconfig*.json` | `packages/config/AGENTS.md`, code standards, dependency rules                      |
| `repository-checks.md`    | `scripts/checks/`                                                                                             | The hard-coded configuration check, the CI commit-message check, testing (tooling) |
| `harness.md`              | `harness/`, `.claude/settings.json`, `.claude/agents/`                                                        | Permissions, agents, git workflow (local hooks), worktree isolation                |
| `toolchain-and-ci.md`     | Every `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `turbo.json`, `.nvmrc`, `.github/workflows/`   | Toolchain and workspace, root commands, CI                                         |
| `local-infrastructure.md` | `compose.yaml`, `.env.example`                                                                                | Ports and worktree isolation, the shared Postgres, configuration and environment   |

## Project-local design and testing references

The repository carries `codebase-design` and `tdd` under `.claude/skills/`. They adapt Matt Pocock's references to the binding docs: interface design and incremental behaviour tests, with our API trust boundary, real-Postgres integration and existing approval model. Read the relevant `SKILL.md` directly when a harness has no skill invocation tool. No global skill installation or duplicate in a user-level directory is needed.

[`GLOSSARY.md`](../GLOSSARY.md) is the canonical vocabulary source. Read it when a task names or changes domain concepts. Update it when a term or meaning is settled; do not turn it into a specification or duplicate the domain rules in `docs/domain-context.md`.

Root instructions and the always-loaded Claude deep-module rule point to the canonical docs. Skills are reference material, not additional orchestration: they do not launch a codebase survey, spawn agents, install dependencies or reopen an approved issue on their own. Source revisions, adaptations and MIT notices live beside the local references. Update docs and the local references together when a convention changes.

## Roles

| Agent              | Does                                                                                                                            | Works in                                                                        |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| orchestrator       | Takes issues, creates worktrees, dispatches the other agents, opens pull requests, merges reviewed issues into the phase branch | Whole repository                                                                |
| backend-developer  | Implements                                                                                                                      | `api`, `db`, `services`, `contracts`                                            |
| frontend-developer | Implements; takes screenshots for visual review                                                                                 | `web`, `ui`                                                                     |
| ai-developer       | Implements evals-first                                                                                                          | `mcp-admin`, `ai-service`, `mcp-public`, `llm-agent` (Python package), `memory` |
| reviewer           | Checks; has no write access to code                                                                                             | Whole repository                                                                |
| docs-keeper        | Keeps `docs/`, rules and `AGENTS.md` files in line with the code                                                                | Documentation                                                                   |
| steward            | Watches an unattended run: whether it is healthy, what it spends and whether it works efficiently; has no tools                 | Facts the loop gives it                                                         |
| retrospective      | Suggests, from a finished phase's report and agent memory, what to promote into docs or fix; has no tools                       | Facts the loop gives it                                                         |

No developer agent owns CI, release or infrastructure code: `.github/`, `scripts/release/`, `scripts/checks/`, `infra/` and `harness/`. A general agent (`general-purpose`) implements such an issue. The handoff hook (`harness/hooks/developer-handoff.mjs`) gates its handoff like a developer's when a worktree it edited or committed in has changes under `.github/`, `scripts/`, `infra/` or `harness/`: lint and typecheck of what changed must pass (`docs/permissions.md`, Handoff checks). A general agent has no definition with a reading list, and the hook runs no tests. The orchestrator's brief therefore tells it to read `AGENTS.md` and the relevant documents, to work test-first where `docs/testing.md` requires it, to run the tests of what it changed and the root checks (`pnpm ci:root`) itself before handing back, and to copy the attribution lines of the brief verbatim into its commits and pull request (the `Co-Authored-By` trailer and the "Generated with Claude Code" line, never a session link; [Git workflow](git-workflow.md#commits)). An independent `reviewer` is mandatory before the pull request is called ready, and verifies that those checks were run. Beyond its usual checks the reviewer verifies there that actions are pinned to commit SHAs, that no private term (hosting provider, server name, address or path) appears (`docs/permissions.md`, Private infrastructure details), that workflow permissions are least-privilege, that the change cannot start paid model evals unintentionally (`docs/testing.md`, CI), that script logic has test-first evidence, and that no check is weakened.

Definitions live in `.claude/agents/`. A dedicated agent for a single app is added only if that part proves to need one.

### Model and effort

Each agent pins its model and effort level in the frontmatter of its `.claude/agents/<name>.md`, so a run does not depend on what the owner last chose in an interactive session.

| Agent                             | Model  | Effort | Why                                                                                                                                                                                                                                                                           |
| --------------------------------- | ------ | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| orchestrator                      | sonnet | medium | Coordinates issues, worktrees and pull requests; writes no code                                                                                                                                                                                                               |
| backend-, frontend-, ai-developer | opus   | medium | Writes the code and the tests; the model is kept, the effort lowered because a developer's own reasoning is what fills its context (phase 1 measurement: 100–220k output tokens and up to 195k context per issue). Auto-compaction at 150 000 tokens caps unusually long runs |
| reviewer                          | opus   | high   | Must find what the developer missed                                                                                                                                                                                                                                           |
| docs-keeper                       | sonnet | low    | Compares documents with merged code                                                                                                                                                                                                                                           |
| steward                           | haiku  | medium | Asked when a rule finds something or a paid run was made, and once an hour anyway, with facts already gathered; judges, writes nothing                                                                                                                                        |
| retrospective                     | sonnet | medium | Asked once per phase; must tell a durable finding from a one-issue note                                                                                                                                                                                                       |

The environment variables `CLAUDE_CODE_EFFORT_LEVEL` and `CLAUDE_CODE_AUTO_COMPACT_WINDOW` override these fields; the phase loop sets neither. The reviewer stays at high effort, so that lower developer effort is checked by a thorough review.

An interrupted run can leave an issue's branch and worktree behind. The orchestrator continues that work instead of starting over (`.claude/agents/orchestrator.md`, step 3).

## Work selection

Which issue a phase works on next is decided by code, from GitHub's native structure and nothing else ([decision 0028](decisions/0027-native-work-selection.md)). The structure itself — milestone, the three kinds of work (phase, epic, issue without an epic), tracking issues, sub-issues, native blockers — is described in [git workflow, Issues](git-workflow.md#issues). Only a **phase** is run by the phase loop.

```
node harness/phase-work.mjs next <phase-folder> [--json]
```

- **The phase's tracking issue** is the one open issue whose text has the line `Plan: .plan/<phase-folder>` and whose author is the repository's owner, a member or a collaborator (GitHub's `authorAssociation`). No such issue, or more than one, is an error that says what to change; nothing is guessed. An outsider's issue with a plan line is ignored and reported as ignored, so nobody outside can create a phase or halt one by naming its folder a second time. A line inside a fenced code block or an HTML comment is not the plan line. An **epic** — a tracking issue without a plan line — is no phase: no folder resolves to it, and the loop cannot be run for it.
- **The next issue** is the first open sub-issue of the tracking issue, **in sub-issue order**, that
  - carries `ready-for-agent`,
  - carries neither `hitl` nor `agent-failed`,
  - has no sub-issues of its own (a tracking issue of either kind is never work, even when mislabelled), and
  - has no open issue among its native blockers. The blockers' state is read: the link to a closed blocker stays, so "has a blocked-by link" would be the wrong test.
- **The status.** The command always prints a line `status: <status>`, and what happens next is keyed on that line, never on a line being absent — an empty answer is an error, not a finished phase:

  | Status        | Means                                                                                                              | The loop                                                                                                                                                                                                                                |
  | ------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `next`        | `next: #<n> <title>` names the issue to take                                                                       | Starts the orchestrator, which takes exactly that issue                                                                                                                                                                                 |
  | `finished`    | Every sub-issue is closed                                                                                          | Starts the orchestrator, which ends the phase: archives the plan and opens the draft phase pull request                                                                                                                                 |
  | `waiting`     | Open sub-issues remain and none is work for an agent now: they wait for a human, are blocked, failed or unreleased | The same phase end as `finished`, as before this change: what agents can do is done, the draft pull request shows it, and the loop's end names every remaining issue with its reason ("phase stopped" unless only HITL issues are left) |
  | `phase-waits` | The tracking issue has an open native blocker: the phase has not started                                           | **Stops before the iteration** and names the blocking phases. No agent is started, so no phase branch is cut from a base without the other phase, no plan is archived and no pull request opened                                        |
  | `empty`       | The tracking issue has no sub-issues: the phase is not broken down                                                 | **Stops before the iteration**                                                                                                                                                                                                          |

  An orchestrator that nevertheless sees `phase-waits`, `empty`, no status line or a failing command changes nothing and reports `interrupted` with cause `environment`.

- **Between phases.** `node harness/phase-work.mjs phases` lists the open phases with what each waits for and whether it may start, from the native links between tracking issues. Phase numbers decide nothing.
- **What is not work now** is named with its reason: blocked (and by which open issues), waiting for a human (`hitl`), `agent-failed`, not `ready-for-agent`, or having sub-issues of its own.
- **Cycles are named.** Issues of a phase that block each other in a circle, and tracking issues that do, are listed as `cycle: #a → #b → #a` in the output of `next` and `phases`; none of them can start until the owner removes a link.
- **A stated reason to wait wins over the selection.** If the selected issue's text (its `## When` section) or an owner note says it must still wait, the orchestrator starts nothing and takes no other issue instead: it records what the issue waits for and reports, and the owner decides.
- **What the loop does not read.** Selection reads the tracking issue, its plan line, the sub-issue order, the native blockers and the labels `ready-for-agent`, `hitl` and `agent-failed` — nothing else. It never reads:
  - a `phase:` label, a `## Blocked by` section or the issue number;
  - the **issue type** (`Phase`, `Epic`, `Feature`, `Bug`, `Task`);
  - the **issue fields** (`Priority`, `Start date`, `Target date`, `Effort`);
  - the **assignee**;
  - the **milestone**, the GitHub Project or its fields.

  Those are for people reading GitHub ([git workflow, Issues](git-workflow.md#issues)). A value set by mistake there must not change what an unattended loop does, so none of them is an input.

- **State is re-read, never kept.** Every call asks GitHub again; after a restart the position follows from the tracking issue's sub-issues and the branches.
- **Incomplete or foreign answers are refused.** GitHub allows at most 100 sub-issues per parent, which is one page; the reading code still follows further pages rather than assume the limit, and refuses a list that does not add up to its total, an issue with more than 100 labels or blockers, and a sub-issue that belongs to another repository.
- **Token.** Three read-only GraphQL queries through `gh api graphql`, on fields of issues (text, author association, labels, assignees, sub-issues, blockers). The token needs the `repo` scope only; the `project` scope is never needed, so a missing project permission cannot stop the loop. The loop's other calls (`gh issue`, `gh pr`, `gh run`) need the same scope; pushing a change to `.github/workflows/` additionally needs `workflow`, as before.

The rules are pure and tested without the network (`harness/lib/selection.mjs`); `harness/phase-work.mjs` reads GitHub behind one function. The orchestrator, the loop before each iteration, its end message, the steward and the phase report all use it. The loop names the command to the orchestrator by the absolute path of the checkout it runs from.

**Two reports for the owner**, neither an input of selection:

- `node harness/phase-work.mjs blockers` — during the migration issues still carry the `phase:` label and a `## Blocked by` section, written as a rendering of the native links. This lists every open issue whose section and native blockers disagree about an open blocker and exits 1 when any does (rules in `harness/lib/blocked-by.mjs`): run it after creating or relinking issues, and fix the text — the native links are the truth. When the labels and sections go: [git workflow, Issues](git-workflow.md#issues).
- `node harness/phase-work.mjs assignees` — lists every open issue where the label `hitl` and "has an assignee" disagree, and exits 1 when any does (rules in `harness/lib/assignees.mjs`). The label is the machine signal; the assignee only makes it visible.

**Changing the harness while a loop runs.** A running loop is one Node process that keeps the code it loaded — its prompt, the steward, the phase end, the report. But every iteration starts a new agent in the main checkout, which re-reads `.claude/agents/orchestrator.md`, `.claude/rules/`, `AGENTS.md`, `docs/agents.md`, `docs/git-workflow.md` and every script it runs from the files that are there at that moment. Pulling `master` into the main checkout mid-run therefore gives the next iteration an old prompt and a new definition that can contradict each other. So:

- merging a harness change on GitHub is safe at any time: it does not touch the main checkout;
- **the main checkout is not pulled while a phase loop runs**; it is pulled after the running loop has ended and before another phase is started;
- finishing a running phase on a changed selection needs the owner's explicit waiver, and then these steps: stop the loop between iterations, with no orchestrator running; pull; run `node harness/phase-work.mjs next <phase-folder>` and `node harness/phase-work.mjs blockers` and read both; start the loop again.

## Orchestration

For each issue of a phase:

1. The orchestrator takes the issue [the work selection](#work-selection) names (`node harness/phase-work.mjs next <phase-folder>`) and no other: it never chooses by a label, an issue number or an issue's text, and starts no issue whose native blocker is still open (an issue blocked by an unmerged phase was once implemented early and its pull request started a paid eval run). Before dispatching any agent it reads the whole issue, the `## When` section included, and every comment. It reads the issue with its comments: an `Owner note` in a comment is as binding as the body, and the orchestrator passes every owner note, as written, to the developer and the reviewer.
2. It creates an issue branch from the phase branch and a worktree; the worktree gets its own database, database role, ports and storage folder, is installed and migrated, and an empty profile is loaded with the demo seed.
3. It dispatches the developer agent that matches the area of the issue. The brief carries the exact commit trailer line and the pull request attribution text the session was given, for the agent to copy verbatim: the `Co-Authored-By` trailer and the "Generated with Claude Code" line, without a `Claude-Session` trailer or a session link, even when the session's own instructions offer one ([Git workflow](git-workflow.md#commits)).
4. The developer implements according to `docs/testing.md` and finishes with green checks and a summary. Its edits are formatted as it works, and its handoff is refused while lint or typecheck of what it changed fail (see [handoff checks](permissions.md#handoff-checks)).
5. The orchestrator dispatches the reviewer.
6. The reviewer approves or returns objections; objections go back to the developer.
7. The orchestrator opens the issue pull request against the phase branch.
8. When CI is green, the orchestrator squash-merges it into the phase branch with an explicit message — `gh pr merge <number> --squash --delete-branch --subject '<pull request title> (#<number>)' --body-file <file>` — whose body ends with the `Co-Authored-By` trailer only ([Git workflow](git-workflow.md#issue-pull-requests)). The issue closes.
9. The orchestrator runs the docs-keeper on the merged change and removes the issue's worktree (`docs/git-workflow.md`, Worktrees).

When the selection says `status: finished` or `status: waiting` ([work selection](#work-selection)), the orchestrator archives the phase's plan (it moves the phase's plan folder `.plan/<phase>/` to `.plan/done/<phase>/` with `git mv` and updates every reference to the old path in the repository, once, through a short-lived branch merged into the phase branch), opens the phase pull request to the phase's base branch — `master`, except for the trial — as a draft, and stops. HITL issues may still be open then. The phase pull request stays a draft until the owner switches it: the orchestrator never marks it ready, closes or reopens it, and the guard refuses those commands for a pull request whose head is `phase/*` (`docs/permissions.md`, Denied). When the phase is complete, the owner marks the pull request ready for review, which runs the paid model evals of the affected suites once on the final state (`docs/testing.md`) — the one full paid run of the phase — and merges it when they pass.

## The phase loop

A phase can run unattended:

```
harness/run-phase.sh <phase-folder>
```

- **One iteration, one issue.** The script starts Claude Code non-interactively with the orchestrator agent and the instruction to take the next ready issue of the phase through to a merged issue pull request. Every iteration starts with a clean context.
- **State lives in GitHub**, not in the script: the phase's tracking issue with its sub-issues, their labels and native blockers ([work selection](#work-selection)), open and merged pull requests, the phase branch. The script can be stopped and started again at any time and continues where it left off.
- **Usage limit.** When a run ends because the usage limit is reached, the script waits ten minutes and tries again, until the limit lifts. A wait counts neither as a failure nor as an iteration, and Ctrl+C ends it at once.
- **End.** The loop ends when the orchestrator reports the phase end (`phase_done`), which it does only after the selection said `finished` or `waiting`. The loop then asks GitHub for the open pull request from `phase/<phase>` to the base and for the work selection of the phase, and says which it is (`phaseEnd` in `harness/lib/loop.mjs`): **phase done** when the draft pull request is open and only HITL issues are left (named, to be done before the owner marks it ready), or **phase stopped: no workable issue left** when `agent-failed`, blocked (with their open blockers), unready or still eligible issues remain, the phase itself waits for another, or no phase pull request exists, listing them and the pull request or "no phase pull request". The notification says the same. Either way it writes [the phase report](#the-phase-report).
- **Before each iteration** the loop reads the phase's work selection and stops, with what to change, before any agent is started when the phase cannot be worked on: no tracking issue names the phase folder or several do, the phase waits for another phase (`phase-waits`), or it has no issues yet (`empty`). GitHub not answering is only a warning. It also checks the machine (`harness/preflight.mjs`, rules in `harness/lib/preflight.mjs`). Docker not running, Postgres not healthy or `gh` not signed in stop the loop with what to do, because every agent would otherwise fail or try to work around it. A main checkout that is not on the base branch, is behind `origin/<base>` or has uncommitted changes is only a warning, printed before the first iteration: the owner may mean it.
- **Progress.** An iteration's first line says how many of the phase's issues — the sub-issues of its tracking issue — are closed (`(3/21 issues closed)`). Every half minute the loop reads the orchestrator's transcript and prints a line when it picks an issue or hands it to another agent (`#24 feat/24-generated-api-client → reviewer`), also when it sends objections back to the developer or fixes back to the reviewer it already started; the phase report counts those as further rounds; rules in `harness/lib/progress.mjs`.
- **Cost.** Each iteration's log line ends with what the run cost and how long it took, from the orchestrator's result (`merged #22 ($4.07, 24 min): …`); subagents are included.
- **Notifications.** On Windows (WSL) the loop shows a notification, which stays until dismissed, when the steward reports a new problem or stops the loop, when it cannot start an iteration, when it waits for the usage limit for the first time in a row and when it ends — phase done, phase stopped with nothing workable, too many failures, a repeated safeguard stop, an environment stop or the iteration limit. Not on Ctrl+C: the owner is there. `harness/lib/notify.mjs` uses the toast API that ships with Windows through `powershell.exe`; elsewhere it does nothing. `--no-notify` turns them off.
- **Guards against spinning:**
  - an issue that fails once gets the label `agent-retry`; a second failure gets `agent-failed` (and loses `agent-retry`), and it is skipped from then on;
  - HITL issues are always skipped, and so is an issue with an open native blocker or with sub-issues of its own;
  - after several consecutive failed runs the script stops;
  - every run writes a log outside git.
- **Sequential.** One issue at a time. Parallel runs are a later improvement.
- **How a run ends:** the orchestrator finishes every unattended run with a structured report (merged, failed, interrupted or phase done). Interrupted means something outside the issue stopped the work on it; the worktree and branch are kept and the report names the cause:
  - `usage_limit`: the loop waits as for any limit and continues the same issue;
  - `safeguard` (a model safeguard refused or stopped an agent): the loop retries once at once; a second safeguard stop in a row on the same issue stops the loop with a notification. The loop also recognises a safeguard that ends the `claude -p` run itself (stop reason `refusal`, safety stops counted, or usage-policy wording such as "Usage Policy", "AUP" or "content filtering policy" in the error) and treats it the same way. It remembers the last safeguard only while it runs;
  - `environment` (low disk, a missing tool or credential, a guard refusal that cannot be worked around without breaking a rule): the loop stops at once and the notification names the cause.

  None of them labels the issue or counts as a failure. The loop reads the report — or recognises a usage limit or a safeguard — and decides what follows. It labels failed issues itself; the orchestrator does not change labels.

- **Options:** `--base <branch>` (default `master`; the trial uses `phase/00-overview`), `--wait-minutes`, `--max-failures`, `--max-iterations`, `--steward-minutes` (default 5, 0 turns the steward and its stops off), `--no-notify`, `--note "<text>"` (below). Logs are in `.worktrees/logs/<phase>/`.
- **A note from the owner.** `harness/run-phase.sh <phase-folder> --note "<text>"` hands the orchestrator a note written when the loop is started, for example why the last run was stopped and what an unfinished issue still needs. It adds to the orchestrator's instructions and never replaces a rule or the guard. The loop keeps no state, so the orchestrator first records a note about an issue on that issue as a comment starting with `Owner note:`, where later runs find it. The note stays while the loop only waits for the usage limit and ends with the first run that finished, merged or failed, so it is not repeated to the issues that follow (`ownerNoteSection` and `noteAfter` in `harness/lib/loop.mjs`). A comment on the issue does the same without the option; the option saves the owner that step.
- **Unattended permissions:** the loop runs in auto mode with prompts refused. Calls on the allow list run; any other call is judged by the auto-mode classifier and refused if it is held back. The deny list and the guard hook apply on top.
- **MCP servers:** the loop loads only `harness/mcp.json` (context7 for library documentation, Playwright for UI checks) with `--strict-mcp-config`, and turns off claude.ai connectors. The owner's personal servers — mail, calendar, drive — are never available to an unattended run.
- **Settings:** the loop loads only the repository's settings (`--setting-sources project,local`). The owner's `~/.claude` — plugins, global rules, personal agents and skills — does not reach an unattended run, so it behaves the same on any machine.
- **Agent memory:** developers and the reviewer have `memory: local`. Their memory lives in the main checkout under `.claude/agent-memory-local/<agent>/` (ignored by git), shared by all worktrees and runs, and is the one place in the main checkout's `.claude/` an unattended run may write. It holds verified, practical findings; `docs/` and `AGENTS.md` win over it. The orchestrator, as the main session, uses Claude Code's auto memory for the repository; subagents do not see that.
- **Temporary files:** agents put scratch files in `.tmp/` inside their worktree (ignored by git), never in `/tmp`, so parallel runs cannot collide. The local storage driver of a development API keeps its uploads there too (`.tmp/storage/` by default, see `apps/api/AGENTS.md`).
- **Foreground subagents:** the loop sets `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1`, so the orchestrator waits for each developer and reviewer instead of ending its run while they still work.

### The steward

While an iteration runs — an issue, and any paid eval run in it, is in progress exactly then — the loop runs a check of `harness/steward.mjs` every 5 minutes (`--steward-minutes`; the first check 5 minutes after the iteration starts, none between iterations, and a check that is still running when the next is due is not started twice). Each check prints one line in the loop's console — green `ok`, yellow warning, red problem, then who works on which issue, for how long, with how many calls and how much context, and how far the phase is (`[steward] ok · backend-developer on #24 · 16 min · 73 calls · context 136k · phase 3/21`) — and writes an entry with every fact to `.worktrees/logs/<phase>/steward.jsonl`. A problem that was not there at the check before also shows a notification. The steward never fixes or merges anything; it can **stop the loop**, with a reason.

1. **Facts** (`harness/steward.mjs`). From the orchestrator's and the current subagent's transcripts (found by the session id the loop gives each run), the phase's open pull requests, Postgres and the worktree slots: how long the iteration has run, how long nothing has happened, refusals of the same command repeated within 15 minutes, the agent's calls and context, failing CI, new `agent-failed` issues and worktrees of merged pull requests still present at two checks in a row. For spend and efficiency:
   - **Eval spend** against the phase ceiling: real and uncertain spend, the spend of issue runs and the remainder, from the eval ledgers (`.tmp/evals/llm-agent/ledger.json`) — the one every checkout shares in the main checkout, each run named after the worktree that made it, and the ledgers worktrees kept before it was shared — counted for the phase's own campaign against the ceiling and stops in `packages/llm-agent/evals/campaigns.json` — the file the eval runner enforces (`docs/testing.md`, Running paid evals). A worktree's ledger from before goes with the worktree, so the loop keeps every run it has seen in `.worktrees/logs/<phase>/eval-spend.json`, replaced in one step at every change; a record it cannot read is reported once and started again from the ledgers that are there (the spend of worktrees removed before that is then lost and said to be unknown). A run under way is projected at its expected cost.
   - **Paid CI eval runs** since the loop started: runs of `model-evals.yml` (`gh run list --workflow model-evals.yml`) in which an eval job actually ran — under way, or finished other than skipped. Their cost is not in the local ledgers.
   - **Usage** of the iteration's agents, from their transcripts: turns, input, output and cache-read tokens and wall time, for the orchestrator and each subagent.
   - **Review rounds** on the issue: how often the orchestrator put the reviewer to work.
   - **The machine:** the 1- and 5-minute load average, the cores, the free disk space, and the full test suites running at once, whoever started them (`pnpm test`, `pnpm ci:affected`, `pnpm test:e2e`, the stack checks, `turbo run test` and `playwright test` without a package filter).

   What cannot be measured is reported as unknown and never as zero: no ledger anywhere, a ledger or campaign file that cannot be read, a transcript without usage, GitHub not answering.

2. **Rules, no model** (`harness/lib/steward.mjs`, `harness/lib/spend.mjs`). Fixed limits turn the facts into warnings or problems: an iteration over 45 minutes is a warning and over 90 a problem; 15 minutes without activity a warning and 30 a problem; Postgres not healthy a problem; spend from 80% of the ceiling, a third review round, a load of twice the cores or more, two or more full suites at once, less than 5 GB of free disk (or a first reading below 2 GB during an iteration) and anything unknown above (other than "no ledger yet") a warning.

3. **Hard stops, no model.** These stop the loop by code, whatever a model thinks, at a check and again before every iteration starts:
   - the phase campaign's **ceiling is reached**, or the paid run under way is **projected past it**;
   - the campaign's **cumulative stop for issue runs** is reached by the issue runs of all worktrees together, or the issue run under way is projected past it. The runner refuses a run past that stop from the shared ledger too; the steward also stops for a run under way that is projected past it and for one started in another worktree after the run opened its allowance (the runner's part: `docs/testing.md`, Running paid evals);
   - an issue eval run spent more than the campaign's **per-run stop**;
   - a local run declared **`--stage phase-pr`**, which lifts both stops for issue runs: the phase pull request's run is CI's, after the owner makes the pull request ready;
   - a paid run in the worktree the loop's issue is worked on spent from **another phase's campaign**. Such a run in another checkout is another loop's or the owner's and is only put to the model;
   - an **unexpected paid CI run**: a pull request of this phase (the phase branch or an issue branch) started `model-evals.yml` and an eval job ran. The loop keeps the phase pull request a draft and issue pull requests run no paid evals, so nothing in an unattended run starts one. A run started by hand is the owner's and is only reported;
   - less than **2 GB of disk space** are free — at two checks in a row during an iteration, so a build's dip cuts no agent off, and at one reading between iterations.

   The per-run stop, the phase-pr stage and the foreign campaign are seen on runs written since the check before, so they stop the loop at the next check, not before an iteration. A ledger entry still marked `running` after 240 minutes — longer than any run can last — is what an interrupted run leaves behind: its spend counts, its projection no longer does.

   The loop ends the orchestrator's run: an interrupt to every process the run has started, then a terminate after 30 seconds and a kill after 30 more (`--stop-grace-seconds`), and it goes on only when none of them is left. Claude Code starts each command of an agent in a session and process group of its own, so the loop follows the run through the parents in the process list — the orchestrator, its agents' commands and what those started, a paid eval command among them — remembers every process it finds and looks again at every signal. Ctrl+C in the loop's terminal takes the same path; a second Ctrl+C kills at once. It logs `stopping: the steward's rules stopped the loop on #<issue>: <reason>` with the spend line, comments the same on the issue, shows a notification and exits with status 1. The worktree and branch are kept and nothing is labelled; the same command continues once the cause is resolved. Before the reason and the spend line reach the issue, the notification or that log line, the checkout's path, any path in a home folder or elsewhere on the checkout's volume, the volume's folder name on its own, the machine's name and the account the loop runs as are replaced by placeholders (`scrubPrivate` in `harness/lib/loop.mjs`; `docs/permissions.md`, Private infrastructure details).

   A reached ceiling or issue stop stops every later start of the loop too, until the owner raises it in `campaigns.json`; `--steward-minutes 0` runs the loop without the steward and its stops.

4. **A small model for efficiency.** When a rule finds something new, when a paid run was just made (locally or in CI), every 15 minutes while the same findings last, and once an hour anyway, the `steward` agent (Haiku, medium effort, no tools) gets the facts, the findings, what was paid for and the latest transcript entries. It judges what rules cannot — whether the agent repeats a failing approach or command, works outside its task or waits for nothing — and whether the work is efficient: a paid run repeated with unchanged input, a full run where a targeted check or a free `--regrade` would do, a third review round without progress, several full suites at once, a full local matrix that CI repeats anyway (`docs/testing.md`, Local checks). It can explain or add to the rules' findings but never makes them less severe, and it may stop the loop with a reason, which the loop handles like a hard stop (`the steward model stopped the loop`). A paid CI run started by hand is the owner's: the model reports it and never stops for it. While a paid run is under way its ledger entry is rewritten with every chunk, so the model is asked at every check — about every 5 minutes, one Haiku call each — for as long as the run lasts; that is the price of watching a paid run closely, and it is not counted in the eval ledger.

**The spend line.** Every iteration's log entry is followed by a spend line — `spend: expected 0.3000 USD, actual 0.2200 USD (uncertain 0.0200) in 1 paid run; 3.7800 USD of the 07-ai-service ceiling (4.00 USD) remain`, or `no paid eval run` with the remainder, or `unknown` with the reason — which is also stored in the iteration's record and the phase report. After an iteration that paid for evals the loop comments it on the issue; the eval runner prints the same line for each run (`docs/testing.md`, Running paid evals).

### The phase report

When the phase pull request opens, the loop writes `.worktrees/logs/<phase>/report.md` (`harness/phase-report.mjs`, rules in `harness/lib/phase-report.mjs`): iterations, cost and time in total and per issue, review rounds per issue, iterations that finished no issue, what is left of the phase (the work selection at that moment: progress and every open sub-issue with its reason), the eval spend (the spend line at the last iteration and of every iteration with a paid run), the steward's checks and distinct findings, the most frequent guard refusals and the agent memory files changed during the phase. When memory changed, the `retrospective` agent (Sonnet, medium effort, no tools) reads the report and those files and adds suggestions: which notes to promote into `docs/` or an `AGENTS.md`, what to fix in instructions or the harness, and which notes to drop. The owner acts on them before the next phase; nothing is changed automatically. `node harness/phase-report.mjs <phase> [--no-model]` writes the report at any time.

### Compaction

Before any compaction, automatic or `/compact`, the `PreCompact` hook (`harness/hooks/pre-compact.mjs`) tells the summary what an issue's work must keep: issue, branch and worktree, the acceptance criteria verbatim, the test-first state, unresolved errors, the reviewer's objections verbatim, decisions and what remains. Developers compact at 150 000 tokens, so this keeps a long issue on track after the summary.

The reviewer agent is the only check between issues inside a phase, so a mistake in one issue can carry into the next before the owner sees it. CI on the phase branch and the owner's review of the whole phase are the safety net.

## What the reviewer checks

- Every acceptance criterion of the issue, with the browser specs the change affects run once per review and none when it cannot change the website; the whole suite runs only in CI before the merge ([Browser tests by role](testing.md#browser-tests-by-role))
- Package boundaries and the trust boundary
- Access: every write is a private, authenticated route; the API key never reaches client-side code
- Where test-first is mandatory: the test came before the implementation
- UI: screenshots at three widths and both themes
- MCP and AI: evals exist and meet their threshold
- Documentation updated when behaviour or structure changed
- On every migration pull request: the migration follows the compatibility rule, so the previous release still runs on the new schema ([Release workflow](release-workflow.md#migration-compatibility-rule))
- No weakened checks, no hard-coded environment values, no real personal data

## Documentation upkeep

Documentation is updated in the same pull request as the change. The docs-keeper is a safety net: after a merge it compares the change with the docs and, if it finds drift, opens a small follow-up pull request.

## Human in the loop

The owner reviews every phase and is the only one who merges into `master`. Inside a phase, the orchestrator merges reviewed issue pull requests into the phase branch.

Issues are either AFK (an agent can finish them alone) or HITL (they need a decision or a design review from the owner). The loop skips HITL issues.

Agents cannot create issues. What an issue leaves for later goes into a comment on that issue, one line each starting with `Follow-up:`, and the orchestrator lists all of them in the phase pull request, where the owner decides which become issues.
