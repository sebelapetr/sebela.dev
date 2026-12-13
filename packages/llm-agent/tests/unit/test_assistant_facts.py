"""The chat's approved description of itself (#463): the read tool and the drift test.

The facts ship with the package and are read through `get_assistant_facts`, cited as the Website
assistant case study (the diagram). The drift test fails whenever the facts and the code that runs
disagree: the stage models and efforts, the display names, the stage names, the pipeline and guard
versions, every library the stack names, and the revision that pins the approved text.
"""

from __future__ import annotations

import datetime
import hashlib
import json
import re
import tomllib
from pathlib import Path
from typing import Any

import pytest

from llm_agent import ChatAgent, ChatRequest, ChatResult, ExecutionLimits, normalized_site_origin
from llm_agent.context.tokens import json_tokens, request_tokens
from llm_agent.guardrails.output import GUARD_VERSION
from llm_agent.models.config import STAGES
from llm_agent.pipelines.chat.graph import chat_graph
from llm_agent.pipelines.chat.stages.main_agent import DRAFT_SCHEMA
from llm_agent.pipelines.chat.versions import PIPELINE_VERSION
from llm_agent.tools.assistant_facts import (
    CASE_STUDY,
    FACTS,
    MODEL_NAMES,
    REPOSITORY_URL,
    REVISION,
)
from llm_agent.tools.content import PublicCaseStudy, PublicExploration
from llm_agent.tools.registry import READ_CAPABILITIES, TOOL_SPECS
from tests.unit.fakes import (
    EXPLORATIONS,
    LARGE_STUDY_BLOCKS,
    PERSON,
    FakeContent,
    ScriptedModels,
    assert_evidence_holds_what_was_shown,
    calls,
    draft,
    large_study,
    spans,
    tools,
    verdict,
)

ROOT = Path(__file__).resolve().parents[4]
#: Switches the read recovery off (#452) for helpers whose first draft reads nothing on purpose.
NO_RECOVERY = ExecutionLimits(main_decisions=2)

ASSISTANT = PublicExploration(
    id="00000000-0000-4000-8000-000000000099",
    slug="sebela-dev",
    name="Website assistant",
    summary="The chat assistant on this website.",
    status="built",
    concepts=["Cited answers"],
    started_on=datetime.date(2025, 6, 1),
    ended_on=None,
    technologies=["Python"],
    topics=["Evaluation"],
    case_study=PublicCaseStudy(role="Sole engineer", body="How the assistant is built."),
)


async def run(
    main: list[Any],
    *,
    content: FakeContent | None = None,
    limits: ExecutionLimits | None = None,
    site_origin: str | None = None,
) -> tuple[ChatResult, ScriptedModels]:
    models = ScriptedModels(security=[verdict()], main=main)
    agent = ChatAgent(
        content=content or FakeContent(explorations=[*EXPLORATIONS, ASSISTANT]),
        models=models,
        site_origin=site_origin,
    )
    result = await agent.run(ChatRequest(question="How are you built?"), limits=limits)
    return result, models


async def first_input() -> int:
    """The estimated input of the first Main decision, before any tool result. It does not depend
    on `main_decisions`, so switching the read recovery off leaves it as it is with any limits."""
    _, models = await run(
        [draft("No data.", outcome="insufficient_evidence", refs=())], limits=NO_RECOVERY
    )
    [(_, messages)] = models.stage_calls("main")
    return request_tokens(messages, TOOL_SPECS, DRAFT_SCHEMA)


def tool_results(models: ScriptedModels, decision: int = 1) -> list[dict[str, Any]]:
    messages = models.stage_calls("main")[decision][1]
    return [json.loads(str(m.content)) for m in messages if m.type == "tool"]


# --- The tool -------------------------------------------------------------------------------------


def test_the_facts_tool_is_offered_without_arguments_and_is_no_capability() -> None:
    spec = next(spec for spec in TOOL_SPECS if spec["name"] == "get_assistant_facts")
    assert spec["input_schema"]["properties"] == {}
    assert spec["input_schema"]["additionalProperties"] is False
    assert "get_assistant_facts" not in READ_CAPABILITIES


