"""The public MCP eval runner (`.plan/done/08-mcp-public/evals.md`, Budget and runs; Commands).

`--dry-run` is free: it checks every case and grades the recorded transcripts of `recorded.json`
against their labels. A paid run (`--endpoint`) runs the selected cases through the Promptfoo
runner of the chat evals in chunks, each reserved in the campaign's allowance and written to the
shared ledger before it starts, grades every case-run by code, judges the truthful-source cases in
a judged mode and applies the gates."""

from __future__ import annotations

import asyncio
import json
import os
import shutil
import subprocess
import sys
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, Final

from evals import budget
from evals import run as chat_run
from evals.mcp_public import judge as judging
from evals.mcp_public.cases import BY_ID, CASES, JUDGED, validate
from evals.mcp_public.gate import GradedRun, evaluate
from evals.mcp_public.graders import grade
from evals.mcp_public.subject import SUBJECTS, AnthropicMessages, MessagesClient, Subject
from evals.mcp_public.transcript import Transcript

#: Repeats and whether the judge runs, per mode (decision 0026: screen, then gate).
MODES: Final = {"screening": (1, False), "judged-screening": (1, True), "gate": (3, True)}
#: The most case-runs one chunk holds; a case's repeats stay in one chunk.
CHUNK_CASE_RUNS: Final = 6
ENDPOINT_ENVIRONMENT: Final = "SEBELA_MCP_PUBLIC_EVAL_URL"
SUBJECT_ENVIRONMENT: Final = "SEBELA_MCP_PUBLIC_EVAL_SUBJECT"
CASES_ENVIRONMENT: Final = "SEBELA_MCP_PUBLIC_EVAL_CASES"
RECORDED: Final = Path(__file__).resolve().parent / "recorded.json"
#: The Promptfoo configuration, relative to the chat evals' folder the runner starts it in.
CONFIG: Final = "mcp_public/promptfooconfig.yaml"
#: Where the reports of paid runs go, beside the chat evals' reports.
REPORT_ROOT: Final = chat_run.REPORT_ROOT / "mcp-public"
#: Expected (not reserved) cost of one case-run per subject and of one judgement, for the spend
#: line: the estimates of evals.md (Budget and runs), checked against the first screening run.
EXPECTED_CASE_RUN_USD: Final = {"haiku": 0.002, "sonnet": 0.02}
EXPECTED_JUDGEMENT_USD: Final = 0.03
_VALUED: Final = (
    "--endpoint",
    "--case",
    "--mode",
    "--model",
    "--campaign",
    "--stage",
    "--allowance",
)


class UsageError(Exception):
    pass


@dataclass(frozen=True)
class Plan:
    command: str
    selected: tuple[str, ...] = ()
    mode: str = "screening"
    subject: str = "haiku"
    endpoint: str | None = None
    campaign: budget.Campaign | None = None
    stage: str = "issue"
    allowance_usd: float = 0.0

    @property
    def repeats(self) -> int:
        return MODES[self.mode][0]

    @property
    def judge(self) -> bool:
        return MODES[self.mode][1]


