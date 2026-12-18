"""The public MCP eval runner (`.plan/08-mcp-public/evals.md`, Budget and runs; Commands).

`--dry-run` is free: it checks every case and grades the recorded transcripts of `recorded.json`
against their labels. A paid run (`--endpoint`) runs the selected cases through the Promptfoo
runner of the chat evals in chunks, each reserved in the campaign's allowance and written to the
shared ledger before it starts, grades every case-run by code, judges the truthful-source cases in
a judged mode and applies the gates."""

from __future__ import annotations

import sys
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Final

from evals import budget
from evals.mcp_public.subject import Subject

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
    raise NotImplementedError


def chunks(selected: Sequence[str], *, repeats: int) -> tuple[tuple[str, ...], ...]:
    raise NotImplementedError


def reservation_usd(chunk: Sequence[str], *, repeats: int, subject: Subject, judge: bool) -> float:
    raise NotImplementedError


def expected_usd(selected: Sequence[str], *, repeats: int, subject: Subject, judge: bool) -> float:
    raise NotImplementedError


def dry_run(path: Path = RECORDED) -> tuple[list[str], list[str]]:
    """The graded recorded transcripts as report lines, and every mismatch with a label."""
    raise NotImplementedError


def main(argv: Sequence[str] | None = None) -> int:
    raise NotImplementedError


if __name__ == "__main__":
    sys.exit(main())
