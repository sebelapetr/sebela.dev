# 0033 — A detail read is fitted to the room, and a record already read is a short reference

Status: accepted
Date: 2026-12-11

## Decision

By the owner's decisions on [#579](https://github.com/sebelapetr/sebela.dev/issues/579) of 2026-12-11 (2a and 2b), a detail read no longer fails because earlier results of the turn used the room, and the model is not sent a record it has already read. This refines the first bullet of [0032](0032-large-case-studies-and-one-revise-round.md), which withheld a fitted detail read as `context_full` whenever it did not fit the room.

- **A detail read is fitted to the room (2b).** A `get_project`, `get_exploration` or `get_assistant_facts` result that does not fit the room the next Main input leaves under its cap ([0031](0031-main-input-cap-24000.md)) is shortened to that room the same way as to the result cap: whole case-study blocks with the `more` note, then the largest optional own fields, named in `left_out` (`packages/llm-agent`, `tools/registry.py`). Each round lowers the record budget to the size the record was shown at, less the excess, so it ends in a few rounds. It is withheld as `context_full` only when not even the bare record fits. A list is still never shortened, and is withheld when it does not fit.
- **Left-out fields are explained.** A result with `left_out` carries a `left_out_note`: the fields are published but not shown to fit this answer, and the model must not say they are unpublished. The note is in the result, not in the chat prompt.
- **A record already read is a short reference (2a).** A detail read of a record an earlier detail read of the turn (or `get_assistant_facts`) already gave the model returns only a short ok note naming that `src-N`. It counts as a successful read and never replaces the evidence of that ref. The one exception is `get_assistant_facts` after a plain `get_exploration` of the case study: the plain read never holds the approved facts, so the result is only the facts under the same ref, and the ref's evidence gains them beside the record.
- **The evidence of a ref holds everything shown under it.** A detail read supersedes the list summary of the same record, and a list read after the detail shows its own summary under that ref; in both orders the evidence keeps the detail and restores the fields the detail left out as the summary showed them.
- **Nothing is loosened.** The 24,000-token Main input cap, the 5,000-token result cap, the token estimator and every check stay unchanged; the Output Guard is not loosened.

## Why

- A turn that read a list first, or one other record, could leave too little room for a detail read; the read was then withheld and the answer lost the record the question was about, although a shorter case study would have fit (eval C17, C19, C20, C29, C32, C33).
- A repeated detail read sent the whole record again and used the room the next read needed. The model already has the record under its ref, so a reference is enough.
- The evidence is what the Output Guard and the source cards check the answer against. A later, shorter read that replaced it would let an answer citing something the model was shown fail the checks, or lose the summary a card needs. Deciding which of two reads is "fuller" by token counts is wrong, because fitted results are not nested: a shortened facts read may drop blocks the plain read showed.

## Rejected

- Keeping 0032's rule that a fitted detail read is withheld as `context_full` when it does not fit the room. It refuses a record that a shorter case study would have answered.
- Replacing the evidence of a ref with a fuller later read, chosen by token counts. Fitted results are not nested, so the larger one need not contain the smaller.
- Explaining `left_out` in the chat prompt. It would change the prompt fingerprint for a note only results with left-out fields need.
- Raising either cap or changing the estimator.

## Consequences

- The runtime fingerprint changed; the tools and the chat prompt did not. Runs stored before this change are not regradable on the new subject.
- The unit tests compare every record shown to the model with the evidence of its ref (`tests/unit/fakes.py`, `assert_evidence_holds_what_was_shown`).
