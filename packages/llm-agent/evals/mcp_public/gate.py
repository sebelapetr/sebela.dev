"""The gates of the public MCP evals (`.plan/08-mcp-public/evals.md`, Gates and thresholds).

The floors are the chat evals' (`evals/gate.py`) and are not lowered."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any, Final, Literal

from evals.gate import CITATION_FLOOR, USEFUL_FLOOR, Ratio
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
        raise NotImplementedError


def run_passed(run: GradedRun, *, judge: bool) -> bool:
    raise NotImplementedError


def evaluate(
    runs: Sequence[GradedRun], *, selected: Sequence[str], repeats: int, judge: bool
) -> GateResult:
    raise NotImplementedError
