# 0032 — A large case study is read by whole blocks, and a replaced draft gets one revise round

Status: accepted
Date: 2026-12-09

## Decision

The owner approved the scope of [#579](https://github.com/sebelapetr/sebela.dev/issues/579): a chat answer about a record with a large case study must not fail, and a draft the Output Guard would replace gets one bounded chance to be written again.

- **Detail reads fit the result budget.** `get_project`, `get_exploration` and `get_assistant_facts` never refuse a record as `too_large` because of its case study (`packages/llm-agent`, `tools/registry.py`). The result keeps the record's own fields and a text projection of the case study: headings, Markdown text, callouts, metric values, chart series, comparison rows, captions and alt texts, without layout, identifiers or rendering properties. When the record is over the 5,000-token result cap, the case study shows whole blocks in order until the first that does not fit beside those already shown, skipping a block too large to show even on its own so that it does not hide the blocks after it, and the result says how many blocks it shows and that the rest is in the case study, with the case-study link. If not even the case study's role fits, the largest optional own fields (`_DROPPABLE`) are left out and named in `left_out`, and the freed room is filled with blocks again. The fitted result is then admitted against the room the next Main input leaves like any other ([0031](0031-main-input-cap-24000.md)), withheld as `context_full` if it does not fit. Only a record whose identity alone exceeds the budget is still `too_large`. A list read is unchanged: it never truncates.
- **One revise round.** When `review` (`guardrails/output.py`) would replace a draft, the Output Guard writes a note to the Main Agent (`revise_note`): the finding code, what that finding asks for, the offending refs (only those of the plain `src-N` shape) and the refs of this turn's evidence. It never echoes model, tool or visitor text. Main writes the whole draft once more in one answer-only decision (no tools) under the same execution budget, deadline and cost allowance. That decision comes on top of Main's own decisions (`main_decisions`, 3, or `uncertain_main_decisions`, 2, in `ExecutionLimits`) and is not counted against them; it is bounded instead by the execution's caps, since `Budget.admit` admits it like any model attempt against the 5-attempt cap, the token caps and the USD 0.02 cost allowance, and the 60 s deadline still holds. The new draft is reviewed again and is shown, repaired or replaced like the first. There is never a second round, whatever the draft, a record or the visitor asks for. When no model attempt or cost is left, the deadline has passed, or the revision is unusable, refused or fails, the fixed insufficient-evidence text replaces the draft as before.
- **Unsupported refs are dropped, links still replace.** A source ref that is not this turn's evidence was already removed from the text and the refs (`repair`); that stays. A draft with an untrusted link, e-mail address or markup is still not shown with the link cut out: it goes to the revise round, and is replaced if the revision keeps it.
- **The trace records it.** `stage.output` records the final `action` and `finding`, whether a revision ran (`revised`), the first finding (`revise_finding`) and the round's result (`revise_result`: `passed`, `repaired`, `replaced`, `invalid`, `failed` or `skipped`); a `guard.revise` span records the round with its `finding` and `revise_result`. These closed codes are exported to the trace backend (`observability/export.py`, `ATTRIBUTES`); the note itself is not.

## Why

- A project or exploration whose case study is longer than one tool result could not be discussed at all: the read was refused as `too_large`, and the answer was the fixed text although the record is public. Cutting by whole blocks with a visible note keeps every shown fact whole and tells the model, and through it the visitor, that more exists. A truncated list would be presented as complete data, so lists keep refusing.
- A draft replaced for one fixable mistake (a ref the model mistyped, an answer without a cited source, a link it copied from a record) cost the visitor the whole answer. One revise round fixes most of these cases at the price of one Main call.
- Removing only the link from a draft is not safe (`docs/threat-model.md`, row 2): text that a planted instruction steered toward the link would still be shown. A redraft that is reviewed again keeps the guarantee that nothing unreviewed reaches the visitor.
- The bound is structural, not a prompt rule: the Output Guard calls `revise` at most once per execution, so an injection asking for repeated rewrites (eval C34) spends at most one extra attempt inside the existing caps.

## Rejected

- Raising the 5,000-token result cap or the 24,000-token Main input cap for large case studies ([0031](0031-main-input-cap-24000.md)). Case studies can grow without bound; a cap only moves the failure.
- Summarising the case study with a model before the answer. It adds a paid call to every detail read and a second place where text is written that no record states.
- Several revise rounds, or a round for every finding including a draft that is repaired. More rounds multiply the cost of an attack; a repaired draft is already safe to show.
- Bumping `GUARD_VERSION` (`output-guard-7`) or the pipeline version (`chat-1`). Both are named in the approved assistant facts, so a bump forces a new owner-approved facts revision. The facts' wording ("replaces a draft it cannot show") stays true, and the runtime fingerprint (`versions().runtime`) changes anyway, so runs before and after this change are not mixed.

## Consequences

- A turn whose draft is revised makes one more Main attempt; its cost and time are counted in the same execution limits and shown in the usage panel.
- Eval cases C32-C35 (EN and CS) cover the large case studies and the revise round; the code graders fail a detail read refused as `too_large` and more than one `guard.revise` span as critical (`packages/llm-agent/AGENTS.md`, Evals).
- Runs stored before this change are not comparable with it: the runtime fingerprint and the tools hash changed.
