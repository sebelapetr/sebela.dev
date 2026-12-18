# Phase 8 — Issues

Source: [Public MCP PRD](prd.md), approved by the owner on 2026-12-18. Tracking issue: [#418](https://github.com/sebelapetr/sebela.dev/issues/418). The owner approved the breakdown on 2026-12-18 and asked for the work to start at once.

Model spend during development: an owner-approved allowance of USD 3 for screening runs (1 repeat, judge only where needed); `packages/llm-agent/evals/campaigns.json` sets the `08-mcp-public` ceiling to USD 3.00 (decision 0036). The full gate run (#698) waits for the owner's renewed model credit and gets its own approval and budget later.

| Slice | Issue                                                       | Title                                                                            | Type          | Blocked by                              |
| ----- | ----------------------------------------------------------- | -------------------------------------------------------------------------------- | ------------- | --------------------------------------- |
| S1    | [#693](https://github.com/sebelapetr/sebela.dev/issues/693) | Public MCP eval suite: fictional cases, code graders and gates before the server | AFK · Task    | —                                       |
| S2    | [#694](https://github.com/sebelapetr/sebela.dev/issues/694) | Public MCP serves the profile with sources through a bounded read-only server    | AFK · Feature | #693                                    |
| S3    | [#695](https://github.com/sebelapetr/sebela.dev/issues/695) | Public MCP serves every structured read with paging and chat parity              | AFK · Feature | #694                                    |
| S4    | [#696](https://github.com/sebelapetr/sebela.dev/issues/696) | Deliver public MCP to production with smoke checks and an ARD entry              | AFK · Feature | #695                                    |
| S5    | [#697](https://github.com/sebelapetr/sebela.dev/issues/697) | A /mcp page with verified remote setup for Claude, Codex, Gemini and OpenCode    | AFK · Feature | #694                                    |
| S6    | [#698](https://github.com/sebelapetr/sebela.dev/issues/698) | Run the public MCP eval gate: Haiku three repeats and a Sonnet confirmation      | AFK · Task    | #695; owner approval and renewed credit |
| S7    | [#699](https://github.com/sebelapetr/sebela.dev/issues/699) | Accept phase 08 with the owner's clients against production                      | HITL · Task   | #696, #697, #698                        |

S5 builds the website page and does not touch `apps/mcp-public`, so it may run alongside S3 and S4.
