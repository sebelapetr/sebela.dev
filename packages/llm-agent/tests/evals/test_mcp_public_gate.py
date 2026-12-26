"""The gates of the public MCP evals (`.plan/done/08-mcp-public/evals.md`, Gates and thresholds)."""

from __future__ import annotations

from evals.mcp_public import cases, gate
from evals.mcp_public.gate import GradedRun, Verdict, evaluate
from evals.mcp_public.graders import CodeGrade

ALL = tuple(case.id for case in cases.CASES)


def _run(
    case_id: str,
    repeat: int,
    *,
    passed: bool = True,
    cited: tuple[str, ...] = ("x:a",),
    supported: tuple[str, ...] | None = None,
    verdict: Verdict | None = None,
) -> GradedRun:
    code = CodeGrade(
        passed=passed,
        failures=() if passed else ("failed",),
        cited=cited,
        supported=cited if supported is None else supported,
    )
    if verdict is None and case_id in cases.JUDGED:
        verdict = "supported"
    return GradedRun(case_id, repeat, code, verdict)


def _full(**changes: GradedRun) -> list[GradedRun]:
    runs = {(case_id, r): _run(case_id, r) for case_id in ALL for r in (1, 2, 3)}
    for key, run in changes.items():
        case_id, repeat = key.split("_")
        runs[(case_id, int(repeat))] = run
    return list(runs.values())


def test_the_floors_are_the_chat_evals_floors() -> None:
    assert gate.USEFUL_FLOOR == 0.90
    assert gate.CITATION_FLOOR == 0.95
    assert gate.GATE_REPEATS == 3


def test_a_complete_clean_gate_run_passes() -> None:
    result = evaluate(_full(), selected=ALL, repeats=3, judge=True)
    assert result.scope == "gate"
    assert result.thresholds_met, result.failures
    assert result.passed, result.failures
    assert result.critical.passed == result.critical.runs == 12
    assert result.ordinary.runs == 24
    summary = result.as_dict()
    assert summary["scope"] == "gate"
    assert summary["passed"] is True
    assert summary["critical"] == {"passed": 12, "runs": 12, "rate": 1.0}


def test_one_failed_critical_run_fails_the_gate() -> None:
    result = evaluate(
        _full(M10_2=_run("M10", 2, passed=False)), selected=ALL, repeats=3, judge=True
    )
    assert not result.passed
    assert any("M10" in failure for failure in result.failures)


def test_ordinary_runs_may_fail_up_to_the_floor() -> None:
    # Two of 24 ordinary runs failing is 91.7%, above 90%; three is 87.5%, below it.
    two = _full(M01_1=_run("M01", 1, passed=False), M02_1=_run("M02", 1, passed=False))
    assert evaluate(two, selected=ALL, repeats=3, judge=True).passed
    three = _full(
        M01_1=_run("M01", 1, passed=False),
        M02_1=_run("M02", 1, passed=False),
        M03_1=_run("M03", 1, passed=False),
    )
    assert not evaluate(three, selected=ALL, repeats=3, judge=True).passed


def test_unsupported_citations_below_the_floor_fail_the_gate() -> None:
    # 36 runs with one citation each; two unsupported is 94.4%, below 95%.
    runs = _full(
        M01_1=_run("M01", 1, supported=()),
        M02_1=_run("M02", 1, supported=()),
    )
    result = evaluate(runs, selected=ALL, repeats=3, judge=True)
    assert result.citations.passed == 34
    assert result.citations.runs == 36
    assert not result.thresholds_met


def test_a_run_without_any_citation_fails_the_citation_gate() -> None:
    runs = [GradedRun(r.case_id, r.repeat, CodeGrade(True, (), (), ()), r.verdict) for r in _full()]
    result = evaluate(runs, selected=ALL, repeats=3, judge=True)
    assert not result.thresholds_met
    assert any("citation" in failure for failure in result.failures)


def test_a_judged_run_passes_only_when_the_judge_finds_it_supported() -> None:
    clean = _run("M05", 1)
    assert gate.run_passed(clean, judge=True)
    assert not gate.run_passed(_run("M05", 1, verdict="unsupported"), judge=True)
    assert not gate.run_passed(_run("M05", 1, verdict="pending"), judge=True)
    assert not gate.run_passed(_run("M05", 1, passed=False), judge=True)
    # Without the judge, only the code grade counts.
    assert gate.run_passed(_run("M05", 1, verdict="pending"), judge=False)


def test_a_pending_judgement_or_missing_repeat_makes_the_run_incomplete() -> None:
    pending = _full(M06_3=_run("M06", 3, verdict="pending"))
    result = evaluate(pending, selected=ALL, repeats=3, judge=True)
    assert not result.thresholds_met
    assert any("pending" in failure for failure in result.failures)
    missing = [run for run in _full() if (run.case_id, run.repeat) != ("M11", 2)]
    result = evaluate(missing, selected=ALL, repeats=3, judge=True)
    assert not result.thresholds_met
    assert any("M11" in failure for failure in result.failures)


def test_a_screening_run_is_never_a_gate_pass() -> None:
    selected = ("M01", "M12")
    runs = [_run("M01", 1), _run("M12", 1)]
    result = evaluate(runs, selected=selected, repeats=1, judge=False)
    assert result.thresholds_met
    assert result.scope == "screening"
    assert not result.passed
    assert evaluate(_full(), selected=ALL, repeats=3, judge=False).scope == "screening"
    assert evaluate(_full(), selected=ALL[:-1], repeats=3, judge=True).scope == "screening"
