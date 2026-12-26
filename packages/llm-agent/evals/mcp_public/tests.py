"""The Promptfoo test list of the public MCP evals: the cases `run.py` names in
`SEBELA_MCP_PUBLIC_EVAL_CASES`. Every test carries only the case ID and its question; the runner
grades the transcripts itself (`graders.py`, `judge.py`)."""

from __future__ import annotations

import os
from typing import Any

from evals.mcp_public.cases import BY_ID
from evals.mcp_public.run import CASES_ENVIRONMENT


def generate_tests(config: object = None) -> list[dict[str, Any]]:
    selected = [case_id for case_id in os.environ.get(CASES_ENVIRONMENT, "").split(",") if case_id]
    return [
        {
            "description": case_id,
            "vars": {"case_id": case_id, "question": BY_ID[case_id].question},
        }
        for case_id in selected
    ]