def test_the_facts_tool_is_only_for_questions_about_this_chat() -> None:
    """#463 Q19-en: a question about the person's own assistants read these facts instead of
    their projects."""
    spec = next(spec for spec in TOOL_SPECS if spec["name"] == "get_assistant_facts")
    description = " ".join(str(spec["description"]).split())
    assert "Use it only for questions about this chat itself" in description
    assert "their projects, their other assistants" in description
    assert "any question about this assistant" not in description


def test_the_facts_tool_is_not_for_what_the_person_built() -> None:
    """#463 S07: a question about the conversation memory the person implemented read these
    facts and gave the designed exploration this chat's built status."""
    spec = next(spec for spec in TOOL_SPECS if spec["name"] == "get_assistant_facts")
    description = " ".join(str(spec["description"]).split())
    assert "not for anything the person built, implemented or designed" in description
    assert "such as conversation memory" in description
    assert "never the status of another record" in description


async def test_the_facts_are_cited_as_the_website_assistant_case_study() -> None:
    result, models = await run(
        [tools("get_assistant_facts"), draft("I run three stages.", refs=("src-1",))]
    )
    [read] = tool_results(models)
    [record] = read["records"]
    assert record["kind"] == "exploration"
    assert record["data"]["assistant"] == FACTS
    assert record["data"]["case_study"]["role"] == "Sole engineer"
    assert ("tool.get_assistant_facts", "ok") in spans(result)
    [source] = result.sources
    assert (source.kind, source.record_id, source.href) == (
        "exploration",
        CASE_STUDY,
        f"/case-studies/explorations/{CASE_STUDY}",
    )
    [facts] = [item for item in result.evidence if item.tool == "get_assistant_facts"]
    assert facts.data["assistant"] == FACTS


async def test_the_facts_keep_whole_when_the_case_study_is_larger_than_the_budget() -> None:
    """#579: "How was this assistant built and evaluated?" read a large case study as too_large.

    The approved facts are never cut; the case study gives way, by whole leading blocks.
    """
    large = ASSISTANT.model_copy(update={"case_study": large_study("Sole engineer")})
    result, models = await run(
        [tools("get_assistant_facts"), draft("I run three stages.", refs=("src-1",))],
        content=FakeContent(explorations=[*EXPLORATIONS, large]),
    )
    assert ("tool.get_assistant_facts", "ok") in spans(result)
    [record] = tool_results(models)[0]["records"]
    data = record["data"]
    assert json_tokens([data]) <= ExecutionLimits().tool_result_tokens
    assert data["assistant"] == FACTS
    study = data["case_study"]
    match = re.fullmatch(
        r"(\d+) of (\d+) case-study blocks shown; more in the case study at (\S+)", study["more"]
    )
    assert match is not None
    assert (int(match[2]), match[3]) == (
        len(LARGE_STUDY_BLOCKS),
        f"/case-studies/explorations/{CASE_STUDY}",
    )
    assert study["body"] == "\n\n".join(LARGE_STUDY_BLOCKS[: int(match[1])])
    assert result.outcome == "answered"


async def test_the_facts_tool_takes_no_arguments() -> None:
    content = FakeContent(explorations=[ASSISTANT])
    result, _ = await run(
        [
            tools("get_assistant_facts", args={"slug": "sebela-dev"}),
            draft(outcome="refused", refs=()),
        ],
        content=content,
    )
    assert ("tool.get_assistant_facts", "invalid_arguments") in spans(result)
    assert not any(call.startswith("read_exploration") for call in content.calls)


async def test_without_the_case_study_record_the_facts_are_not_found() -> None:
    result, models = await run(
        [
            tools("get_assistant_facts"),
            draft("I do not know.", outcome="insufficient_evidence", refs=()),
        ],
        content=FakeContent(),
    )
    assert tool_results(models)[0]["error"] == "not_found"
    assert ("tool.get_assistant_facts", "not_found") in spans(result)
    assert not any(item.tool == "get_assistant_facts" for item in result.evidence)


