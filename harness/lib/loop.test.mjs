import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FAILED_LABEL,
  RETRY_LABEL,
  RUN_REPORT_SCHEMA,
  classifyRun,
  descendantsOf,
  decideNext,
  noteAfter,
  ownerNoteSection,
  phaseEnd,
  phaseNotStarted,
  scrubPrivate,
  spendComment,
  stewardStop,
} from "./loop.mjs";

const success = (report) =>
  JSON.stringify({
    type: "result",
    subtype: "success",
    is_error: false,
    structured_output: report,
  });

// --- classifyRun -----------------------------------------------------------

test("a structured report is read from a successful run", () => {
  const run = classifyRun({
    exitCode: 0,
    stdout: success({ outcome: "merged", issue: 12, summary: "done" }),
    stderr: "",
  });
  assert.deepEqual(run, {
    kind: "report",
    outcome: "merged",
    issue: 12,
    cause: null,
    summary: "done",
  });
});

test("the cause of an interruption is read from the report", () => {
  const run = classifyRun({
    exitCode: 0,
    stdout: success({ outcome: "interrupted", issue: 113, cause: "safeguard", summary: "" }),
    stderr: "",
  });
  assert.equal(run.cause, "safeguard");
});

test("an API error with status 429 is a usage limit", () => {
  const stdout = JSON.stringify({
    subtype: "success",
    is_error: true,
    api_error_status: 429,
    result: "",
  });
  assert.equal(classifyRun({ exitCode: 1, stdout, stderr: "" }).kind, "limit");
});

test("an overloaded API is treated like a limit", () => {
  const stdout = JSON.stringify({
    subtype: "success",
    is_error: true,
    api_error_status: 529,
    result: "",
  });
  assert.equal(classifyRun({ exitCode: 1, stdout, stderr: "" }).kind, "limit");
});

test("an error result whose text mentions the usage limit is a limit", () => {
  const stdout = JSON.stringify({
    subtype: "success",
    is_error: true,
    result: "Claude usage limit reached. Your limit will reset at 5pm.",
  });
  assert.equal(classifyRun({ exitCode: 1, stdout, stderr: "" }).kind, "limit");
});

test("a limit reported only on stderr is recognised", () => {
  const run = classifyRun({ exitCode: 1, stdout: "", stderr: "Error: rate limit exceeded" });
  assert.equal(run.kind, "limit");
});

// What Claude Code prints when the API refuses a request (stop reason "refusal").
const REFUSAL_TEXT =
  "API Error: Claude Code is unable to respond to this request, which appears to violate our Usage Policy (https://www.anthropic.com/legal/aup). Please double press esc to edit your last message or start a new session for Claude Code to assist with a different task.";

test("a run refused by a model safeguard is a safeguard, not a crash or a limit", () => {
  const stdout = JSON.stringify({
    type: "result",
    subtype: "success",
    is_error: true,
    stop_reason: "refusal",
    api_error_status: null,
    result: REFUSAL_TEXT,
  });
  assert.deepEqual(classifyRun({ exitCode: 1, stdout, stderr: "" }), { kind: "safeguard" });
});

test("a refusal stop reason alone is a safeguard", () => {
  const stdout = JSON.stringify({ subtype: "success", is_error: true, stop_reason: "refusal" });
  assert.equal(classifyRun({ exitCode: 1, stdout, stderr: "" }).kind, "safeguard");
});

test("an invalid request flagged under the usage policy is a safeguard", () => {
  const stdout = JSON.stringify({
    subtype: "success",
    is_error: true,
    api_error_status: 400,
    result:
      'API Error: 400 {"type":"error","error":{"type":"invalid_request_error","message":"Output blocked by content filtering policy"}}',
  });
  assert.equal(classifyRun({ exitCode: 1, stdout, stderr: "" }).kind, "safeguard");
});

test("an error run with safety stops counted is a safeguard", () => {
  const stdout = JSON.stringify({
    subtype: "error_during_execution",
    is_error: true,
    safety_stops: 1,
    result: "",
  });
  assert.equal(classifyRun({ exitCode: 1, stdout, stderr: "" }).kind, "safeguard");
});

test("a safeguard reported only on stderr is recognised", () => {
  assert.equal(classifyRun({ exitCode: 1, stdout: "", stderr: REFUSAL_TEXT }).kind, "safeguard");
});

