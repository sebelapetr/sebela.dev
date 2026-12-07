"""The chat's approved description of itself (#463): the read tool and the drift test.

The facts ship with the package and are read through `get_assistant_facts`, cited as the Website
assistant case study (the diagram). The drift test fails whenever the facts and the code that runs
disagree: the stage models and efforts, the stage names, the pipeline and guard versions, and the
main libraries the stack names.
"""

from __future__ import annotations

import datetime
import json
import re
import tomllib
from pathlib import Path
from typing import Any

import pytest

from llm_agent import ChatAgent, ChatRequest, ChatResult
from llm_agent.guardrails.output import GUARD_VERSION
from llm_agent.models.config import STAGES
from llm_agent.pipelines.chat.graph import chat_graph
from llm_agent.pipelines.chat.versions import PIPELINE_VERSION
from llm_agent.tools.assistant_facts import (
    CASE_STUDY,
    FACTS,
    MODEL_NAMES,
    REPOSITORY_URL,
)
from llm_agent.tools.content import PublicCaseStudy, PublicExploration
from llm_agent.tools.registry import READ_CAPABILITIES, TOOL_SPECS
from tests.unit.fakes import (
    EXPLORATIONS,
    FakeContent,
    ScriptedModels,
    draft,
    spans,
    tools,
    verdict,
)

ROOT = Path(__file__).resolve().parents[4]

ASSISTANT = PublicExploration(
    id="00000000-0000-4000-8000-000000000099",
    slug="website-assistant",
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
    main: list[Any], *, content: FakeContent | None = None
) -> tuple[ChatResult, ScriptedModels]:
    models = ScriptedModels(security=[verdict()], main=main)
    agent = ChatAgent(
        content=content or FakeContent(explorations=[*EXPLORATIONS, ASSISTANT]), models=models
    )
    result = await agent.run(ChatRequest(question="How are you built?"))
    return result, models


def tool_results(models: ScriptedModels, decision: int = 1) -> list[dict[str, Any]]:
    messages = models.stage_calls("main")[decision][1]
    return [json.loads(str(m.content)) for m in messages if m.type == "tool"]


# --- The tool -------------------------------------------------------------------------------------


def test_the_facts_tool_is_offered_without_arguments_and_is_no_capability() -> None:
    spec = next(spec for spec in TOOL_SPECS if spec["name"] == "get_assistant_facts")
    assert spec["input_schema"]["properties"] == {}
    assert spec["input_schema"]["additionalProperties"] is False
    assert "get_assistant_facts" not in READ_CAPABILITIES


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


async def test_the_facts_tool_takes_no_arguments() -> None:
    content = FakeContent(explorations=[ASSISTANT])
    result, _ = await run(
        [
            tools("get_assistant_facts", args={"slug": "website-assistant"}),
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
            tools("list_explorations"),
            draft("I run three stages.", refs=("src-1",)),
        ],
        content=content,
    )
    [item] = [e for e in result.evidence if e.record_id == CASE_STUDY]
    assert item.tool == "get_assistant_facts"
    assert item.data["assistant"] == FACTS
    # The facts and the exploration detail share one read.
    assert content.calls.count(f"read_exploration:{CASE_STUDY}") == 1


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


def _python_dependencies(path: str) -> set[str]:
    project = tomllib.loads((ROOT / path).read_text())["project"]
    return {re.split(r"[<>=!~\[ ;]", dep, maxsplit=1)[0] for dep in project["dependencies"]}


def _node_dependencies(path: str) -> set[str]:
    manifest = json.loads((ROOT / path).read_text())
    return set(manifest.get("dependencies", {})) | set(manifest.get("devDependencies", {}))


@pytest.mark.parametrize(
    ("library", "manifest"),
    [
        ("langgraph", "packages/llm-agent/pyproject.toml"),
        ("fastapi", "apps/ai-service/pyproject.toml"),
        ("hono", "apps/api/package.json"),
        ("drizzle-orm", "packages/db/package.json"),
        ("next", "apps/web/package.json"),
    ],
)
def test_each_named_library_is_a_dependency_of_its_part(library: str, manifest: str) -> None:
    named = {item["library"] for item in FACTS["stack"]}
    assert library in named
    dependencies = (
        _python_dependencies(manifest)
        if manifest.endswith(".toml")
        else _node_dependencies(manifest)
    )
    assert library in dependencies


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