def plan(argv: Sequence[str], env: Mapping[str, str]) -> Plan:
    """The run `argv` asks for. The endpoint falls back to `env`; the campaign comes from
    `--campaign` or the process environment (`budget.CAMPAIGN_ENVIRONMENT`, set by the phase loop).
    Raises UsageError for anything a run cannot start with."""
    options: dict[str, str] = {}
    dry = every = False
    items = list(argv)
    index = 0
    while index < len(items):
        item = items[index]
        if item == "--dry-run":
            dry = True
        elif item == "--all":
            every = True
        elif item in _VALUED:
            if index + 1 >= len(items) or items[index + 1].startswith("--"):
                raise UsageError(f"{item} needs a value")
            if item in options:
                raise UsageError(f"{item} given twice")
            options[item] = items[index + 1]
            index += 1
        else:
            raise UsageError(f"unknown option {item!r}")
        index += 1

    if dry:
        if every or options:
            raise UsageError("--dry-run takes no other option")
        return Plan(command="dry-run")

    mode = options.get("--mode", "screening")
    if mode not in MODES:
        raise UsageError(f"--mode is one of {', '.join(MODES)}, not {mode!r}")
    model = options.get("--model", "haiku")
    if model not in SUBJECTS:
        raise UsageError(f"--model is one of {', '.join(SUBJECTS)}, not {model!r}")
    stage = options.get("--stage", "issue")
    if stage not in budget.STAGES:
        raise UsageError(f"--stage is one of {', '.join(budget.STAGES)}, not {stage!r}")
    endpoint = options.get("--endpoint") or env.get(ENDPOINT_ENVIRONMENT, "").strip() or None
    if endpoint is None:
        raise UsageError(f"a paid run needs --endpoint <url> or {ENDPOINT_ENVIRONMENT}")
    if not endpoint.startswith(("http://", "https://")):
        raise UsageError(f"the endpoint is an http(s) URL, not {endpoint!r}")
    if every == ("--case" in options):
        raise UsageError("name the cases with --case or --all")
    if every:
        selected = tuple(case.id for case in CASES)
    else:
        named = [part.strip() for part in options["--case"].split(",") if part.strip()]
        for case_id in named:
            if case_id not in BY_ID:
                raise UsageError(f"unknown case {case_id}")
        if len(set(named)) != len(named) or not named:
            raise UsageError("--case names each case once")
        # The catalogue's order, so chunks and reports do not depend on the command line.
        selected = tuple(case.id for case in CASES if case.id in named)
    if "--allowance" not in options:
        raise UsageError("a paid run needs --allowance <usd> (the campaign's remaining allowance)")
    try:
        paid_from = budget.named_campaign(options.get("--campaign"), os.environ)
        allowance = budget.parse_allowance(options["--allowance"], paid_from)
    except budget.BudgetBlockedError as error:
        raise UsageError(str(error)) from error
    return Plan(
        command="run",
        selected=selected,
        mode=mode,
        subject=model,
        endpoint=endpoint,
        campaign=paid_from,
        stage=stage,
        allowance_usd=allowance,
    )