test("an invalid request without policy wording stays a crash", () => {
  const stdout = JSON.stringify({
    subtype: "success",
    is_error: true,
    api_error_status: 400,
    result:
      'API Error: 400 {"type":"error","error":{"type":"invalid_request_error","message":"prompt is too long"}}',
  });
  assert.equal(classifyRun({ exitCode: 1, stdout, stderr: "" }).kind, "crash");
});

test("a successful report wins over safety stops inside the run", () => {
  const stdout = JSON.stringify({
    type: "result",
    subtype: "success",
    is_error: false,
    safety_stops: 2,
    structured_output: { outcome: "merged", issue: 5, cause: null, summary: "" },
  });
  assert.equal(classifyRun({ exitCode: 0, stdout, stderr: "" }).kind, "report");
});

test("other API errors are crashes", () => {
  const stdout = JSON.stringify({
    subtype: "success",
    is_error: true,
    api_error_status: 500,
    result: "boom",
  });
  assert.equal(classifyRun({ exitCode: 1, stdout, stderr: "" }).kind, "crash");
});

test("a run that ended without a structured report is a crash", () => {
  const stdout = JSON.stringify({ subtype: "error_max_turns", is_error: false });
  assert.equal(classifyRun({ exitCode: 0, stdout, stderr: "" }).kind, "crash");
});

test("unreadable output is a crash", () => {
  assert.equal(classifyRun({ exitCode: 2, stdout: "not json", stderr: "segfault" }).kind, "crash");
});

test("the JSON result is found on the last line after other output", () => {
  const stdout = `some banner\n${success({ outcome: "phase_done", issue: null, summary: "" })}`;
  assert.equal(classifyRun({ exitCode: 0, stdout, stderr: "" }).outcome, "phase_done");
});

// --- decideNext ------------------------------------------------------------

const report = (outcome, issue = 7, cause = null) => ({
  kind: "report",
  outcome,
  issue,
  cause,
  summary: "",
});

test("a merged issue continues and resets the failure count", () => {
  assert.deepEqual(decideNext({ run: report("merged"), consecutiveFailures: 2 }), {
    next: "continue",
    label: null,
    consecutiveFailures: 0,
    lastSafeguard: null,
    reason: null,
  });
});

test("a usage limit waits and does not count as a failure", () => {
  assert.deepEqual(decideNext({ run: { kind: "limit" }, consecutiveFailures: 1 }), {
    next: "wait",
    label: null,
    consecutiveFailures: 1,
    lastSafeguard: null,
    reason: "usage_limit",
  });
});

test("an issue interrupted by the usage limit waits, without a label or a failure", () => {
  for (const cause of ["usage_limit", null]) {
    assert.deepEqual(
      decideNext({
        run: report("interrupted", 29, cause),
        consecutiveFailures: 1,
        issueLabels: ["agent-retry"],
      }),
      {
        next: "wait",
        label: null,
        consecutiveFailures: 1,
        lastSafeguard: null,
        reason: "usage_limit",
      },
    );
  }
});

test("the orchestrator may report an interruption with its cause", () => {
  assert.ok(RUN_REPORT_SCHEMA.properties.outcome.enum.includes("interrupted"));
  assert.match(RUN_REPORT_SCHEMA.properties.outcome.description, /interrupted: /);
  assert.ok(RUN_REPORT_SCHEMA.required.includes("cause"));
  assert.deepEqual(RUN_REPORT_SCHEMA.properties.cause.enum, [
    "usage_limit",
    "safeguard",
    "environment",
    null,
  ]);
  for (const cause of ["usage_limit", "safeguard", "environment"]) {
    assert.match(RUN_REPORT_SCHEMA.properties.cause.description, new RegExp(`${cause}: `));
  }
});

test("a safeguard stop is retried once at once, without a label or a failure", () => {
  for (const run of [report("interrupted", 113, "safeguard"), { kind: "safeguard" }]) {
    const decision = decideNext({ run, consecutiveFailures: 1, lastSafeguard: null });
    assert.equal(decision.next, "continue");
    assert.equal(decision.label, null);
    assert.equal(decision.consecutiveFailures, 1);
    assert.equal(decision.reason, "safeguard");
    assert.deepEqual(decision.lastSafeguard, { issue: run.issue ?? null });
  }
});

test("a second safeguard stop on the same issue stops the loop", () => {
  const decision = decideNext({
    run: report("interrupted", 113, "safeguard"),
    consecutiveFailures: 0,
    lastSafeguard: { issue: 113 },
    issueLabels: [],
  });
  assert.deepEqual(decision, {
    next: "stop",
    label: null,
    consecutiveFailures: 0,
    lastSafeguard: { issue: 113 },
    reason: "safeguard_repeated",
  });
});

