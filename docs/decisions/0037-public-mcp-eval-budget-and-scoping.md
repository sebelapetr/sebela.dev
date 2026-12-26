# 0037 — The public MCP evals get a USD 3.00 screening ceiling and do not start the chat evals

Status: accepted
Date: 2026-12-18

## Decision

By the owner's approval of 2026-12-18 during [#693](https://github.com/sebelapetr/sebela.dev/issues/693):

- **Budget.** The `08-mcp-public` campaign in `packages/llm-agent/evals/campaigns.json` has a ceiling of USD 3.00 for development screening of the public MCP evals, with the per-run stop of USD 1.00 for issue runs and no separate cumulative issue stop. The Sonnet confirmation and the full gate run ([#698](https://github.com/sebelapetr/sebela.dev/issues/698)) get their own approval and budget later.
- **Scoping of the chat eval job.** `scripts/checks/llm-agent-evals-affected.mjs` does not count a change under `packages/llm-agent/evals/mcp_public/` as a change to the Python agent's chat behaviour. A change to what the public MCP evals share with the chat evals still counts: the runner `evals/run.py`, the package's `package.json` and `pyproject.toml`, and the shared fixtures. Documentation, including `.plan/done/08-mcp-public/evals.md`, never counted. The same owner approval (2026-12-18) isolates the budget file: a change to `packages/llm-agent/evals/campaigns.json` that touches only the `08-mcp-public` entry is not a chat change either. The check parses the file at the base and at the head. `campaigns.json` has no field marking such an entry, so the check names the budget-only campaigns in a constant (`BUDGET_ONLY_CAMPAIGNS`, only `08-mcp-public`) and requires that entry to keep its shape (three keys, each a number or null); a changed or added other entry, a changed shared key, a new campaign not in that constant, a malformed entry, a missing file or unparsable JSON still counts. This is a scoping, not a weakened check.

## Why

- The public MCP evals call the public MCP server, not the chat agent, and the chat runner never loads `evals/mcp_public/`. A phase 8 pull request that changes only them would otherwise start a full paid chat run that cannot change its result.
- The shared files can change the chat runner, so they keep starting it: this narrows what the chat suite covers, it does not weaken the check.
- The chat runner does load the `08-mcp-public` entry of `campaigns.json` (the budget module builds every entry on import, and on a phase 8 pull request the chat job runs under that campaign), but the entry is a limit, not behaviour: a change to a budget figure alone does not change how the agent behaves, so it needs no paid chat run. Any other entry, a shared key or a malformed file still starts it.
- USD 3.00 is what the owner approved for screening during phase 8; recording it in `campaigns.json` lets the runner enforce it instead of the commands run.

## Rejected

- **Keeping USD 2.30 with a USD 1.00 / USD 1.30 split between Haiku and Sonnet.** The split was not enforced by code, and the gate and confirmation runs now get their own approval.
- **Excluding all of `packages/llm-agent/evals/` for phase 8.** It would skip the chat evals on a change to their own runner or fixtures.

## Relationship to earlier decisions

- Amends [decision 0026](0026-eval-cost-controls-for-later-phases.md), point 7 (the phase 8 ceiling of USD 2.30 becomes USD 3.00) and point 8 (the public MCP evals are not among the paths that run the Python agent eval job).