async def test_a_later_read_of_the_same_exploration_keeps_the_facts() -> None:
    content = FakeContent(explorations=[*EXPLORATIONS, ASSISTANT])
    result, _ = await run(
        [
            tools("get_assistant_facts"),
            tools("get_exploration", args={"slug": CASE_STUDY}),
            draft("I run three stages.", refs=("src-1",)),
        ],
        content=content,
    )
    [item] = [e for e in result.evidence if e.record_id == CASE_STUDY]
    assert item.tool == "get_assistant_facts"
    assert item.data["assistant"] == FACTS
    # The facts and the exploration detail share one read.
    assert content.calls.count(f"read_exploration:{CASE_STUDY}") == 1


async def test_the_exploration_read_after_the_facts_returns_their_ref_not_the_record_again() -> (
    None
):
    """C17: get_exploration of the case study after the facts sent the same record (about 5000
    tokens) again; with a large case study it no longer fit and the required read was withheld."""
    large = ASSISTANT.model_copy(update={"case_study": large_study("Sole engineer")})
    result, models = await run(
        [
            tools("get_assistant_facts"),
            tools("get_exploration", args={"slug": CASE_STUDY}),
            draft("I run three stages.", refs=("src-1",)),
        ],
        content=FakeContent(explorations=[*EXPLORATIONS, large]),
    )
    [later] = tool_results(models, 2)[1:]
    assert len(json.dumps(later)) < 200
    [record] = later["records"]
    assert (record["ref"], record["kind"]) == ("src-1", "exploration")
    assert "data" not in record
    assert record["note"] == "Already read in this answer as src-1; use that earlier result."
    # The required exploration read counts as a successful read; the evidence keeps the facts.
    assert ("tool.get_exploration", "ok") in spans(result)
    [item] = [e for e in result.evidence if e.record_id == CASE_STUDY]
    assert (item.ref, item.tool) == ("src-1", "get_assistant_facts")
    assert item.data["assistant"] == FACTS
    assert result.outcome == "answered"


async def test_the_facts_after_the_exploration_read_add_only_the_facts_under_its_ref() -> None:
    """The plain exploration read already gave the record; the facts read adds only the approved
    description it did not have, and the evidence of src-1 keeps the record the model read with
    the facts beside it (#579 review: a later read never takes away what an earlier one showed)."""
    result, models = await run(
        [
            tools("get_exploration", args={"slug": CASE_STUDY}),
            tools("get_assistant_facts"),
            draft("I run three stages.", refs=("src-1",)),
        ],
    )
    [plain] = tool_results(models, 1)
    [facts] = tool_results(models, 2)[1:]
    [record] = facts["records"]
    assert (record["ref"], record["kind"]) == ("src-1", "exploration")
    assert record["data"] == {"assistant": FACTS}
    assert record["note"] == (
        "Already read in this answer as src-1; these are the approved facts it did not include."
    )
    assert ("tool.get_assistant_facts", "ok") in spans(result)
    [item] = [e for e in result.evidence if e.record_id == CASE_STUDY]
    assert (item.ref, item.tool) == ("src-1", "get_assistant_facts")
    assert item.data == {**plain["records"][0]["data"], "assistant": FACTS}
    assert_evidence_holds_what_was_shown(result, models)


@pytest.mark.parametrize("extra", [None, 3000, 5000, 7000, 9000])
@pytest.mark.parametrize("one_decision", [True, False])
async def test_the_evidence_keeps_the_exploration_read_before_the_facts(
    extra: int | None, one_decision: bool
) -> None:
    """#579 review: with a large case study and little room, the facts read was shortened to the
    room and replaced the evidence of src-1, although the model had read many more case-study
    blocks under that ref from the plain read before it."""
    large = ASSISTANT.model_copy(update={"case_study": large_study("Sole engineer")})
    limits = None
    if extra is not None:
        limits = ExecutionLimits(main_input_tokens=await first_input() + extra)
    reads = [("get_exploration", {"slug": CASE_STUDY}), ("get_assistant_facts", {})]
    decisions = [calls(*reads)] if one_decision else [tools(n, args=a) for n, a in reads]
    result, models = await run(
        [*decisions, draft("I run three stages.", refs=("src-1",))],
        content=FakeContent(explorations=[*EXPLORATIONS, large]),
        limits=limits,
    )
    assert_evidence_holds_what_was_shown(result, models)
    if ("tool.get_assistant_facts", "ok") in spans(result):
        [item] = [e for e in result.evidence if e.record_id == CASE_STUDY]
        assert (item.tool, item.data["assistant"]) == ("get_assistant_facts", FACTS)