test("a second safeguard stop whose issue is unknown counts as the same issue", () => {
  const first = decideNext({ run: { kind: "safeguard" }, consecutiveFailures: 0 });
  const second = decideNext({
    run: report("interrupted", 113, "safeguard"),
    consecutiveFailures: 0,
    lastSafeguard: first.lastSafeguard,
  });
  assert.equal(second.next, "stop");
});

test("a safeguard stop on another issue is a first one again", () => {
  const decision = decideNext({
    run: report("interrupted", 114, "safeguard"),
    consecutiveFailures: 0,
    lastSafeguard: { issue: 113 },
  });
  assert.equal(decision.next, "continue");
  assert.deepEqual(decision.lastSafeguard, { issue: 114 });
});

test("the safeguard memory survives a usage-limit wait and ends with any other run", () => {
  const lastSafeguard = { issue: 113 };
  assert.deepEqual(
    decideNext({ run: { kind: "limit" }, consecutiveFailures: 0, lastSafeguard }).lastSafeguard,
    lastSafeguard,
  );
  assert.equal(
    decideNext({ run: report("merged"), consecutiveFailures: 0, lastSafeguard }).lastSafeguard,
    null,
  );
  assert.equal(
    decideNext({ run: report("failed"), consecutiveFailures: 0, lastSafeguard }).lastSafeguard,
    null,
  );
});

test("an environment stop stops the loop at once, without a label or a failure", () => {
  assert.deepEqual(
    decideNext({
      run: report("interrupted", 40, "environment"),
      consecutiveFailures: 1,
      issueLabels: ["agent-retry"],
    }),
    {
      next: "stop",
      label: null,
      consecutiveFailures: 1,
      lastSafeguard: null,
      reason: "environment",
    },
  );
});

test("no ready issue left ends the loop", () => {
  assert.equal(
    decideNext({ run: report("phase_done", null), consecutiveFailures: 0 }).next,
    "done",
  );
});

test("the first failure of an issue marks it for one retry", () => {
  const decision = decideNext({ run: report("failed"), consecutiveFailures: 0, issueLabels: [] });
  assert.deepEqual(decision, {
    next: "continue",
    label: RETRY_LABEL,
    consecutiveFailures: 1,
    lastSafeguard: null,
    reason: null,
  });
});

test("the second failure of the same issue marks it as failed", () => {
  const decision = decideNext({
    run: report("failed"),
    consecutiveFailures: 1,
    issueLabels: ["ready-for-agent", RETRY_LABEL],
  });
  assert.equal(decision.label, FAILED_LABEL);
  assert.equal(decision.next, "continue");
});

test("consecutive failures stop the loop at the limit", () => {
  const decision = decideNext({
    run: report("failed"),
    consecutiveFailures: 2,
    maxConsecutiveFailures: 3,
  });
  assert.equal(decision.next, "stop");
  assert.equal(decision.consecutiveFailures, 3);
  assert.equal(decision.reason, "failures");
});

test("crashes count towards the stop and label nothing", () => {
  const first = decideNext({ run: { kind: "crash", detail: "" }, consecutiveFailures: 0 });
  assert.deepEqual(first, {
    next: "continue",
    label: null,
    consecutiveFailures: 1,
    lastSafeguard: null,
    reason: null,
  });
  const third = decideNext({ run: { kind: "crash", detail: "" }, consecutiveFailures: 2 });
  assert.equal(third.next, "stop");
});

test("without an owner note the prompt gets no section", () => {
  assert.equal(ownerNoteSection(undefined), "");
  assert.equal(ownerNoteSection(null), "");
  assert.equal(ownerNoteSection("  \n "), "");
});

