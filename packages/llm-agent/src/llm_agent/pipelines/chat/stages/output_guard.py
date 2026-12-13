"""Output Guard: the only producer of a `ChatResult`. No model is called here.

A stopped execution, a blocking verdict (`Verdict.blocks`) and a declined request get fixed EN/CS
responses. A draft is reviewed deterministically: it passes, is repaired by dropping sources that
are not this turn's evidence (from its refs and as source-ref tokens from its text, in any written
form), or is replaced as a whole by the fixed insufficient-evidence response. Whenever the visitor
should ask directly, the contact card is built from a trusted `get_contact` read, never from model
text; if that read fails the result is `unavailable`, so a draft is never shown without its
required card. The card is required for every honest unknown: an `insufficient_evidence` outcome, a
replaced draft and a draft whose `unpublished` flag says the fact the visitor asked for is not
published, even when the model chose `answered`; the card never depends on the outcome choice
alone. It still depends on the model setting that flag: this guard enforces the card from the flag,
it cannot detect an unflagged unknown in free text. An answered draft carries the typed blocks of
the experiences, services and explorations it cites, built from their evidence records; no other
result carries blocks.

A draft that `review` would replace gets one revise round (#579): the guard writes a note from its
finding, the plain-shaped offending refs and this turn's refs (`revise_note`, never echoing model,
tool or visitor text), and Main writes the draft once more in one answer-only decision under the
execution's budget, deadline and cost allowance. The new draft is reviewed again and is shown,
repaired or replaced like the first; there is never a second round. When no model attempt or cost
is left, the deadline has passed, or the revision is unusable or fails, the fixed text replaces
the draft as before. `stage.output` records the final action and finding, whether a revision ran
(`revised`), the first finding (`revise_finding`) and the round's result (`revise_result`); a
`guard.revise` span records the round itself with the same `finding` and `revise_result`."""

from __future__ import annotations

from typing import Literal

from llm_agent.guardrails.output import Draft, Review, review, revise_note
from llm_agent.guardrails.policies import MANIPULATION_CATEGORIES, FixedText, text
from llm_agent.models.gateway import ModelUnavailable
from llm_agent.pipelines.chat.stages.main_agent import UnusableRevisionError, revise
from llm_agent.pipelines.chat.state import ChatState, Execution, Revision
from llm_agent.pipelines.chat.versions import versions
from llm_agent.prompts import system_prompt_texts
from llm_agent.reliability.stops import ExecutionStopped, LimitReached
from llm_agent.schemas import ChatResult, ContactCard, Language, Outcome, Source
from llm_agent.tools.assistant_facts import REPOSITORY_URL


async def finalize(execution: Execution, state: ChatState) -> ChatResult:
    tracer = execution.tracer
    started = tracer.start()
    stopped = state.get("stopped")
    verdict = state.get("verdict")
    draft = state.get("draft")
    action = "fixed"
    finding: str | None = None
    unpublished: bool | None = None
    round_ = _Round()
    if stopped is not None:
        result = stopped_result(execution, stopped)
    elif verdict is not None and verdict.blocks:
        kind: FixedText = (
            "manipulation" if verdict.category in MANIPULATION_CATEGORIES else "out_of_scope"
        )
        result = _fixed(execution, "refused", f"blocked_{verdict.category}", kind)
    elif draft is None:
        result = _fixed(execution, "refused", "declined", "out_of_scope")
    else:
        draft, review_ = await _reviewed_once_more(execution, draft, state.get("revision"), round_)
        result = await _result(execution, draft, review_)
        action, finding = review_.action, review_.finding
        unpublished = draft.unpublished
    tracer.finish(
        "stage.output",
        "ok",
        started,
        action=action,
        outcome=result.outcome,
        finding=finding,
        unpublished=unpublished,
        revised=round_.revised,
        revise_finding=round_.finding,
        revise_result=round_.result,
    )
    return with_trace(execution, result)


def stopped_result(execution: Execution, stopped: ExecutionStopped) -> ChatResult:
    return _fixed(execution, stopped.outcome, stopped.reason, stopped.outcome)


RoundResult = Literal["passed", "repaired", "replaced", "invalid", "failed", "skipped"]

_RESULTS: dict[str, RoundResult] = {"pass": "passed", "repair": "repaired", "replace": "replaced"}


class _Round:
    """What the one revise round did, for `stage.output`."""

    def __init__(self) -> None:
        self.revised = False
        self.finding: str | None = None
        self.result: RoundResult | None = None


