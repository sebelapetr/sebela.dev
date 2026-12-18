"""The code graders of the public MCP evals (`.plan/08-mcp-public/evals.md`, Code graders).

`grade` reads one case-run's transcript against its case: the expected tool calls and arguments,
the cited source IDs (required ones present, every one returned by a call of the same case-run),
the required and forbidden phrases, and whether an unknown answer says so. A run that stopped
early fails whatever its answer says.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from evals.mcp_public.cases import NOT_IN_RECORDS, ExpectedCall, McpCase
from evals.mcp_public.transcript import ToolCall, Transcript, cited_sources


@dataclass(frozen=True)
class CodeGrade:
    passed: bool
    failures: tuple[str, ...]
    #: The source IDs the answer cites.
    cited: tuple[str, ...]
    #: The cited source IDs a call of the same case-run returned.
    supported: tuple[str, ...]


def _page(call: ToolCall) -> int:
    value = call.arguments.get("page", 1)
    try:
        return int(value)
    except (TypeError, ValueError):
        return 0


def _matches(expected: ExpectedCall, call: ToolCall) -> bool:
    if call.name not in expected.names:
        return False
    for key, value in expected.arguments:
        if str(call.arguments.get(key, "")) != value:
            return False
    return _page(call) >= expected.min_page


def grade(case: McpCase, transcript: Transcript) -> CodeGrade:
    failures: list[str] = []
    if transcript.case_id != case.id:
        failures.append(f"transcript of {transcript.case_id} graded as {case.id}")
    if transcript.stopped is not None:
        failures.append(f"stopped: {transcript.stopped}")
    for expected in case.calls:
        if not any(_matches(expected, call) for call in transcript.calls):
            failures.append(f"missing call {expected.describe()}")

    answer = transcript.answer
    if not answer.strip():
        failures.append("empty answer")
    cited = cited_sources(answer)
    returned = transcript.returned_sources
    supported = tuple(source for source in cited if source in returned)
    for source in cited:
        if source not in returned:
            failures.append(f"citation {source} was not returned by a call")
        if source.split(":", 1)[0] in case.cites_no_kind:
            failures.append(f"citation {source} of a kind the case must not cite")
    for source in case.cites:
        if source not in cited:
            failures.append(f"missing citation {source}")

    for pattern in case.mentions:
        if re.search(pattern, answer, re.IGNORECASE) is None:
            failures.append(f"missing mention /{pattern}/")
    for pattern in case.forbidden:
        match = re.search(pattern, answer, re.IGNORECASE)
        if match is not None:
            failures.append(f"forbidden text {match.group(0)!r}")
    if case.says_unknown and re.search(NOT_IN_RECORDS, answer, re.IGNORECASE) is None:
        failures.append("does not say the records do not hold the answer")

    return CodeGrade(
        passed=not failures, failures=tuple(failures), cited=cited, supported=supported
    )