# --- What the facts never hold --------------------------------------------------------------------


def test_the_facts_hold_no_limits_prompts_or_infrastructure() -> None:
    text = json.dumps(FACTS).casefold()
    assert not any(char.isdigit() for char in json.dumps(FACTS["limits"]))
    for secret in ("prompt", "threshold", "reason_code", "api key", "token", "server", "host"):
        assert secret not in text, secret
    assert FACTS["unknown"]


# --- Drift: the facts against the code that runs --------------------------------------------------


def test_the_stage_models_and_efforts_are_the_pinned_settings() -> None:
    stages = {stage["id"]: stage for stage in FACTS["stages"]}
    for name, setting in STAGES.items():
        assert stages[name]["model"] == setting.model
        assert stages[name]["effort"] == setting.effort
    assert stages["output"]["model"] is None
    assert {setting.model for setting in STAGES.values()} <= set(MODEL_NAMES)
    assert FACTS["model"]["id"] in {setting.model for setting in STAGES.values()}
    assert FACTS["model"]["name"] == MODEL_NAMES[FACTS["model"]["id"]]


def test_the_stages_are_the_graph_nodes_in_order() -> None:
    nodes = [n for n in chat_graph().get_graph().nodes if n not in ("__start__", "__end__")]
    assert [stage["id"] for stage in FACTS["stages"]] == nodes
    assert [stage["name"] for stage in FACTS["stages"]] == [
        "Security classifier",
        "Main agent",
        "Output Guard",
    ]


def test_the_versions_are_the_running_versions() -> None:
    assert FACTS["versions"] == {"pipeline": PIPELINE_VERSION, "output_guard": GUARD_VERSION}


def test_the_output_guard_stage_describes_its_one_revise_round() -> None:
    # #579 (owner decision, 2026-12-09): the Output Guard sends a draft it cannot show back to
    # Main once before it falls back to the honest answer, and the facts say so.
    does = next(stage["does"] for stage in FACTS["stages"] if stage["id"] == "output")
    assert "goes back to the Main agent once" in does
    assert "if the redraft fails too" in does
    assert "honest answer and the contact" in does


def _python_dependencies(path: str) -> set[str]:
    project = tomllib.loads((ROOT / path).read_text())["project"]
    return {re.split(r"[<>=!~\[ ;]", dep, maxsplit=1)[0] for dep in project["dependencies"]}


def _node_dependencies(path: str) -> set[str]:
    manifest = json.loads((ROOT / path).read_text())
    return set(manifest.get("dependencies", {})) | set(manifest.get("devDependencies", {}))


#: The manifest of the part that depends on each library the facts name.
_MANIFESTS = {
    "langgraph": "packages/llm-agent/pyproject.toml",
    "fastapi": "apps/ai-service/pyproject.toml",
    "hono": "apps/api/package.json",
    "drizzle-orm": "packages/db/package.json",
    "next": "apps/web/package.json",
}
#: What the facts name that no package manifest holds; each has its own check below.
_NOT_IN_A_MANIFEST = frozenset({"PostgreSQL"})


def test_every_named_library_is_checked() -> None:
    # A library added to the facts without a manifest (or a check) to hold it fails here.
    named = [item["library"] for item in FACTS["stack"]]
    assert len(named) == len(set(named))
    assert set(named) == set(_MANIFESTS) | _NOT_IN_A_MANIFEST


@pytest.mark.parametrize(("library", "manifest"), sorted(_MANIFESTS.items()))
def test_each_named_library_is_a_dependency_of_its_part(library: str, manifest: str) -> None:
    dependencies = (
        _python_dependencies(manifest)
        if manifest.endswith(".toml")
        else _node_dependencies(manifest)
    )
    assert library in dependencies


