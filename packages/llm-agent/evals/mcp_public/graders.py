"""The code graders of the public MCP evals (`.plan/08-mcp-public/evals.md`, Code graders)."""

from __future__ import annotations

from dataclasses import dataclass

from evals.mcp_public.cases import McpCase
from evals.mcp_public.transcript import Transcript


@dataclass(frozen=True)
class CodeGrade:
    passed: bool
    failures: tuple[str, ...]
    #: The source IDs the answer cites.
    cited: tuple[str, ...]
    #: The cited source IDs a call of the same case-run returned.
    supported: tuple[str, ...]


def grade(case: McpCase, transcript: Transcript) -> CodeGrade:
    raise NotImplementedError
