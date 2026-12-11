"""Main Agent: Haiku 5.5 at medium effort answers with the read tools and returns a draft.

The draft is held back for the Output Guard. The loop is bounded by the decision and tool caps
(restricted after an `UNCERTAIN` verdict). The last allowed decision is answer-only: the tools
stay defined but the model may not call one, so it answers from the evidence already read. A
reply that still asks for tools then stops as `main_decisions`, and more tool requests than the
cap as `tool_calls`.
A provider refusal or a `refused` draft declines the request; anything that is not a valid draft
stops as `invalid_output`.

Before the loop the published name of the person is read from the profile (a deterministic read
that adds no evidence and that a later get_profile shares) and given in `<person_name>`; when the
profile cannot be read the opening has no name.

The newest earlier exchanges (within the history caps, halved after `UNCERTAIN`), after the
caller's installed summary when it fits too, precede the question as untrusted context. Before
every decision the summary and then the oldest exchanges are dropped until the input fits the Main
input cap; the instructions, the question and every tool call with its result are never dropped.
Tool results are admitted against the room the cap leaves beside the instructions, the bare
question and the calls so far (history counts for nothing, as it is dropped first): a project or
exploration detail that does not fit is shortened to the room by whole case-study blocks (then
named fields), and a list, or a record that cannot be shortened enough, is withheld as
`context_full` (decision 0033). While a later decision may still call tools, room is
kept for its reply (assumed as large as the current one) and an error result of each call left, so
tool results do not stop the run as `context_too_large`.

A draft comes with its `Revision`: the Main conversation that wrote it. When the Output Guard would
replace the draft, it may give that conversation one guard-written note (`revise`); Main then
writes the draft once more in one answer-only decision, under the same budget, deadline and cost
allowance, and that draft is reviewed again (#579).

A skipped read is recovered once (#452): when the first draft is `answered` or
`insufficient_evidence` although no read of this turn returned evidence, and the caps still leave a
decision that may call tools and one after it, the draft is held back and Main gets the guard-
written `READ_FIRST_NOTE` with the tools still allowed. The loop then goes on under the same
decision and tool caps, input cap, budget, deadline and cost allowance; there is never a second
note. The draft it ends with is returned for the unchanged Output Guard review and revise round.
When the recovery yields no usable draft (a refusal, a `refused` draft, invalid output, a limit, the
model or the content unavailable) the held draft and its conversation are returned with the evidence
ledger restored to what it was when the draft was written (empty), so the Output Guard reviews it,
and any revise round redrafts it, against the evidence it was written with: no read of the recovery
can back one of its refs or appear in the result's evidence (the reads stay in the trace). Only a
cancellation still stops the execution. `stage.main` records the attempt as `read_recovery`
(`drafted` or `reverted`; absent when none ran). A `refused` draft, an `UNCERTAIN` turn (two
decisions) and a draft written after any read are never sent back.
"""

from __future__ import annotations

import json
from typing import Any, Final, Literal

from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, SystemMessage, ToolMessage
from pydantic import ValidationError

from llm_agent.context.history import history_block, select_context
from llm_agent.context.tokens import REQUEST_OVERHEAD, message_tokens, request_tokens
from llm_agent.guardrails.input import neutralized, visitor_block
from llm_agent.guardrails.output import READ_FIRST_NOTE, Draft
from llm_agent.models.gateway import ModelUnavailable
from llm_agent.models.replies import reply_text, stop_reason
from llm_agent.pipelines.chat.state import Execution, Revision
from llm_agent.prompts import CHAT_PROMPT, UNCERTAIN_RESTRICTION
from llm_agent.reliability.stops import Cancelled, ExecutionStopped, LimitReached, Unavailable
from llm_agent.schemas import Evidence
from llm_agent.tools.registry import RESULT_RESERVE, TOOL_SPECS

DRAFT_SCHEMA: Final[dict[str, Any]] = {
    "type": "object",
    "properties": {
        "outcome": {"type": "string", "enum": ["answered", "insufficient_evidence", "refused"]},
        "language": {"type": "string", "enum": ["en", "cs"]},
        "text": {"type": "string"},
        "source_refs": {"type": "array", "items": {"type": "string"}},
        "show_contact": {"type": "boolean"},
        "unpublished": {"type": "boolean"},
    },
    "required": ["outcome", "language", "text", "source_refs", "show_contact", "unpublished"],
    "additionalProperties": False,
}


def system_text(*, uncertain: bool) -> str:
    return f"{CHAT_PROMPT}\n{UNCERTAIN_RESTRICTION}" if uncertain else CHAT_PROMPT