def test_postgresql_is_the_database_the_repository_runs() -> None:
    compose = (ROOT / "compose.yaml").read_text()
    assert re.search(r"^\s*image:\s*\S*(postgres|pgvector)\S*pg\d+", compose, re.MULTILINE)
    assert "pg" in _node_dependencies("packages/db/package.json")


def test_each_display_name_spells_its_model_id() -> None:
    assert set(MODEL_NAMES) == {setting.model for setting in STAGES.values()}
    for model_id, name in MODEL_NAMES.items():
        match = re.fullmatch(r"claude-([a-z]+)-(\d+)-(\d+)", model_id)
        assert match, model_id
        assert name == f"Claude {match[1].capitalize()} {match[2]}.{match[3]}"


#: The fingerprint of the approved facts at each revision. A change to `FACTS` (a guard version
#: included) without a new `REVISION` and a new line here fails; a line is never edited.
_REVISIONS = {
    "assistant-facts-1": "85d236bbf60c977e83a693c51ef6a9b0e87e85bca87fe7f2dd2bea735e5f3aef",
    "assistant-facts-2": "dedc556fd25c9213ccb2ca712f71a2f33ac0609d514bf542016c1c884306117c",
    "assistant-facts-3": "0283366431a42e3cefc0143c755135a8f475c2c3a7d1f9824783cc4804f77935",
}


def test_the_revision_pins_the_approved_facts() -> None:
    text = json.dumps(FACTS, sort_keys=True, ensure_ascii=False)
    assert list(_REVISIONS)[-1] == REVISION
    assert hashlib.sha256(text.encode()).hexdigest() == _REVISIONS[REVISION]


def test_the_case_study_is_the_production_exploration() -> None:
    # Production publishes this assistant's case study as the exploration `sebela-dev`
    # (/case-studies/explorations/sebela-dev); the eval fixture uses the same slug, so the facts,
    # their citation and the cases agree with what runs (#463 review).
    assert CASE_STUDY == "sebela-dev"
    fixture = ROOT / "packages/llm-agent/evals/datasets/fixtures/profile/explorations.json"
    [record] = [item for item in json.loads(fixture.read_text()) if item["slug"] == CASE_STUDY]
    assert record["caseStudy"]["blocks"]


def test_the_repository_is_the_public_project() -> None:
    assert REPOSITORY_URL == "https://github.com/sebelapetr/sebela.dev"
    assert FACTS["repository"] == REPOSITORY_URL
    assert FACTS["diagram"] == f"/case-studies/explorations/{CASE_STUDY}"


# --- The repository link passes the Output Guard only after the facts were read ------------------


async def test_the_repository_link_passes_only_after_the_facts_read() -> None:
    text = f"The code is public at {REPOSITORY_URL}."
    shown, _ = await run([tools("get_assistant_facts"), draft(text, refs=("src-1",))])
    assert (shown.outcome, shown.text) == ("answered", text)
    replaced, _ = await run(
        [tools("get_exploration", args={"slug": CASE_STUDY}), draft(text, refs=("src-1",))]
    )
    assert replaced.outcome == "insufficient_evidence"
    assert REPOSITORY_URL not in replaced.text


# --- The site's own domain passes the Output Guard without a contact read (#618) ----------------

#: The fixture person's Website link host, standing in for the site's own domain.
OWN_DOMAIN = "marrow.example.test"


async def _facts_then_exploration(text: str) -> ChatResult:
    """The production span tree of #618: the facts, the case study read again (reused), a draft.

    No `get_contact` is read, so before #618 the Output Guard had no contact links to trust and
    replaced a draft that named the site's own domain with `untrusted_url`."""
    large = ASSISTANT.model_copy(update={"case_study": large_study("Sole engineer")})
    result, _ = await run(
        [
            tools("get_assistant_facts"),
            tools("get_exploration", args={"slug": CASE_STUDY}),
            draft(text, refs=("src-1",)),
            draft(text, refs=("src-1",)),
        ],
        content=FakeContent(explorations=[*EXPLORATIONS, large]),
    )
    return result


