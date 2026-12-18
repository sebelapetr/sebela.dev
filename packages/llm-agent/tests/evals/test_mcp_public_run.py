"""The public MCP eval runner: command lines, chunks, reservations and the free dry run."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from evals import budget
from evals import run as chat_run
from evals.mcp_public import cases, judge, run
from evals.mcp_public.subject import SUBJECTS

ENDPOINT = "http://mcp.test/mcp"


@pytest.fixture(autouse=True)
def phase_8_campaign(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv(budget.CAMPAIGN_ENVIRONMENT, "08-mcp-public")


def test_the_dry_run_needs_nothing_else() -> None:
    assert run.plan(["--dry-run"], {}).command == "dry-run"


def test_a_screening_run_of_the_profile_cases() -> None:
    plan = run.plan(
        [
            "--endpoint",
            ENDPOINT,
            "--case",
            "M01,M12",
            "--mode",
            "screening",
            "--campaign",
            "08-mcp-public",
            "--stage",
            "issue",
            "--allowance",
            "0.10",
        ],
        {},
    )
    assert plan.command == "run"
    assert plan.selected == ("M01", "M12")
    assert (plan.repeats, plan.judge) == (1, False)
    assert plan.subject == "haiku"
    assert plan.endpoint == ENDPOINT
    assert plan.campaign is not None
    assert plan.campaign.name == "08-mcp-public"
    assert plan.allowance_usd == pytest.approx(0.10)


def test_the_gate_mode_runs_every_case_three_times_with_the_judge() -> None:
    plan = run.plan(
        ["--all", "--mode", "gate", "--model", "sonnet", "--allowance", "1"],
        {run.ENDPOINT_ENVIRONMENT: ENDPOINT},
    )
    assert plan.selected == tuple(case.id for case in cases.CASES)
    assert (plan.repeats, plan.judge, plan.subject) == (3, True, "sonnet")
    assert plan.endpoint == ENDPOINT
    assert plan.stage == "issue"


@pytest.mark.parametrize(
    ("argv", "message"),
    [
        (["--case", "M01", "--allowance", "0.1"], "endpoint"),
        (["--endpoint", ENDPOINT, "--allowance", "0.1"], "--case or --all"),
        (["--endpoint", ENDPOINT, "--case", "M99", "--allowance", "0.1"], "M99"),
        (
            ["--endpoint", ENDPOINT, "--case", "M01", "--all", "--allowance", "0.1"],
            "--case or --all",
        ),
        (["--endpoint", ENDPOINT, "--case", "M01"], "--allowance"),
        (["--endpoint", ENDPOINT, "--case", "M01", "--allowance", "0.1", "--mode", "x"], "mode"),
        (["--endpoint", ENDPOINT, "--case", "M01", "--allowance", "0.1", "--model", "x"], "model"),
        (["--endpoint", ENDPOINT, "--case", "M01", "--allowance", "0.1", "--stage", "x"], "stage"),
        (["--endpoint", ENDPOINT, "--case", "M01", "--allowance", "5"], "5"),
        (["--dry-run", "--case", "M01"], "--dry-run"),
        (["--surprise"], "--surprise"),
    ],
)
def test_invalid_command_lines_are_refused(argv: list[str], message: str) -> None:
    with pytest.raises(run.UsageError, match=message):
        run.plan(argv, {})


def test_a_paid_run_must_name_its_campaign(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv(budget.CAMPAIGN_ENVIRONMENT)
    with pytest.raises(run.UsageError, match="campaign"):
        run.plan(["--endpoint", ENDPOINT, "--case", "M01", "--allowance", "0.1"], {})


def test_chunks_keep_whole_cases_within_six_case_runs() -> None:
    selected = tuple(case.id for case in cases.CASES)
    assert run.chunks(selected, repeats=1) == (selected[:6], selected[6:])
    gate = run.chunks(selected, repeats=3)
    assert all(len(chunk) == 2 for chunk in gate)
    assert len(gate) == 6
    assert tuple(case for chunk in gate for case in chunk) == selected


def test_the_reservation_is_the_caps_plus_the_judge_reservations() -> None:
    haiku = SUBJECTS["haiku"]
    chunk = ("M04", "M05", "M06")
    assert run.reservation_usd(chunk, repeats=3, subject=haiku, judge=False) == pytest.approx(
        9 * 0.02
    )
    assert run.reservation_usd(chunk, repeats=3, subject=haiku, judge=True) == pytest.approx(
        9 * 0.02 + 6 * judge.RESERVATION_USD
    )


def test_a_haiku_gate_run_fits_the_campaigns_haiku_share() -> None:
    selected = tuple(case.id for case in cases.CASES)
    haiku = run.expected_usd(selected, repeats=3, subject=SUBJECTS["haiku"], judge=True)
    assert haiku < 1.00
    # The largest chunk reservation fits the per-run stop of an issue run.
    largest = max(
        run.reservation_usd(chunk, repeats=3, subject=SUBJECTS["haiku"], judge=True)
        for chunk in run.chunks(selected, repeats=3)
    )
    run_stop = budget.campaign("08-mcp-public").run_stop_usd
    assert run_stop is not None
    assert largest <= run_stop


def test_the_dry_run_grades_every_recording_as_labelled() -> None:
    lines, mismatches = run.dry_run()
    assert mismatches == []
    assert len(lines) == len(json.loads(run.RECORDED.read_text(encoding="utf-8"))["transcripts"])


def test_the_dry_run_reports_a_wrong_label(tmp_path: Path) -> None:
    data = json.loads(run.RECORDED.read_text(encoding="utf-8"))
    data["transcripts"][0]["label"] = "fail"
    wrong = tmp_path / "recorded.json"
    wrong.write_text(json.dumps(data), encoding="utf-8")
    _, mismatches = run.dry_run(wrong)
    assert len(mismatches) >= 1
    assert "M01" in mismatches[0]


def test_the_dry_run_reports_a_case_without_both_labels(tmp_path: Path) -> None:
    data = json.loads(run.RECORDED.read_text(encoding="utf-8"))
    data["transcripts"] = [i for i in data["transcripts"] if i["transcript"]["case_id"] != "M07"]
    partial = tmp_path / "recorded.json"
    partial.write_text(json.dumps(data), encoding="utf-8")
    _, mismatches = run.dry_run(partial)
    assert any("M07" in mismatch for mismatch in mismatches)


def test_main_dry_run_exits_zero(capsys: pytest.CaptureFixture[str]) -> None:
    assert run.main(["--dry-run"]) == 0
    count = len(json.loads(run.RECORDED.read_text(encoding="utf-8"))["transcripts"])
    assert f"{count} recordings graded as labelled" in capsys.readouterr().out


def test_a_paid_run_without_a_model_key_is_blocked(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    argv = ["--endpoint", ENDPOINT, "--case", "M01", "--allowance", "0.1"]
    assert run.main(argv) == chat_run.BLOCKED
    assert "blocked" in capsys.readouterr().err


def test_promptfoo_runs_the_named_configuration(tmp_path: Path) -> None:
    default = chat_run.promptfoo_arguments(tmp_path / "out.json", repeats=1)
    assert default[default.index("--config") + 1] == "promptfooconfig.yaml"
    named = run.promptfoo_arguments(tmp_path / "out.json", repeats=1)
    assert named[named.index("--config") + 1] == "mcp_public/promptfooconfig.yaml"
    assert named[named.index("--repeat") + 1] == "1"
    assert (chat_run.EVALS_FOLDER / run.CONFIG).is_file()


def _allowance(usd: float = 1.0) -> budget.Allowance:
    return budget.Allowance(available_usd=usd)


def _paid(mode: str) -> run.Plan:
    return run.plan(
        ["--endpoint", ENDPOINT, "--case", "M05,M12", "--mode", mode, "--allowance", "0.5"], {}
    )


def _recorded(case_id: str, label: str) -> dict[str, object]:
    data = json.loads(run.RECORDED.read_text(encoding="utf-8"))
    for item in data["transcripts"]:
        if item["transcript"]["case_id"] == case_id and item["label"] == label:
            transcript: dict[str, object] = item["transcript"]
            return transcript
    raise AssertionError(f"no {label} recording of {case_id}")


def test_case_runs_without_a_record_are_charged_their_whole_cap() -> None:
    allowance = _allowance()
    record = {**_recorded("M12", "pass"), "cost_usd": 0.003}
    run.charge_subject(allowance, [record], ("M05", "M12"), _paid("screening"))
    assert allowance.spent_usd == pytest.approx(0.003 + 0.02)
    assert allowance.uncertain_usd == pytest.approx(0.02)


class _Judge:
    def __init__(self, reply: dict[str, object] | Exception) -> None:
        self.reply = reply
        self.calls = 0

    async def create(self, **params: object) -> dict[str, object]:
        self.calls += 1
        if isinstance(self.reply, Exception):
            raise self.reply
        return self.reply


def _verdict(supported: bool) -> dict[str, object]:
    text = json.dumps({"supported": supported, "unsupported_claims": []})
    return {
        "content": [{"type": "text", "text": text}],
        "usage": {"input_tokens": 1000, "output_tokens": 100},
    }


async def test_a_screening_run_grades_by_code_without_the_judge() -> None:
    client = _Judge(_verdict(True))
    graded, stored, errors = await run.grade_records(
        [_recorded("M05", "pass"), _recorded("M12", "fail")],
        _paid("screening"),
        _allowance(),
        client,
    )
    assert errors == []
    assert client.calls == 0
    assert [(r.case_id, r.code.passed, r.verdict) for r in graded] == [
        ("M05", True, None),
        ("M12", False, None),
    ]
    assert stored[0]["judgement"] is None


async def test_a_judged_run_judges_only_the_truthful_source_cases() -> None:
    allowance = _allowance()
    client = _Judge(_verdict(True))
    graded, _, _ = await run.grade_records(
        [_recorded("M05", "pass"), _recorded("M12", "pass")],
        _paid("judged-screening"),
        allowance,
        client,
    )
    assert client.calls == 1
    assert [r.verdict for r in graded] == ["supported", None]
    assert allowance.spent_usd > 0


async def test_a_failed_judgement_leaves_the_case_run_pending_and_charges_it() -> None:
    allowance = _allowance()
    graded, stored, _ = await run.grade_records(
        [_recorded("M05", "pass")], _paid("judged-screening"), allowance, _Judge(OSError("down"))
    )
    assert graded[0].verdict == "pending"
    assert stored[0]["judgement"]["error"]
    assert allowance.uncertain_usd > 0


async def test_an_unreadable_record_is_reported_not_graded() -> None:
    graded, _, errors = await run.grade_records(
        [{"case_id": "M05", "repeat": 1, "schema": "other"}],
        _paid("screening"),
        _allowance(),
        None,
    )
    assert graded == []
    assert any("M05" in error for error in errors)