async def _review(execution: Execution, draft: Draft) -> Review:
    tools = execution.tools
    evidence = tools.by_ref()
    # The repository link is trusted only once the approved facts that state it were read (#463).
    facts = any(item.tool == "get_assistant_facts" for item in evidence.values())
    return review(
        draft,
        evidence,
        # The contact links are always trusted, the e-mail address only after a contact read (#618).
        contact=await tools.trusted_contact(),
        prompt_texts=system_prompt_texts(),
        trusted_links=(REPOSITORY_URL,) if facts else (),
        # The site's own configured origin is trusted in every turn; unset trusts nothing (#642).
        trusted_sites=(execution.site_origin,) if execution.site_origin else (),
    )


async def _reviewed_once_more(
    execution: Execution, draft: Draft, revision: Revision | None, round_: _Round
) -> tuple[Draft, Review]:
    """The draft to show and its review, after at most one revise round.

    Only a draft `review` would replace is revised, and only once: the revised draft's review is
    final whatever it finds and whatever the draft or a tool result asks for.
    """
    verdict = await _review(execution, draft)
    if verdict.action != "replace" or revision is None:
        return draft, verdict
    tracer = execution.tracer
    started = tracer.start()
    round_.finding = verdict.finding
    attempts = execution.budget.attempts
    note = revise_note(verdict, execution.tools.by_ref())
    try:
        revised = await revise(execution, revision, note)
    except UnusableRevisionError:
        round_.result = "invalid"
    except LimitReached:
        # Refused at admission (no attempt or cost left, past the deadline) or stopped mid-call.
        round_.result = "skipped" if execution.budget.attempts == attempts else "failed"
    except (ExecutionStopped, ModelUnavailable):
        round_.result = "failed"
    else:
        draft, verdict = revised, await _review(execution, revised)
        round_.result = _RESULTS[verdict.action]
    round_.revised = execution.budget.attempts > attempts
    tracer.finish(
        "guard.revise", "ok", started, finding=round_.finding, revise_result=round_.result
    )
    return draft, verdict


async def _result(execution: Execution, draft: Draft, verdict: Review) -> ChatResult:
    """The result of a reviewed draft: shown, repaired, or replaced by the fixed text."""
    tools = execution.tools
    if verdict.action == "replace":
        outcome: Outcome = "insufficient_evidence"
        reason: str | None = "output_replaced"
        language: Language = execution.language
        body = text("insufficient", language)
        refs: tuple[str, ...] = ()
        needs_contact = True
    else:
        outcome = draft.outcome
        reason = None if outcome == "answered" else "insufficient_evidence"
        language = draft.language
        body = verdict.text
        refs = verdict.refs
        # An honest unknown carries the card whichever outcome the model chose for it.
        needs_contact = (
            outcome == "insufficient_evidence" or draft.show_contact or draft.unpublished
        )
    contact: ContactCard | None = None
    if needs_contact:
        contact = tools.contact_card()
        if contact is None and await tools.ensure("get_contact"):
            contact = tools.contact_card()
        if contact is None:
            return _fixed(execution, "unavailable", "content_unavailable", "unavailable")
    evidence = tools.by_ref()
    sources = [
        Source(
            ref=ref,
            kind=evidence[ref].kind,
            record_id=evidence[ref].record_id,
            title=evidence[ref].title,
            href=evidence[ref].href,
        )
        for ref in refs
    ]
    return ChatResult(
        outcome=outcome,
        reason=reason,
        language=language,
        text=body,
        contact=contact,
        sources=sources,
        blocks=tools.blocks(refs) if outcome == "answered" else [],
        evidence=list(tools.evidence),
        usage=execution.budget.usage(),
        trace=[],
        versions=versions(),
    )


def _fixed(execution: Execution, outcome: Outcome, reason: str, kind: FixedText) -> ChatResult:
    return ChatResult(
        outcome=outcome,
        reason=reason,
        language=execution.language,
        text=text(kind, execution.language),
        contact=None,
        sources=[],
        evidence=[],
        usage=execution.budget.usage(),
        trace=[],
        versions=versions(),
    )


def with_trace(execution: Execution, result: ChatResult) -> ChatResult:
    return result.model_copy(
        update={
            "usage": execution.budget.usage(),
            "trace": list(execution.tracer.spans),
            "execution_id": execution.request.execution_id,
            "trace_id": execution.request.trace_id,
        }
    )