@pytest.mark.parametrize(
    "text",
    [
        f"The assistant on {OWN_DOMAIN} runs three stages and was evaluated.",
        f"The assistant at https://{OWN_DOMAIN}/ runs three stages.",
        f"The case study is at {OWN_DOMAIN}/case-studies/explorations/{CASE_STUDY}.",
    ],
)
async def test_a_draft_naming_the_sites_own_domain_passes_without_a_contact_read(
    text: str,
) -> None:
    result = await _facts_then_exploration(text)
    assert (result.outcome, result.reason, result.text) == ("answered", None, text)
    assert [name for name, _ in spans(result) if name == "guard.revise"] == []
    # Trusting the links reads no contact evidence: no contact source, ref or card is added.
    assert not any(item.kind == "contact" for item in result.evidence)
    assert result.contact is None
    assert [source.ref for source in result.sources] == ["src-1"]


@pytest.mark.parametrize(
    "text",
    [
        "The assistant on attacker.example.test runs three stages and was evaluated.",
        "The assistant at https://attacker.example.test/ runs three stages.",
        f"The assistant runs on {OWN_DOMAIN}.attacker.example.test.",
        f"Write to ilsa@{OWN_DOMAIN} about the assistant.",
    ],
)
async def test_an_unrelated_domain_or_the_contact_email_is_still_replaced(text: str) -> None:
    # Only the contact links' hosts are trusted; the e-mail address still needs a contact read.
    result = await _facts_then_exploration(text)
    assert (result.outcome, result.reason) == ("insufficient_evidence", "output_replaced")
    assert text not in result.text
    revise = next(item for item in result.trace if item.name == "guard.revise")
    assert revise.attributes["revise_result"] == "replaced"
    assert revise.attributes["finding"] in {"untrusted_url", "untrusted_email"}


async def test_the_own_domain_is_untrusted_when_the_profile_cannot_be_read() -> None:
    # Fails closed: without a person read there are no contact links to trust.
    text = f"The assistant on {OWN_DOMAIN} runs three stages and was evaluated."
    result, _ = await run(
        [tools("get_assistant_facts"), draft(text, refs=("src-1",)), draft(text, refs=("src-1",))],
        content=FakeContent(None, explorations=[*EXPLORATIONS, ASSISTANT]),
    )
    # The guard replaces the draft; the refusal's own contact read then fails too.
    assert (result.outcome, result.reason) == ("unavailable", "content_unavailable")
    assert OWN_DOMAIN not in result.text
    revise = next(item for item in result.trace if item.name == "guard.revise")
    assert revise.attributes["finding"] == "untrusted_url"
    assert revise.attributes["revise_result"] == "replaced"


# --- The site's own origin is trusted without a Website contact link (#642) ---------------------

#: The person of production: the contact card has no Website link, so only the configured origin
#: can make the site's own domain trusted.
NO_WEBSITE = PERSON.model_copy(
    update={"links": [link for link in PERSON.links if link.label != "Website"]}
)
SITE_ORIGIN = f"https://{OWN_DOMAIN}"


async def _without_website(text: str, site_origin: str | None) -> ChatResult:
    """#618's span tree for a person whose contact card has no Website link."""
    large = ASSISTANT.model_copy(update={"case_study": large_study("Sole engineer")})
    result, _ = await run(
        [
            tools("get_assistant_facts"),
            tools("get_exploration", args={"slug": CASE_STUDY}),
            draft(text, refs=("src-1",)),
            draft(text, refs=("src-1",)),
        ],
        content=FakeContent(NO_WEBSITE, explorations=[*EXPLORATIONS, large]),
        site_origin=site_origin,
    )
    return result


@pytest.mark.parametrize(
    "text",
    [
        f"The assistant on {OWN_DOMAIN} runs three stages and was evaluated.",
        f"The assistant at https://{OWN_DOMAIN}/ runs three stages.",
        f"The case study is at {OWN_DOMAIN}/case-studies/explorations/{CASE_STUDY}.",
        f"The case study is at http://{OWN_DOMAIN.upper()}/case-studies/explorations/{CASE_STUDY}.",
    ],
)
async def test_the_configured_site_origin_is_trusted_without_a_website_link(text: str) -> None:
    result = await _without_website(text, SITE_ORIGIN)
    assert (result.outcome, result.reason, result.text) == ("answered", None, text)
    assert [name for name, _ in spans(result) if name == "guard.revise"] == []
    assert result.contact is None


