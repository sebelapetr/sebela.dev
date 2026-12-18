"""The Promptfoo provider of the public MCP evals: one case-run of the subject against the MCP
endpoint under test.

Promptfoo (`promptfooconfig.yaml`) calls `call_api` once per case and repeat. The provider takes
the case from the test variables, the endpoint from `SEBELA_MCP_PUBLIC_EVAL_URL` and the subject
from `SEBELA_MCP_PUBLIC_EVAL_SUBJECT` (`run.py` sets both), runs `subject.run_case` and returns the
transcript as its output. The model key reaches it only through the Promptfoo process's
environment; it is never a test variable, a prompt or part of the transcript."""

from __future__ import annotations

import json
import os
from typing import Any

from evals.mcp_public.cases import BY_ID
from evals.mcp_public.run import ENDPOINT_ENVIRONMENT, SUBJECT_ENVIRONMENT
from evals.mcp_public.subject import SUBJECTS, AnthropicMessages, run_case


async def call_api(prompt: str, options: dict[str, Any], context: dict[str, Any]) -> dict[str, Any]:
    from anthropic import AsyncAnthropic

    from evals.mcp_public.mcp_client import open_session

    case_id = str(context.get("vars", {}).get("case_id", ""))
    case = BY_ID.get(case_id)
    if case is None:
        return {"error": f"unknown case {case_id!r}"}
    subject = SUBJECTS.get(os.environ.get(SUBJECT_ENVIRONMENT, ""))
    if subject is None:
        return {"error": f"{SUBJECT_ENVIRONMENT} names no subject"}
    endpoint = os.environ.get(ENDPOINT_ENVIRONMENT, "")
    if not endpoint:
        return {"error": f"{ENDPOINT_ENVIRONMENT} is not set"}
    async with AsyncAnthropic(max_retries=0) as anthropic, open_session(endpoint) as session:
        transcript = await run_case(case, subject, AnthropicMessages(anthropic), session)
    return {
        "output": json.dumps(transcript.to_json(), ensure_ascii=False),
        "cost": transcript.cost_usd,
    }