class UnusableRevisionError(Exception):
    """The revise decision returned no valid draft: a refusal, a tool request, a `refused` draft
    or anything that is not a draft."""


async def answer(execution: Execution, *, uncertain: bool) -> tuple[Draft, Revision] | None:
    """The draft for the Output Guard with its conversation, or None when the request is declined
    as out of scope."""
    tracer = execution.tracer
    started = tracer.start()
    context = _Context(execution, await execution.tools.person_name(), uncertain=uncertain)
    try:
        result = await _loop(execution, context, uncertain=uncertain)
    except ModelUnavailable as error:
        tracer.finish("stage.main", "error", started, **context.labels(uncertain))
        raise Unavailable("model_unavailable") from error
    except ExecutionStopped as stop:
        tracer.finish("stage.main", stop.reason, started, **context.labels(uncertain))
        raise
    tracer.finish(
        "stage.main",
        "ok",
        started,
        declined=result is None,
        **context.labels(uncertain),
    )
    return result


class _Context:
    """The opening of the Main conversation: the dated, language-tagged question, the published name
    of the person and the question's history."""

    def __init__(self, execution: Execution, name: str | None, *, uncertain: bool) -> None:
        limits = execution.limits
        request = execution.request
        self._summary, self._history = select_context(
            request.history,
            request.summary,
            max_exchanges=limits.history_exchanges,
            max_tokens=limits.uncertain_history_tokens if uncertain else limits.history_tokens,
        )
        # The caller's Europe/Prague calendar day, so "this week" or "recently" has a fixed anchor.
        dated = f"<today>{request.today.isoformat()}</today>\n" if request.today else ""
        # The published profile name, so answers name the person without citing the profile.
        named = f"<person_name>{neutralized(name)}</person_name>\n" if name else ""
        self._head = dated + f"<visitor_language>{execution.language}</visitor_language>\n" + named
        self._question = visitor_block(request.question)
        self._cap = limits.main_input_tokens
        #: What the one recovery of a skipped read did, if one ran (#452).
        self.read_recovery: Literal["drafted", "reverted"] | None = None

    def labels(self, uncertain: bool) -> dict[str, bool | int | str | None]:
        """The stage span's attributes: what of the working context the model was shown."""
        return {
            "uncertain": uncertain,
            "history_exchanges": len(self._history),
            "history_summary": self._summary is not None,
            "read_recovery": self.read_recovery,
        }

    def opening(self) -> HumanMessage:
        history = history_block(self._history, summary=self._summary)
        return HumanMessage(self._head + (f"{history}\n" if history else "") + self._question)

    def room(self, messages: list[BaseMessage]) -> int:
        """The tokens tool results may still add once the history and summary are dropped."""
        bare = HumanMessage(self._head + self._question)
        return self._cap - request_tokens(
            [messages[0], bare, *messages[2:]], TOOL_SPECS, DRAFT_SCHEMA
        )

    def fit(self, messages: list[BaseMessage]) -> None:
        """Drops the summary, then the oldest exchanges, from `messages[1]` until the request fits
        the input cap."""
        while (self._summary or self._history) and self._over(messages):
            if self._summary is not None:
                self._summary = None
            else:
                self._history = self._history[1:]
            messages[1] = self.opening()

    def _over(self, messages: list[BaseMessage]) -> bool:
        return request_tokens(messages, TOOL_SPECS, DRAFT_SCHEMA) > self._cap


async def revise(execution: Execution, revision: Revision, note: str) -> Draft:
    """The draft Main writes once more after the Output Guard's `note`: one answer-only decision.

    The note follows the rejected reply as the last message. Raises `UnusableRevisionError` when the
    reply is no valid draft to show, and lets the gateway's stops (`LimitReached`, `Unavailable`)
    and `ModelUnavailable` pass for the guard to handle.
    """
    limits = execution.limits
    messages = [*revision.messages, HumanMessage(note)]
    revision.fit(messages)
    reply = await execution.gateway.complete(
        "main",
        messages,
        schema=DRAFT_SCHEMA,
        tools=TOOL_SPECS,
        answer_only=True,
        input_cap=limits.main_input_tokens,
        output_cap=limits.main_output_tokens,
        attempt_s=limits.main_attempt_s,
    )
    if stop_reason(reply) in {"refusal", "max_tokens"}:
        raise UnusableRevisionError
    if isinstance(reply, AIMessage) and reply.tool_calls:
        raise UnusableRevisionError
    try:
        draft = _draft(reply_text(reply))
    except Unavailable:
        raise UnusableRevisionError from None
    if draft.outcome == "refused":
        raise UnusableRevisionError
    return draft


