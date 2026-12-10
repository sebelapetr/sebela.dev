"""The chat's approved description of itself (#463), read through `get_assistant_facts`.

The owner approved these facts (option C on #463, recorded at
https://github.com/sebelapetr/sebela.dev/issues/463#issuecomment-7493795284) as the only source for
questions about this assistant: what it is built with, which model runs it and how a question
passes through it. Revision `assistant-facts-3`, which names `output-guard-8` and the Output
Guard's one revise round, follows the owner's decision on #579 of 2026-12-09. The model and
effort of each stage come from the pinned settings (`STAGES`) and the Output Guard's version from
the guard itself; the pipeline version, the stage list and the named libraries are written here
and checked against the code and the dependency manifests by `tests/unit/test_assistant_facts.py`,
so the facts cannot drift from what runs; that test also pins the text of `FACTS` to `REVISION`.
The pipeline version is stated, not imported, because the pipeline's versions import the tool
specifications that import this module.

The facts describe the architecture at the level of the public repository and nothing more: no
instructions, guard rules, classifier categories, limit values, keys or infrastructure. A fact not
stated here is unknown to the assistant. The facts are cited as the Website assistant exploration
(`sebela-dev`, its slug in production), whose case study is the architecture diagram; a change to
the facts bumps `REVISION` and needs the owner's approval like any change to the chat's behaviour.
"""

from __future__ import annotations

from typing import Any, Final

from llm_agent.guardrails.output import GUARD_VERSION
from llm_agent.models.config import HAIKU, STAGES

#: The revision of the approved description; bumped with every change to `FACTS`.
REVISION: Final = "assistant-facts-3"
#: The public repository of this website and its assistant.
REPOSITORY_URL: Final = "https://github.com/sebelapetr/sebela.dev"
#: The slug of the exploration whose case study describes this assistant; the facts are cited as
#: that record and its case study is the diagram.
CASE_STUDY: Final = "sebela-dev"
#: The model provider.
PROVIDER: Final = "Anthropic"
#: The display name of each pinned model; the drift test requires one for every stage's model.
MODEL_NAMES: Final[dict[str, str]] = {HAIKU: "Claude Haiku 5.5"}
#: The pipeline version this description covers; equal to `PIPELINE_VERSION` (drift test).
_PIPELINE_VERSION: Final = "chat-1"

_SECURITY = STAGES["security"]
_MAIN = STAGES["main"]

FACTS: Final[dict[str, Any]] = {
    "revision": REVISION,
    "what": (
        "The chat on this website is an assistant that answers visitors' questions about the"
        " owner's published work. It is one of the owner's portfolio projects, and its code is"
        " public."
    ),
    "repository": REPOSITORY_URL,
    "diagram": f"/case-studies/explorations/{CASE_STUDY}",
    "stack": [
        {"part": "Chat agent", "language": "Python", "library": "langgraph"},
        {"part": "AI service", "language": "Python", "library": "fastapi"},
        {"part": "Content API", "language": "TypeScript", "library": "hono"},
        {"part": "Database access", "language": "TypeScript", "library": "drizzle-orm"},
        {"part": "Website", "language": "TypeScript", "library": "next"},
        {"part": "Database", "language": "SQL", "library": "PostgreSQL"},
    ],
    "model": {"provider": PROVIDER, "name": MODEL_NAMES[_MAIN.model], "id": _MAIN.model},
    "stages": [
        {
            "id": "security",
            "name": "Security classifier",
            "model": _SECURITY.model,
            "effort": _SECURITY.effort,
            "does": "Screens each question before anything is read and stops abuse.",
        },
        {
            "id": "main",
            "name": "Main agent",
            "model": _MAIN.model,
            "effort": _MAIN.effort,
            "does": (
                "Reads the published records through read-only tools and drafts an answer"
                " that cites the records it uses."
            ),
        },
        {
            "id": "output",
            "name": "Output Guard",
            "model": None,
            "effort": None,
            "does": (
                "Deterministic code, no model: checks the draft's citations and links. A draft it"
                " cannot show goes back to the Main agent once, with the check's findings; if the"
                " redraft fails too, it is replaced with an honest answer and the contact."
            ),
        },
    ],
    "conversation": (
        "Long conversations are compacted: older turns are summarised so a follow-up question"
        " keeps its context."
    ),
    "limits": (
        "Each answer has a cost budget, and visitors have rate limits; their values are not"
        " published."
    ),
    "answers": (
        "Answers come only from the owner's published records and cite their sources; the"
        " assistant cannot write or change any record."
    ),
    "versions": {"pipeline": _PIPELINE_VERSION, "output_guard": GUARD_VERSION},
    "unknown": (
        "Anything not stated in these facts is unknown to the assistant; it says so instead of"
        " guessing."
    ),
}