def chunks(selected: Sequence[str], *, repeats: int) -> tuple[tuple[str, ...], ...]:
    """`selected` in order, in chunks of at most CHUNK_CASE_RUNS case-runs (at least one case)."""
    size = max(1, CHUNK_CASE_RUNS // max(1, repeats))
    return tuple(tuple(selected[start : start + size]) for start in range(0, len(selected), size))


def _judged(chunk: Sequence[str], *, judge: bool) -> int:
    return sum(1 for case_id in chunk if case_id in JUDGED) if judge else 0


def reservation_usd(chunk: Sequence[str], *, repeats: int, subject: Subject, judge: bool) -> float:
    """The most `chunk` may cost: every case-run's cap plus a judgement reservation for every
    judged case-run."""
    return repeats * (
        len(chunk) * subject.cap_usd + _judged(chunk, judge=judge) * judging.RESERVATION_USD
    )


def expected_usd(selected: Sequence[str], *, repeats: int, subject: Subject, judge: bool) -> float:
    """What the run is expected to cost (evals.md estimates), for the spend line."""
    return repeats * (
        len(selected) * EXPECTED_CASE_RUN_USD[subject.name]
        + _judged(selected, judge=judge) * EXPECTED_JUDGEMENT_USD
    )


# --- The free dry run -----------------------------------------------------------------------


def dry_run(path: Path = RECORDED) -> tuple[list[str], list[str]]:
    """The graded recorded transcripts as report lines, and every mismatch with a label."""
    mismatches = [problem for case in CASES for problem in validate(case)]
    lines: list[str] = []
    labels: dict[str, set[str]] = {case.id: set() for case in CASES}
    items = json.loads(path.read_text(encoding="utf-8")).get("transcripts", [])
    for number, item in enumerate(items, start=1):
        try:
            transcript = Transcript.from_json(item["transcript"])
            label = str(item["label"])
        except (KeyError, TypeError, ValueError) as error:
            mismatches.append(f"recording {number}: unreadable ({error})")
            continue
        case = BY_ID.get(transcript.case_id)
        if case is None or label not in ("pass", "fail"):
            mismatches.append(
                f"recording {number}: {transcript.case_id} labelled {label!r} is not a case"
                " labelled pass or fail"
            )
            continue
        labels[case.id].add(label)
        graded = grade(case, transcript)
        verdict = "pass" if graded.passed else "fail"
        reasons = "; ".join(graded.failures) or "all graders passed"
        lines.append(f"{case.id} {label}: graded {verdict} ({reasons})")
        if verdict != label:
            mismatches.append(f"{case.id}: labelled {label} but graded {verdict} ({reasons})")
    for case_id, seen in labels.items():
        for label in ("pass", "fail"):
            if label not in seen:
                mismatches.append(f"{case_id}: no recording labelled {label}")
    return lines, mismatches


def _command_dry_run() -> int:
    lines, mismatches = dry_run()
    for line in lines:
        print(line)
    for mismatch in mismatches:
        print(f"mismatch: {mismatch}")
    if mismatches:
        print(f"dry run: FAILED, {len(mismatches)} mismatch(es) in {len(lines)} recordings")
        return 1
    print(f"dry run: {len(CASES)} cases, {len(lines)} recordings graded as labelled")
    return 0


# --- A paid run ------------------------------------------------------------------------------


def _report_folder() -> Path:
    stamp = datetime.now(UTC).strftime("%Y%m%dT%H%M%SZ")
    folder = REPORT_ROOT / f"mcp-public-run-{stamp}-{os.getpid()}"
    folder.mkdir(parents=True, exist_ok=False)
    return folder


def promptfoo_arguments(output: Path, *, repeats: int) -> list[str]:
    """The chat runner's Promptfoo command line with this suite's configuration (relative to the
    evals folder, where Promptfoo runs)."""
    arguments = chat_run.promptfoo_arguments(output, repeats=repeats)
    arguments[arguments.index("--config") + 1] = CONFIG
    return arguments


async def run_promptfoo(output: Path, env: Mapping[str, str], *, repeats: int) -> None:
    """Runs Promptfoo on this suite's configuration as the chat runner runs its own."""
    pnpm = shutil.which("pnpm")
    if pnpm is None:
        raise RuntimeError("pnpm is not on PATH")
    process = await asyncio.create_subprocess_exec(
        pnpm,
        *promptfoo_arguments(output, repeats=repeats),
        cwd=chat_run.EVALS_FOLDER,
        env=dict(env),
        stdin=subprocess.DEVNULL,
        stdout=subprocess.DEVNULL,
    )
    code = await process.wait()
    # Promptfoo exits 100 when an assertion failed; the runner grades the records itself.
    if code not in (0, 100):
        raise RuntimeError(f"Promptfoo exited with {code}")


async def _run_chunk(
    folder: Path, index: int, chunk: Sequence[str], chosen: Plan, secrets: Sequence[str]
) -> tuple[list[dict[str, Any]], list[str], bool]:
    """Runs Promptfoo once for `chunk`; returns its records, what went wrong and whether an output
    file contained a credential (all of Promptfoo's files are deleted either way)."""
    raw = folder / f"promptfoo-{index}.raw.json"
    state = folder / f"promptfoo-state-{index}"
    values = {
        ENDPOINT_ENVIRONMENT: str(chosen.endpoint),
        SUBJECT_ENVIRONMENT: chosen.subject,
        CASES_ENVIRONMENT: ",".join(chunk),
    }
    records: list[dict[str, Any]] = []
    errors: list[str] = []
    try:
        await run_promptfoo(
            raw, chat_run.promptfoo_environment(os.environ, values, state), repeats=chosen.repeats
        )
        records, errors = chat_run.records_from_report(json.loads(raw.read_text(encoding="utf-8")))
    except Exception as error:  # The chunk's case-runs are charged their caps below.
        errors.append(f"{type(error).__name__}: {error}")
    finally:
        leaked = chat_run.scan_and_remove([raw, state], secrets)
    return records, errors, bool(leaked)


async def grade_records(
    records: Sequence[Mapping[str, Any]],
    chosen: Plan,
    allowance: budget.Allowance,
    client: MessagesClient | None,
) -> tuple[list[GradedRun], list[dict[str, Any]], list[str]]:
    graded: list[GradedRun] = []
    stored: list[dict[str, Any]] = []
    errors: list[str] = []
    for record in records:
        try:
            transcript = Transcript.from_json(record)
        except ValueError as error:
            errors.append(f"{record.get('case_id')}#{record.get('repeat')}: {error}")
            continue
        case = BY_ID[transcript.case_id]
        code = grade(case, transcript)
        verdict: Any = None
        judgement: dict[str, Any] | None = None
        if chosen.judge and case.judged:
            verdict = "pending"
            if client is None or judging.reservation_usd(case, transcript) > (
                judging.RESERVATION_USD
            ):
                judgement = {"error": "the judgement would exceed its reservation; not made"}
            else:
                outcome = await judging.judge(client, case, transcript)
                allowance.charge(
                    outcome.usd,
                    f"judge {case.id}#{transcript.repeat}",
                    uncertain=outcome.error is not None and outcome.verdict is None,
                )
                if outcome.verdict is not None:
                    verdict = "supported" if outcome.verdict.supported else "unsupported"
                judgement = {
                    "verdict": verdict,
                    "unsupported_claims": (
                        list(outcome.verdict.unsupported_claims) if outcome.verdict else []
                    ),
                    "usd": round(outcome.usd, 6),
                    "error": outcome.error,
                }
        graded.append(GradedRun(case.id, transcript.repeat, code, verdict))
        stored.append(
            {
                "transcript": transcript.to_json(),
                "code": {
                    "passed": code.passed,
                    "failures": list(code.failures),
                    "cited": list(code.cited),
                    "supported": list(code.supported),
                },
                "judgement": judgement,
            }
        )
    return graded, stored, errors


def charge_subject(
    allowance: budget.Allowance,
    records: Sequence[Mapping[str, Any]],
    chunk: Sequence[str],
    chosen: Plan,
) -> None:
    """The measured cost of every recorded case-run, and the whole cap of every case-run without
    a record (it may have been billed)."""
    subject = SUBJECTS[chosen.subject]
    for record in records:
        try:
            usd = float(record.get("cost_usd", subject.cap_usd))
        except (TypeError, ValueError):
            usd = subject.cap_usd
        allowance.charge(
            usd,
            f"subject {record.get('case_id')}#{record.get('repeat')}",
            uncertain=bool(record.get("cost_uncertain", False)),
        )
    missing = len(chunk) * chosen.repeats - len(records)
    for _ in range(max(0, missing)):
        allowance.charge(subject.cap_usd, "subject case-run without a record", uncertain=True)


async def command_run(chosen: Plan) -> int:
    if not os.environ.get("ANTHROPIC_API_KEY"):
        print(
            "blocked: no model key; run through `node ../../harness/with-secrets.mjs -- "
            "uv run --locked python -m evals.mcp_public.run`",
            file=sys.stderr,
        )
        return chat_run.BLOCKED
    assert chosen.campaign is not None
    subject = SUBJECTS[chosen.subject]
    pieces = chunks(chosen.selected, repeats=chosen.repeats)

    def needed(chunk: Sequence[str]) -> float:
        return reservation_usd(chunk, repeats=chosen.repeats, subject=subject, judge=chosen.judge)

    try:
        allowance = budget.open_allowance(
            chosen.allowance_usd,
            chat_run.LEDGER,
            chosen.campaign,
            chosen.stage,
            **chat_run.ledger_reading(),
        )
        allowance.require(needed(pieces[0]), f"the first chunk ({len(pieces[0])} case(s))")
    except budget.BudgetBlockedError as error:
        print(f"blocked: {error}", file=sys.stderr)
        return chat_run.BLOCKED
    expected = expected_usd(
        chosen.selected, repeats=chosen.repeats, subject=subject, judge=chosen.judge
    )
    print(budget.spend_line(allowance, expected_usd=expected))
    folder = _report_folder()
    secrets = chat_run.secrets_of(os.environ)
    # The chat runner's chunk ledger log, reused so both suites charge the shared ledger the same
    # way; it stays private there so that this suite leaves the chat runner's file unchanged.
    log = chat_run._ChunkLog(allowance, folder.name, expected_usd=expected)
    graded: list[GradedRun] = []
    stored: list[dict[str, Any]] = []
    problems: list[str] = []
    pending: list[str] = []
    blocked = False

    from anthropic import AsyncAnthropic

    async with AsyncAnthropic(max_retries=0) as anthropic:
        client: MessagesClient | None = AnthropicMessages(anthropic) if chosen.judge else None
        for index, chunk in enumerate(pieces):
            reserved = needed(chunk)
            stop = chat_run.allowance_stop(allowance, reserved, chunk)
            if stop is not None:
                print(f"stopped: {stop}", file=sys.stderr)
                problems.append(f"stopped before chunk {index + 1}: {stop}")
                pending = [case_id for later in pieces[index:] for case_id in later]
                blocked = True
                break
            case_runs = len(chunk) * chosen.repeats
            log.begin(chunk, case_runs=case_runs, reserved_usd=reserved)
            records, errors, leaked = await _run_chunk(folder, index, chunk, chosen, secrets)
            charge_subject(allowance, records, chunk, chosen)
            problems.extend(f"chunk {index + 1}: {error}" for error in errors)
            if leaked or any(any(s in json.dumps(r) for s in secrets) for r in records):
                print(
                    "blocked: an output contained a credential; nothing was stored", file=sys.stderr
                )
                log.add(chunk, case_runs=case_runs, reserved_usd=reserved)
                pending = [case_id for later in pieces[index + 1 :] for case_id in later]
                blocked = True
                break
            chunk_graded, chunk_stored, chunk_errors = await grade_records(
                records, chosen, allowance, client
            )
            graded.extend(chunk_graded)
            stored.extend(chunk_stored)
            problems.extend(f"chunk {index + 1}: {error}" for error in chunk_errors)
            log.add(chunk, case_runs=case_runs, reserved_usd=reserved)
            print(f"chunk {index + 1}/{len(pieces)}: {len(chunk_graded)} case-run(s)", flush=True)

    result = evaluate(graded, selected=chosen.selected, repeats=chosen.repeats, judge=chosen.judge)
    finished = budget.spend_line(allowance, expected_usd=expected, finished=True)
    summary = {
        "campaign": chosen.campaign.name,
        "stage": chosen.stage,
        "mode": chosen.mode,
        "subject": subject.model,
        "selected": list(chosen.selected),
        "repeats": chosen.repeats,
        "judge": chosen.judge,
        "gate": result.as_dict(),
        "problems": problems,
        "pending": pending,
        "spend": finished,
        "case_runs": stored,
    }
    (folder / "summary.json").write_text(
        json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    log.write(result.scope)
    print(
        f"{result.scope}: critical {result.critical.passed}/{result.critical.runs},"
        f" ordinary {result.ordinary.passed}/{result.ordinary.runs},"
        f" citations {result.citations.passed}/{result.citations.runs}"
        f" -> {'thresholds met' if result.thresholds_met else 'thresholds NOT met'}"
        f"{' (gate passed)' if result.passed else ''}"
    )
    for failure in (*result.failures, *problems):
        print(f"  - {failure}")
    print(f"  report: {folder / 'summary.json'}")
    print(finished)
    if blocked:
        return chat_run.BLOCKED
    return 0 if result.thresholds_met and not problems else 1


def main(argv: Sequence[str] | None = None) -> int:
    try:
        chosen = plan(sys.argv[1:] if argv is None else argv, os.environ)
    except UsageError as error:
        print(f"usage: {error}", file=sys.stderr)
        return chat_run.BLOCKED
    if chosen.command == "dry-run":
        return _command_dry_run()
    return asyncio.run(command_run(chosen))


if __name__ == "__main__":
    sys.exit(main())