#: A draft held back for the recovery of a skipped read, with its conversation and the evidence
#: ledger it was written with.
_Held = tuple[Draft, Revision, list[Evidence]]


async def _loop(
    execution: Execution, context: _Context, *, uncertain: bool
) -> tuple[Draft, Revision] | None:
    messages: list[BaseMessage] = [
        SystemMessage(system_text(uncertain=uncertain)),
        context.opening(),
    ]
    held: list[_Held] = []
    try:
        result = await _decide(execution, context, messages, held, uncertain=uncertain)
    except Cancelled:
        raise
    except (ExecutionStopped, ModelUnavailable):
        if not held:
            raise
        result = None
    if not held:
        return result
    if result is not None:
        context.read_recovery = "drafted"
        return result
    # The recovery ended without a draft: the held draft is reviewed, and may be revised, against
    # the evidence it was written with, so no read of the recovery can back one of its refs.
    draft, revision, ledger = held[0]
    execution.tools.evidence = ledger
    context.read_recovery = "reverted"
    return draft, revision


def _skipped_read(
    execution: Execution, draft: Draft, *, decision: int, decisions: int, room: int
) -> bool:
    """Whether a draft rests on no read of this turn and the caps still leave a decision that may
    call tools (`room` calls) and one after it to answer."""
    return (
        draft.outcome in {"answered", "insufficient_evidence"}
        and not execution.tools.evidence
        and decision + 2 <= decisions
        and room > 0
    )


async def _decide(
    execution: Execution,
    context: _Context,
    messages: list[BaseMessage],
    held: list[_Held],
    *,
    uncertain: bool,
) -> tuple[Draft, Revision] | None:
    """Main's decisions on `messages`. A first draft that skipped every read is put in `held` and
    the loop goes on after `READ_FIRST_NOTE`; after that, a refusal or a `refused` draft returns
    None for the caller to resolve."""
    limits = execution.limits
    decisions = limits.uncertain_main_decisions if uncertain else limits.main_decisions
    tool_cap = limits.uncertain_tool_calls if uncertain else limits.tool_calls
    executed = 0
    for decision in range(1, decisions + 1):
        context.fit(messages)
        reply = await execution.gateway.complete(
            "main",
            messages,
            schema=DRAFT_SCHEMA,
            tools=TOOL_SPECS,
            # The last allowed decision may not ask for tools: it answers from what was read.
            answer_only=decision == decisions,
            input_cap=limits.main_input_tokens,
            output_cap=limits.main_output_tokens,
            attempt_s=limits.main_attempt_s,
        )
        reason = stop_reason(reply)
        if reason == "refusal":
            return None
        if reason == "max_tokens":
            raise Unavailable("invalid_output")
        calls = reply.tool_calls if isinstance(reply, AIMessage) else []
        if not calls:
            draft = _draft(reply_text(reply))
            if draft.outcome == "refused":
                return None
            if held or not _skipped_read(
                execution,
                draft,
                decision=decision,
                decisions=decisions,
                room=tool_cap - executed,
            ):
                return draft, Revision((*messages, reply), context.fit)
            held.append(
                (draft, Revision((*messages, reply), context.fit), list(execution.tools.evidence))
            )
            messages += [reply, HumanMessage(READ_FIRST_NOTE)]
            continue
        if decision == decisions:
            # Only if the provider ignores the answer-only tool choice.
            raise LimitReached("main_decisions")
        if executed + len(calls) > tool_cap:
            raise LimitReached("tool_calls")
        messages.append(reply)
        executed += len(calls)
        room = context.room(messages)
        if decision + 1 < decisions and executed < tool_cap:
            # A later decision may still call tools: keep room for its reply (assumed as large as
            # this one) and an error result of each call it may still make.
            room -= message_tokens([reply]) - REQUEST_OVERHEAD
            room -= RESULT_RESERVE * (tool_cap - executed)
        contents = await execution.tools.call_many(
            [(call["name"], call.get("args") or {}) for call in calls], room=room
        )
        for call, content in zip(calls, contents, strict=True):
            messages.append(ToolMessage(content=content, tool_call_id=str(call.get("id") or "")))
    raise LimitReached("main_decisions")  # pragma: no cover - the loop returns or raises


def _draft(text: str) -> Draft:
    try:
        return Draft.model_validate(json.loads(text))
    except (ValueError, ValidationError) as error:
        raise Unavailable("invalid_output") from error