test("an owner note is passed on verbatim, marked as the owner's and to be recorded on its issue", () => {
  const section = ownerNoteSection("  I stopped #42: move the modules to src/modules.  ");
  assert.match(section, /I stopped #42: move the modules to src\/modules\./);
  assert.match(section, /owner/i);
  assert.match(section, /Owner note:/);
  // It adds to the instructions; it must not read as permission to skip the rules.
  assert.match(section, /does not override/);
  assert.ok(section.startsWith("\n"), "the section is appended to the prompt on its own lines");
});

test("the owner note stays while the loop waits for the usage limit and ends with the first finished run", () => {
  const note = "redo #42";
  assert.equal(noteAfter(note, "wait"), note);
  assert.equal(noteAfter(note, "continue"), null);
  assert.equal(noteAfter(note, "done"), null);
  assert.equal(noteAfter(note, "stop"), null);
  assert.equal(noteAfter(null, "wait"), null);
});

// --- phaseEnd ---------------------------------------------------------------

// What the work selection (lib/selection.mjs) says of the phase: its open sub-issues by kind.
const open = (number, kind, openBlockers = []) => ({
  number,
  title: `Issue ${number}`,
  kind,
  openBlockers,
});
const work = (issues, phaseBlockers = []) => ({
  status: issues.some((issue) => issue.kind === "eligible") ? "next" : "waiting",
  open: issues,
  phaseBlockers,
});

test("a phase whose pull request is open and only HITL issues remain is done", () => {
  const end = phaseEnd({
    pullRequest: { number: 240 },
    work: work([open(51, "hitl")]),
  });
  assert.equal(end.status, "done");
  assert.match(
    end.log[0],
    /^phase done: draft pull request #240 is open; mark it ready for review when the phase is complete/,
  );
  assert.ok(end.log.some((line) => /HITL.*#51/.test(line)));
  assert.match(end.alert.join(" "), /phase done/);
  assert.match(end.alert.join(" "), /#240/);
});

test("a done phase without open issues lists nothing more", () => {
  const end = phaseEnd({ pullRequest: { number: 240 }, work: work([]) });
  assert.equal(end.status, "done");
  assert.equal(end.log.length, 1);
});

test("a phase without a pull request has stopped and says so", () => {
  const end = phaseEnd({
    pullRequest: null,
    work: work([
      open(222, "failed"),
      open(223, "blocked", [900, 901]),
      open(224, "hitl", [223]),
      open(225, "not-ready"),
      open(226, "parent"),
    ]),
  });
  assert.equal(end.status, "stopped");
  assert.equal(end.log[0], "phase stopped: no workable issue left");
  const text = end.log.join("\n");
  assert.match(text, /agent-failed: #222/);
  assert.match(text, /blocked: #223 \(by #900, #901\)/);
  assert.match(text, /not ready-for-agent: #225/);
  assert.match(text, /has sub-issues of its own: #226/);
  assert.match(text, /HITL: #224/);
  assert.match(text, /no phase pull request/);
  assert.doesNotMatch(text, /mark it ready/);
  assert.match(end.alert.join(" "), /phase stopped/);
  assert.match(end.alert.join(" "), /no phase pull request/);
});

test("failed or blocked issues make a phase with a pull request read as stopped", () => {
  const end = phaseEnd({
    pullRequest: { number: 240 },
    work: work([open(222, "failed"), open(224, "hitl")]),
  });
  assert.equal(end.status, "stopped");
  const text = end.log.join("\n");
  assert.match(text, /draft pull request #240 is open/);
  assert.match(text, /agent-failed: #222/);
  assert.doesNotMatch(text, /mark it ready/);
});

test("an issue an agent could still take makes a reported phase end read as stopped", () => {
  const end = phaseEnd({ pullRequest: { number: 240 }, work: work([open(210, "eligible")]) });
  assert.equal(end.status, "stopped");
  assert.match(end.log.join("\n"), /still eligible: #210/);
});

test("a phase that waits for another phase says which", () => {
  const end = phaseEnd({
    pullRequest: null,
    work: work([open(1, "eligible")], [{ number: 414, title: "Phase 07" }]),
  });
  assert.equal(end.status, "stopped");
  assert.match(end.log.join("\n"), /the phase waits for #414/);
});

test("a pull request gh could not look up is not reported as open or missing", () => {
  const end = phaseEnd({ pullRequest: undefined, work: work([]) });
  assert.equal(end.status, "stopped");
  const text = end.log.join("\n");
  assert.match(text, /could not check/);
  assert.doesNotMatch(text, /no phase pull request|is open/);
});

test("issues GitHub could not be asked for are said to be unknown", () => {
  const end = phaseEnd({ pullRequest: { number: 240 }, work: null });
  assert.equal(end.status, "done");
  assert.match(end.log.join("\n"), /could not read the phase's issues/);
});

// --- phaseNotStarted (review of #423) ---------------------------------------------------

const selection = (status, extra = {}) => ({
  phase: "08-mcp-public",
  tracking: { number: 418, title: "Phase 08" },
  status,
  phaseBlockers: [],
  phaseCycle: null,
  ...extra,
});

test("a phase with a next issue, a finished one and one waiting on its issues get an iteration", () => {
  for (const status of ["next", "finished", "waiting"]) {
    assert.equal(phaseNotStarted(selection(status)), null, status);
  }
  assert.equal(phaseNotStarted(null), null, "an unread selection stops nothing by itself");
});

test("a phase that waits for another phase is not started, and the phases are named", () => {
  const why = phaseNotStarted(
    selection("phase-waits", {
      phaseBlockers: [{ number: 414, title: "Phase 07", folder: "07-ai-service" }],
    }),
  );
  assert.match(why, /phase 08-mcp-public waits for #414 \(07-ai-service\)/);
  assert.match(why, /#418/);
});

test("a cycle between phases is said when the phase is refused", () => {
  const why = phaseNotStarted(
    selection("phase-waits", {
      phaseBlockers: [{ number: 414, title: "Phase 07", folder: "07-ai-service" }],
      phaseCycle: [418, 414],
    }),
  );
  assert.match(why, /cycle \(#418 → #414 → #418\)/);
});

test("a phase without issues is not started", () => {
  assert.match(phaseNotStarted(selection("empty")), /has no issues yet/);
});

// --- a stop by the steward (issue #371) ---------------------------------------------

test("a hard stop by the steward says what stopped the loop and what was spent", () => {
  const message = stewardStop({
    stop: {
      by: "rules",
      code: "ceiling",
      reason: "the 4.00 USD ceiling of the 07-ai-service eval campaign is reached",
    },
    issue: 301,
    spend: "spend: no paid eval run; 0.0000 USD of the 07-ai-service ceiling (4.00 USD) remain",
  });
  assert.match(
    message.log,
    /^stopping: the steward's rules stopped the loop on #301: the 4\.00 USD ceiling/,
  );
  assert.deepEqual(message.alert, [
    "the steward stopped the loop on #301",
    "the 4.00 USD ceiling of the 07-ai-service eval campaign is reached",
  ]);
  assert.match(message.comment, /^Loop note: the steward's rules stopped the phase loop/);
  assert.match(
    message.comment,
    /the 4\.00 USD ceiling of the 07-ai-service eval campaign is reached/,
  );
  assert.match(message.comment, /spend: no paid eval run; 0\.0000 USD/);
  assert.match(message.comment, /worktree and branch are kept/);
});

test("a stop by the steward model is named as its judgement", () => {
  const message = stewardStop({
    stop: {
      by: "model",
      code: "efficiency",
      reason: "the same paid run was repeated without a changed input",
    },
    issue: null,
    spend: null,
  });
  assert.match(message.log, /^stopping: the steward model stopped the loop: the same paid run/);
  assert.equal(message.alert[0], "the steward stopped the loop");
  assert.doesNotMatch(message.comment, /spend:/);
});

test("a paid run of an iteration is noted on its issue with the spend line", () => {
  const line =
    "spend: expected 0.3000 USD, actual 0.2200 USD (uncertain 0.0200) in 1 paid run; 3.7800 USD of the 07-ai-service ceiling (4.00 USD) remain";
  assert.equal(
    spendComment({ line, paid: true, iteration: 4 }),
    `Loop note: paid eval spend of iteration 4.\n\n${line}`,
  );
  assert.equal(spendComment({ line, paid: false, iteration: 4 }), null);
});

// --- private paths in public text (issue #384, item 5) -------------------------------

const PRIVATE = {
  mainRoot: "/srv/volume-17/sites/checkout",
  home: "/home/someone",
  host: "box-17",
};

test("checkout and home paths are replaced before text becomes public", () => {
  const scrubbed = scrubPrivate(
    "the agent ran /srv/volume-17/sites/checkout/.worktrees/feat-1-x/packages/a/run.py twice, " +
      "read /home/someone/.claude/projects/-srv-volume-17-sites-checkout/abc.jsonl, " +
      "wrote /srv/volume-17/other/place.txt and ~/notes.txt on box-17 (cd /srv/volume-17/sites/checkout && pnpm test)",
    PRIVATE,
  );
  assert.equal(
    scrubbed,
    "the agent ran <checkout>/.worktrees/feat-1-x/packages/a/run.py twice, " +
      "read <home path>, " +
      "wrote <private path> and <home path> on <host> (cd <checkout> && pnpm test)",
  );
  for (const secret of ["/srv", "volume-17", "someone", "box-17", "sites"]) {
    assert.ok(!scrubbed.includes(secret), secret);
  }
});

test("home folders of other users and the encoded checkout path are replaced too", () => {
  const text =
    "see /home/other/x.log, /Users/pat/Library/a b, /root/.ssh/id and -srv-volume-17-sites-checkout";
  assert.equal(
    scrubPrivate(text, PRIVATE),
    "see <home path>, <home path> b, <home path> and <checkout>",
  );
});

test("text without private paths is left as it is", () => {
  const line =
    "spend: expected 0.3000 USD, actual 0.2200 USD (uncertain 0.0200) in 1 paid run; 3.7800 USD of the 07-ai-service ceiling (4.00 USD) remain";
  assert.equal(scrubPrivate(line, PRIVATE), line);
  assert.equal(
    scrubPrivate("run r9 in feat-1-x repeated packages/llm-agent/evals/run.py", PRIVATE),
    "run r9 in feat-1-x repeated packages/llm-agent/evals/run.py",
  );
  assert.equal(scrubPrivate("", PRIVATE), "");
});

test("a stop by the steward model carries no private path into the issue, the alert or the log", () => {
  const message = stewardStop({
    stop: {
      by: "model",
      code: "efficiency",
      reason:
        "the agent repeated /srv/volume-17/sites/checkout/.worktrees/feat-1-x/run.sh from /home/someone/tmp on box-17",
    },
    issue: 301,
    spend: "spend: unknown (the eval ledger of /srv/volume-17/sites/checkout cannot be read)",
    private: PRIVATE,
  });
  for (const text of [message.log, message.comment, ...message.alert]) {
    for (const secret of ["/srv", "volume-17", "someone", "box-17"]) {
      assert.ok(!text.includes(secret), `${secret} in: ${text}`);
    }
  }
  assert.match(message.comment, /<checkout>\/\.worktrees\/feat-1-x\/run\.sh/);
  assert.match(message.comment, /spend: unknown \(the eval ledger of <checkout> cannot be read\)/);
});

test("the spend comment carries no private path", () => {
  const comment = spendComment({
    line: "spend: unknown (the eval ledger of /srv/volume-17/sites/checkout/.worktrees/x cannot be read)",
    paid: true,
    iteration: 2,
    private: PRIVATE,
  });
  assert.ok(!comment.includes("volume-17"));
  assert.match(comment, /<checkout>\/\.worktrees\/x/);
});

// --- everything a run started (review round 1 of #392, item 4) -----------------------

test("the descendants of a run are found through the parent of each process", () => {
  const processes = [
    { pid: 1, ppid: 0, pgid: 1 },
    { pid: 100, ppid: 1, pgid: 100 }, // the loop
    { pid: 200, ppid: 100, pgid: 200 }, // the orchestrator
    { pid: 210, ppid: 200, pgid: 200 }, // a helper in its group
    { pid: 300, ppid: 200, pgid: 300 }, // a command in its own session
    { pid: 310, ppid: 300, pgid: 300 }, // what that command started
    { pid: 320, ppid: 310, pgid: 320 }, // and a session of its own below that
    { pid: 400, ppid: 100, pgid: 100 }, // the loop's own helper
    { pid: 500, ppid: 1, pgid: 500 }, // someone else's
  ];
  assert.deepEqual(
    descendantsOf(processes, 200).map((process) => process.pid),
    [210, 300, 310, 320],
  );
  assert.deepEqual(descendantsOf(processes, 320), []);
  assert.deepEqual(descendantsOf(processes, 999), []);
  // A process list that names a process as its own ancestor does not hang the walk.
  const looped = [
    { pid: 2, ppid: 3, pgid: 2 },
    { pid: 3, ppid: 2, pgid: 3 },
  ];
  assert.deepEqual(
    descendantsOf(looped, 2).map((process) => process.pid),
    [3],
  );
});

test("the machine's account name and the volume's bare folder name are replaced too", () => {
  const hidden = { ...PRIVATE, user: "someone" };
  const scrubbed = scrubPrivate(
    "someone's run on volume-17 wrote logs under srv/volume-17/x as someone (uid someone)",
    hidden,
  );
  assert.equal(
    scrubbed,
    "<user>'s run on <volume> wrote logs under srv/<volume>/x as <user> (uid <user>)",
  );
  // Only whole names: a word that contains them is left as it is.
  assert.equal(
    scrubPrivate("someoneelse and volume-170 and the-someone", hidden),
    "someoneelse and volume-170 and the-someone",
  );
});
