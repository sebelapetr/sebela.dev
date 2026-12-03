# 0031 — The Main input cap is 24,000 tokens, and tool results are admitted against it

Status: accepted
Date: 2026-12-02

## Decision

The owner approved on 2026-12-02 (chat batch [#512](https://github.com/sebelapetr/sebela.dev/pull/512)) shrinking the tool results first and raising the Main input cap modestly only if that was still needed. Both were done:

- List reads return compact summaries. `list_projects` leaves out each project's problem, work done and result, which only `get_project` gives together with the case study; the learning statistics name a resource's module and area instead of nesting their records; every tool result is compact JSON.
- The per-turn tool context of 10,000 tokens is replaced by the Main input cap itself. Before each result is added, `call_many` (`packages/llm-agent`, `tools/registry.py`) is given the room the next Main decision leaves under the cap, counting the chat prompt, the tool definitions, the question, the history kept so far, the model's own replies with their signed thinking blocks and the earlier results. When another decision may follow, the room also keeps that decision's reply and a small reserve per tool call still allowed. A result that does not fit is withheld as `context_full`, never truncated; history gives way to results first.
- `ExecutionLimits.main_input_tokens` is 24,000 (it was 16,000). It can still be lowered, never raised.

## Why

- In the full run of 2026-12-02, S05-en, S05-cs and Q10-en stopped as `limit_reached` (`context_too_large`): after three to five list reads the next Main call estimated more than 16,000 tokens. The run aborted instead of answering from what it had read.
- The model's own replies go back into the next input with their signed thinking blocks, which the earlier per-turn tool budget did not count.
- With the compact lists, the widest S05 reads still estimate about 18,600 tokens at the last decision (prompt and tool definitions about 7,900; statistics about 1,900; roadmap, experiences, projects and explorations 650 to 1,500 each; two thinking replies about 1,500 each). No further shrinking keeps the statistics a roadmap-hours question needs and fits 16,000, so the cap had to rise. `test_the_widest_s05_reads_stay_within_the_main_input_cap` (integration, against the demo API) pins that every S05 read is served and every Main input stays under the cap.
- Cost: at Haiku 5.5's USD 0.10 per million input tokens one Main call costs at most USD 0.0008 more. The worst case of an execution (one Security call and three Main decisions with the whole output cap reserved) rises from USD 0.0138 to USD 0.0162, still within the unchanged USD 0.02 per-execution cap and the 80,000-token execution input cap. The comparison-only Sonnet limit derived from the caps rises from USD 0.2606 to USD 0.3086. Ordinary questions read one or two records and are unchanged.
- Latency: only turns with large results get longer inputs; the extra prefill is small next to the 25 s Main attempt limit.

## Rejected

- Keeping 16,000 and dropping data from the statistics or the lists. The answer to S05 needs the logged time per area and the roadmap; dropping it would trade an abort for an unsupported answer.
- Truncating a result to fit. A truncated list would be presented as complete data.
- Raising the cap further (for example to the model's native window). 24,000 tokens fit the widest measured case with a margin; the per-execution cost cap and the visible usage panel stay meaningful.

## Consequences

- The visitor's usage panel shows the last Main input against 24,000 tokens; it reads the cap from the trace, so only its texts and tests change.
- Runs stored before this change are not comparable with it: the runtime fingerprint changed.
