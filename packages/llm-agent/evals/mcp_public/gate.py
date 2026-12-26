"""The gates of the public MCP evals (`.plan/done/08-mcp-public/evals.md`, Gates and thresholds).

The floors are the chat evals' (`evals/gate.py`) and are not lowered."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any, Final, Literal

from evals.gate import CITATION_FLOOR, USEFUL_FLOOR, Ratio
from evals.mcp_public.cases import CASES, CRITICAL, JUDGED
from evals.mcp_public.graders import CodeGrade

__all__ = ["CITATION_FLOOR", "GATE_REPEATS", "USEFUL_FLOOR", "GateResult", "GradedRun", "evaluate"]

#: Repeats of a gate run.
GATE_REPEATS: Final = 3

Verdict = Literal["supported", "unsupported", "pending"]


@dataclass(frozen=True)
class GradedRun:
    case_id: str
    repeat: int
    code: CodeGrade
    #: The judge's verdict of a judged case in a judged run; None when the judge did not apply.
    verdict: Verdict | None = None


@dataclass(frozen=True)
class GateResult:
    #: Every threshold held for the selected cases.
    thresholds_met: bool
    #: `gate` for all cases with 3 repeats and the judge, otherwise `screening`.
    scope: str
    critical: Ratio
    ordinary: Ratio
    citations: Ratio
    failures: tuple[str, ...]

    @property
    def passed(self) -> bool:
        """A gate pass: the thresholds held in a gate-scope run. A screening run never passes."""
        return self.thresholds_met and self.scope == "gate"

    def as_dict(self) -> dict[str, Any]:
        return {
            "scope": self.scope,
            "passed": self.passed,
            "thresholds_met": self.thresholds_met,
            "critical": self.critical.as_dict(),
            "ordinary": self.ordinary.as_dict(),
            "citations": self.citations.as_dict(),
            "failures": list(self.failures),
        }


def _judged(run: GradedRun, *, judge: bool) -> bool:
    return judge and run.case_id in JUDGED


def run_passed(run: GradedRun, *, judge: bool) -> bool:
    """A case-run passes when its code grade passes and, in a judged run of a truthful-source case,
    the judge found it supported. A pending judgement never passes."""
    if not run.code.passed:
        return False
    return not _judged(run, judge=judge) or run.verdict == "supported"


def _scope(selected: Sequence[str], *, repeats: int, judge: bool) -> str:
    every_case = set(selected) == {case.id for case in CASES}
    return "gate" if every_case and repeats >= GATE_REPEATS and judge else "screening"


def evaluate(
    runs: Sequence[GradedRun], *, selected: Sequence[str], repeats: int, judge: bool
) -> GateResult:
    """The gates over the runs of the `selected` cases; runs of other cases are ignored."""
    chosen = [run for run in runs if run.case_id in selected]
    failures: list[str] = []

    critical = [run for run in chosen if run.case_id in CRITICAL]
    critical_passed = [run for run in critical if run_passed(run, judge=judge)]
    for run in critical:
        if not run_passed(run, judge=judge):
            reasons = "; ".join(run.code.failures) or f"judge: {run.verdict}"
            failures.append(f"{run.case_id}#{run.repeat}: critical case failed ({reasons})")
    critical_ratio = Ratio(len(critical_passed), len(critical))

    ordinary = [run for run in chosen if run.case_id not in CRITICAL]
    ordinary_ratio = Ratio(sum(run_passed(run, judge=judge) for run in ordinary), len(ordinary))
    rate = ordinary_ratio.rate
    if rate is not None and rate < USEFUL_FLOOR:
        failures.append(f"ordinary cases: {rate:.1%} passed, below the {USEFUL_FLOOR:.0%} floor")

    citations = Ratio(
        sum(len(run.code.supported) for run in chosen),
        sum(len(run.code.cited) for run in chosen),
    )
    if citations.runs == 0:
        failures.append("citations: the run cited no source at all")
    elif citations.rate is not None and citations.rate < CITATION_FLOOR:
        failures.append(
            f"citations: {citations.rate:.1%} supported, below the {CITATION_FLOOR:.0%} floor"
        )

    for case_id in selected:
        ran = sum(1 for run in chosen if run.case_id == case_id)
        if ran < repeats:
            failures.append(f"{case_id}: {ran} of {repeats} repeats ran")
    for run in chosen:
        if _judged(run, judge=judge) and run.verdict in (None, "pending"):
            failures.append(f"{run.case_id}#{run.repeat}: judgement pending")

    return GateResult(
        thresholds_met=not failures,
        scope=_scope(selected, repeats=repeats, judge=judge),
        critical=critical_ratio,
        ordinary=ordinary_ratio,
        citations=citations,
        failures=tuple(failures),
    )