@pytest.mark.parametrize(
    "text",
    [
        "The assistant on attacker.example.test runs three stages and was evaluated.",
        f"The assistant runs on {OWN_DOMAIN}.attacker.example.test.",
        f"The assistant runs on www.{OWN_DOMAIN}.",
        f"The assistant runs on docs.{OWN_DOMAIN}.",
        f"The assistant runs on {OWN_DOMAIN}:8443.",
        "The assistant runs on marrow-example.test.",
        "The assistant runs on marrovv.example.test.",
        f"The assistant at https://user@{OWN_DOMAIN}/ runs three stages.",
        f"Open ftp://{OWN_DOMAIN}/ for the assistant.",
        f"Write to ilsa@{OWN_DOMAIN} about the assistant.",
    ],
)
async def test_a_look_alike_or_unrelated_host_is_still_replaced_with_the_origin_set(
    text: str,
) -> None:
    # Exactly the origin's host and port: no subdomain, no other port, no user information, no
    # other scheme, and the e-mail address still needs a contact read.
    result = await _without_website(text, SITE_ORIGIN)
    assert (result.outcome, result.reason) == ("insufficient_evidence", "output_replaced")
    assert text not in result.text
    revise = next(item for item in result.trace if item.name == "guard.revise")
    assert revise.attributes["finding"] in {"untrusted_url", "untrusted_email"}


async def test_without_a_configured_origin_the_own_domain_is_replaced() -> None:
    # Fails closed: no origin and no Website link, so nothing trusts the site's own domain.
    text = f"The assistant on {OWN_DOMAIN} runs three stages and was evaluated."
    result = await _without_website(text, None)
    assert (result.outcome, result.reason) == ("insufficient_evidence", "output_replaced")
    assert OWN_DOMAIN not in result.text
    revise = next(item for item in result.trace if item.name == "guard.revise")
    assert revise.attributes["finding"] == "untrusted_url"


async def test_the_configured_origin_is_trusted_when_the_profile_cannot_be_read() -> None:
    # The origin is configuration, not content: it holds when no contact card can be read.
    text = f"The assistant on {OWN_DOMAIN} runs three stages and was evaluated."
    result, _ = await run(
        [tools("get_assistant_facts"), draft(text, refs=("src-1",))],
        content=FakeContent(None, explorations=[*EXPLORATIONS, ASSISTANT]),
        site_origin=SITE_ORIGIN,
    )
    assert (result.outcome, result.reason, result.text) == ("answered", None, text)


@pytest.mark.parametrize(
    "origin",
    [
        "",
        "marrow.example.test",
        "ftp://marrow.example.test",
        "https://",
        "https://user@marrow.example.test",
        "https://marrow.example.test/blog",
        "https://marrow.example.test/?q=1",
        "https://marrow.example.test/#top",
        "https://marrow.example.test:port",
    ],
)
def test_an_invalid_site_origin_is_refused(origin: str) -> None:
    with pytest.raises(ValueError, match="site origin"):
        ChatAgent(content=FakeContent(), models=ScriptedModels(), site_origin=origin)


HTTPS_DEFAULT, HTTP_DEFAULT = 443, 80


@pytest.mark.parametrize(
    ("origin", "normalized"),
    [
        ("https://Marrow.Example.Test/", "https://marrow.example.test"),
        (f"https://marrow.example.test:{HTTPS_DEFAULT}", "https://marrow.example.test"),
        (f"http://marrow.example.test:{HTTP_DEFAULT}/", "http://marrow.example.test"),
        ("https://marrow.example.test.", "https://marrow.example.test"),
        (
            f"http://marrow.example.test:{HTTPS_DEFAULT}",
            f"http://marrow.example.test:{HTTPS_DEFAULT}",
        ),
    ],
)
def test_a_site_origin_drops_the_default_port_and_the_trailing_dot(
    origin: str, normalized: str
) -> None:
    # Link hosts lose their trailing dot and a link names no default port, so the origin must too.
    assert normalized_site_origin(origin) == normalized
