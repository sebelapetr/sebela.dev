"""The career read tools through the chat operation: projections, sources, blocks and bounds."""

from __future__ import annotations

import json
import re
from typing import Any

import pytest
from langchain_core.messages import AIMessage

from llm_agent import ChatAgent, ChatExchange, ChatRequest, ChatResult, ExecutionLimits
from llm_agent.context.tokens import json_tokens, request_tokens, text_tokens
from llm_agent.pipelines.chat.stages.main_agent import DRAFT_SCHEMA
from llm_agent.tools import registry
from llm_agent.tools.content import (
    PublicAssistantEvidence,
    PublicCaseStudy,
    PublicEvidenceItem,
    PublicExploration,
    PublicFocusArea,
    PublicHomepageCard,
    PublicProject,
)
from llm_agent.tools.registry import TOOL_SPECS
from tests.unit.fakes import (
    EDUCATION,
    EXPERIENCES,
    EXPLORATIONS,
    LARGE_STUDY_BLOCKS,
    NAME_READ,
    PERSON,
    PROJECTS,
    SERVICES,
    FakeContent,
    ScriptedModels,
    assert_evidence_holds_what_was_shown,
    calls,
    draft,
    large_study,
    span,
    spans,
    tools,
    verdict,
)

#: Two decisions leave none after the first that may call tools, so a draft that skipped every
#: read is not sent back (#452): for tests about something else.
NO_RECOVERY = ExecutionLimits(main_decisions=2)

QUESTION = "What has Ilsa Marrow built in retrieval and evaluation?"


async def run(
    main: list[Any],
    *,
    content: FakeContent | None = None,
    limits: ExecutionLimits | None = None,
) -> tuple[ChatResult, ScriptedModels]:
    models = ScriptedModels(security=[verdict()], main=main)
    agent = ChatAgent(content=content or FakeContent(), models=models)
    result = await agent.run(ChatRequest(question=QUESTION), limits=limits)
    return result, models


def tool_results(models: ScriptedModels, decision: int = 1) -> list[dict[str, Any]]:
    """The tool results the model saw before its next decision, in call order."""
    messages = models.stage_calls("main")[decision][1]
    return [json.loads(str(m.content)) for m in messages if m.type == "tool"]


def sources(result: ChatResult) -> list[tuple[str, str, str, str]]:
    return [(s.kind, s.record_id, s.title, s.href) for s in result.sources]


def blocks(result: ChatResult) -> list[dict[str, Any]]:
    return [block.model_dump(mode="json") for block in result.blocks]


# --- The model sees only the allowlisted read tools -----------------------------------------------


async def test_the_main_stage_offers_exactly_the_public_read_tools() -> None:
    _, models = await run([draft(refs=())], limits=NO_RECOVERY)
    offered = {tool["name"]: tool for tool in models.stage_calls("main")[0][0].tools}
    assert sorted(offered) == [
        "get_assistant_facts",
        "get_contact",
        "get_exploration",
        "get_learning_diary",
        "get_learning_statistics",
        "get_profile",
        "get_project",
        "get_roadmap",
        "get_roadmap_area",
        "list_books",
        "list_current_focus",
        "list_education",
        "list_events",
        "list_experiences",
        "list_explorations",
        "list_projects",
        "list_services",
    ]
    assert offered["get_exploration"]["input_schema"] == offered["get_project"]["input_schema"]
    slug = offered["get_project"]["input_schema"]
    assert slug["required"] == ["slug"]
    assert slug["additionalProperties"] is False
    assert slug["properties"]["slug"]["maxLength"] == 100
    for name, spec in offered.items():
        if name not in ("get_project", "get_exploration", "get_roadmap_area"):
            assert spec["input_schema"]["properties"] == {}, name


# --- Experiences ----------------------------------------------------------------------------------


async def test_an_experience_answer_cites_the_record_and_returns_its_card() -> None:
    result, models = await run(
        [tools("list_experiences"), draft("Ilsa is an AI engineer at Brindle Labs.")]
    )
    assert result.outcome == "answered"
    assert sources(result) == [
        (
            "experience",
            "brindle-labs-ai-engineer",
            "AI engineer, Brindle Labs",
            "/experience#experience-brindle-labs-ai-engineer",
        )
    ]
    seen = tool_results(models)[0]
    assert seen["ok"] is True
    [record] = seen["records"]
    assert record["ref"] == "src-1"
    assert record["kind"] == "experience"
    assert record["data"]["organization"] == "Brindle Labs"
    assert record["data"]["started_on"] == "2021-03-01"
    assert record["data"]["ended_on"] is None
    assert [p["slug"] for p in record["data"]["projects"]] == [
        "support-answer-engine",
        "evaluation-harness",
    ]
    assert blocks(result) == [
        {
            "type": "ExperienceCard",
            "title": "AI engineer",
            "organization": "Brindle Labs",
            "started_on": "2021-03-01",
            "ended_on": None,
            "summary": "Builds fictional evaluated assistants.",
            "technologies": ["Python", "LangGraph", "pgvector", "PostgreSQL"],
            "href": "/experience#experience-brindle-labs-ai-engineer",
        }
    ]


async def test_blocks_serialize_with_the_contract_field_names() -> None:
    result, _ = await run([tools("list_experiences"), draft("Ilsa is an AI engineer.")])
    payload = result.blocks[0].model_dump(mode="json", by_alias=True)
    assert payload["startedOn"] == "2021-03-01"
    assert "endedOn" in payload


# --- Projects -------------------------------------------------------------------------------------


async def test_a_project_keeps_its_experience_and_dates_and_its_own_source() -> None:
    result, models = await run(
        [tools("list_projects"), draft("Ilsa built the support answer engine.", refs=("src-1",))]
    )
    records = tool_results(models)[0]["records"]
    assert [r["data"]["slug"] for r in records] == ["support-answer-engine", "evaluation-harness"]
    first = records[0]["data"]
    assert first["experience"] == "brindle-labs-ai-engineer"
    assert (first["started_on"], first["ended_on"]) == ("2021-06-01", "2023-04-30")
    assert first["has_case_study"] is True
    assert "case_study" not in first
    # A list item is a compact summary; the narrative fields come from get_project only.
    assert not {"problem", "work_done", "result"} & set(first)
    assert sources(result) == [
        (
            "project",
            "support-answer-engine",
            "Support answer engine",
            # A record with a case study is cited on its case-study page.
            "/case-studies/projects/support-answer-engine",
        )
    ]
    assert result.blocks == []


async def test_get_project_adds_the_case_study_to_the_same_source() -> None:
    content = FakeContent()
    result, models = await run(
        [
            tools("list_projects"),
            tools("get_project", args={"slug": "support-answer-engine"}),
            draft("Ilsa led the support answer engine.", refs=("src-1",)),
        ],
        content=content,
    )
    [detail] = tool_results(models, 2)[1:]
    assert detail["ok"] is True
    [record] = detail["records"]
    assert record["ref"] == "src-1"
    assert record["data"]["case_study"] == {
        "role": "Lead engineer",
        "body": "A fictional case study.",
    }
    assert [e.ref for e in result.evidence] == ["src-1", "src-2"]
    assert result.evidence[0].data["case_study"]["role"] == "Lead engineer"
    assert record["data"]["problem"] == PROJECTS[0].problem
    assert record["data"]["work_done"] == PROJECTS[0].work_done
    assert record["data"]["result"] == PROJECTS[0].result
    assert content.calls == [NAME_READ, "read_projects", "read_project:support-answer-engine"]


async def test_a_missing_project_is_not_found_and_records_no_evidence() -> None:
    result, models = await run(
        [
            tools("get_project", args={"slug": "orbital-launcher"}),
            draft("There is no such project.", outcome="insufficient_evidence", refs=()),
        ]
    )
    assert tool_results(models)[0]["error"] == "not_found"
    assert ("tool.get_project", "not_found") in spans(result)
    assert [item.kind for item in result.evidence] == ["contact"]


@pytest.mark.parametrize(
    "args",
    [
        {},
        {"slug": "../admin"},
        {"slug": "Support Answer Engine"},
        {"slug": "a" * 101},
        {"slug": 7},
        {"slug": "support-answer-engine", "url": "https://evil.example.test"},
    ],
)
async def test_get_project_arguments_are_validated_before_any_read(args: dict[str, Any]) -> None:
    content = FakeContent()
    result, models = await run(
        [tools("get_project", args=args), draft(outcome="refused", refs=())], content=content
    )
    assert content.calls == [NAME_READ]
    assert ("tool.get_project", "invalid_arguments") in spans(result)
    assert tool_results(models)[0]["error"] == "invalid_arguments"


@pytest.mark.parametrize(
    "name",
    ["list_experiences", "list_projects", "list_services", "list_explorations", "list_education"],
)
async def test_the_list_tools_take_no_arguments(name: str) -> None:
    content = FakeContent()
    result, _ = await run(
        [tools(name, args={"sql": "select 1"}), draft(outcome="refused", refs=())], content=content
    )
    assert content.calls == [NAME_READ]
    assert (f"tool.{name}", "invalid_arguments") in spans(result)


# --- Services, explorations, education ------------------------------------------------------------


async def test_a_service_carries_its_evidence_identities_and_returns_its_card() -> None:
    result, models = await run([tools("list_services"), draft("Ilsa offers an evaluation setup.")])
    [record] = tool_results(models)[0]["records"]
    assert record["data"]["evidence"] == [
        {
            "kind": "project",
            "slug": "evaluation-harness",
            "name": "Evaluation harness",
            "summary": "A fictional harness.",
            "status": None,
        },
        {
            "kind": "exploration",
            "slug": "reranking-trial",
            "name": "Reranking trial",
            "summary": "A fictional trial.",
            "status": "tested",
        },
    ]
    assert sources(result) == [
        ("service", "evaluation-setup", "Evaluation setup", "/services#service-evaluation-setup")
    ]
    assert blocks(result) == [
        {
            "type": "ServiceCard",
            "title": "Evaluation setup",
            "summary": "A fictional evaluation setup for chat assistants.",
            "href": "/services#service-evaluation-setup",
        }
    ]


async def test_exploration_cards_keep_the_stored_status() -> None:
    result, _ = await run(
        [
            tools("list_explorations"),
            draft(
                "A reranking trial was tested; a memory design is not implemented.",
                refs=("src-1", "src-2"),
            ),
        ]
    )
    assert [(b["title"], b["status"]) for b in blocks(result)] == [
        ("Reranking trial", "tested"),
        ("Conversation memory design", "designed"),
    ]
    assert [b["href"] for b in blocks(result)] == [
        "/experience#exploration-reranking-trial",
        "/experience#exploration-conversation-memory-design",
    ]
    assert result.evidence[1].data["status"] == "designed"


async def test_education_is_cited_on_the_section_of_its_kind_without_a_block() -> None:
    result, models = await run(
        [tools("list_education"), draft("Ilsa took a course on retrieval evaluation.")]
    )
    [record] = tool_results(models)[0]["records"]
    assert record["data"]["kind"] == "course"
    assert record["data"]["started_on"] is None
    assert sources(result) == [
        (
            "education",
            "retrieval-evaluation-course",
            "Retrieval evaluation",
            "/experience#courses-heading",
        )
    ]
    assert result.blocks == []


async def test_each_education_kind_is_cited_on_its_own_section() -> None:
    """#513: /experience shows schools, certifications, courses and milestones in sections of
    their own, and only a section with records has its heading."""
    kinds = ("school", "certification", "course", "milestone")
    records = [
        EDUCATION[0].model_copy(update={"slug": f"record-{kind}", "kind": kind}) for kind in kinds
    ]
    result, _ = await run(
        [
            tools("list_education"),
            draft("Ilsa has education records.", refs=("src-1", "src-2", "src-3", "src-4")),
        ],
        content=FakeContent(education=records),
    )
    assert [source[3] for source in sources(result)] == [
        "/experience#education-heading",
        "/experience#certifications-heading",
        "/experience#courses-heading",
        "/experience#milestones-heading",
    ]


async def test_no_tool_result_carries_a_url_from_the_records() -> None:
    _, models = await run(
        [
            calls(
                ("list_experiences", {}),
                ("list_projects", {}),
                ("list_services", {}),
                ("list_explorations", {}),
                ("list_education", {}),
            ),
            draft(refs=()),
        ]
    )
    seen = json.dumps(tool_results(models))
    assert "http" not in seen
    assert "example.test" not in seen


# --- Blocks follow only the approved, cited sources -----------------------------------------------


async def test_only_cited_records_get_blocks_and_at_most_three() -> None:
    many = [
        EXPLORATIONS[0].model_copy(update={"slug": f"trial-{n}", "name": f"Trial {n}"})
        for n in range(5)
    ]
    result, _ = await run(
        [
            tools("list_explorations"),
            draft("Five trials were tested.", refs=("src-5", "src-1", "src-2", "src-3")),
        ],
        content=FakeContent(explorations=many),
    )
    assert [b["title"] for b in blocks(result)] == ["Trial 4", "Trial 0", "Trial 1"]


async def test_a_replaced_answer_has_no_blocks() -> None:
    result, _ = await run(
        [tools("list_experiences"), draft("See https://evil.example.test/cv for more.")]
    )
    assert result.outcome == "insufficient_evidence"
    assert result.blocks == []


async def test_an_insufficient_answer_has_no_blocks() -> None:
    result, _ = await run(
        [
            tools("list_experiences"),
            draft("No certification is listed.", outcome="insufficient_evidence"),
        ]
    )
    assert result.outcome == "insufficient_evidence"
    assert result.blocks == []
    assert result.contact is not None


async def test_a_refusal_has_no_blocks() -> None:
    result, _ = await run([tools("list_experiences"), draft(outcome="refused", refs=())])
    assert result.outcome == "refused"
    assert result.blocks == []


# --- Bounds: size, total context, malformed results -----------------------------------------------


async def test_a_list_with_more_records_than_allowed_is_rejected_not_truncated() -> None:
    many = [
        EDUCATION[0].model_copy(update={"slug": f"course-{n}", "title": f"Course {n}"})
        for n in range(31)
    ]
    result, models = await run(
        [tools("list_education"), draft(outcome="refused", refs=())],
        content=FakeContent(education=many),
    )
    assert ("tool.list_education", "too_large") in spans(result)
    assert tool_results(models)[0]["error"] == "too_large"
    assert result.evidence == []


async def test_an_oversized_list_result_is_rejected_not_truncated() -> None:
    huge = [EXPERIENCES[0].model_copy(update={"summary": "word " * 10_000})]
    result, models = await run(
        [tools("list_experiences"), draft(outcome="refused", refs=())],
        content=FakeContent(experiences=huge),
    )
    assert ("tool.list_experiences", "too_large") in spans(result)
    assert "word word" not in json.dumps(tool_results(models))
    assert result.evidence == []


def _big(words: int) -> str:
    return "word " * words


def main_inputs(models: ScriptedModels) -> list[int]:
    """The estimated input of every Main decision, as the gateway admits it."""
    return [
        request_tokens(messages, TOOL_SPECS, DRAFT_SCHEMA)
        for _, messages in models.stage_calls("main")
    ]


async def test_tool_results_never_push_the_main_input_over_its_cap() -> None:
    # About 3300 tokens per list. The chat prompt and tool specs take about 12610 tokens of the
    # 24000-token Main input cap (761 more since the assistant facts tool, 274 more since its
    # scope, 226 more since the person's built work was kept off it, 360 more since the Czech
    # writing rules of #586 and 345 more since the scoped totals, contact-only fit and weekday
    # rules of #597), so three lists fit with some room to spare and a fourth is withheld instead
    # of stopping the run as context_too_large.
    big = _big(1200)
    content = FakeContent(
        experiences=[EXPERIENCES[0].model_copy(update={"summary": big})],
        explorations=[EXPLORATIONS[0].model_copy(update={"summary": big})],
        services=[SERVICES[0].model_copy(update={"summary": big})],
        projects=[PROJECTS[0].model_copy(update={"summary": big})],
    )
    result, models = await run(
        [
            calls(
                ("list_experiences", {}),
                ("list_explorations", {}),
                ("list_services", {}),
                ("list_projects", {}),
            ),
            draft(refs=("src-1",)),
        ],
        content=content,
    )
    assert result.outcome == "answered"
    statuses = [status for name, status in spans(result) if name.startswith("tool.")]
    assert statuses == ["ok", "ok", "ok", "context_full"]
    assert [r.get("error") for r in tool_results(models)] == [None, None, None, "context_full"]
    assert [e.kind for e in result.evidence] == ["experience", "exploration", "service"]
    cap = ExecutionLimits().main_input_tokens
    assert all(tokens <= cap for tokens in main_inputs(models))


def thinking(*requests: tuple[str, dict[str, Any]]) -> AIMessage:
    """A tool decision with the signed adaptive-thinking block the provider returns with it."""
    block = {"type": "thinking", "thinking": "plan " * 260, "signature": "A" * 1_600}
    return calls(*requests).model_copy(update={"content": [block]})


async def test_room_is_kept_for_a_later_decision_and_its_results() -> None:
    # The first decision's results leave room for the next decision's own reply and its results,
    # so a second round of reads cannot push the answer-only decision over the cap.
    big = _big(1200)
    content = FakeContent(
        experiences=[EXPERIENCES[0].model_copy(update={"summary": big})],
        explorations=[EXPLORATIONS[0].model_copy(update={"summary": big})],
        services=[SERVICES[0].model_copy(update={"summary": big})],
        projects=[PROJECTS[0].model_copy(update={"summary": big})],
    )
    result, models = await run(
        [
            thinking(("list_experiences", {}), ("list_explorations", {}), ("list_services", {})),
            thinking(("list_projects", {})),
            draft(refs=("src-1",)),
        ],
        content=content,
    )
    assert result.outcome == "answered"
    cap = ExecutionLimits().main_input_tokens
    inputs = main_inputs(models)
    assert len(inputs) == 3
    assert all(tokens <= cap for tokens in inputs)


async def test_history_gives_way_to_tool_results_within_the_main_input_cap() -> None:
    # About 3300 tokens of history: it fits the history cap but not beside three 3300-token lists
    # and the about 12610-token prompt and tool specs, so the history is dropped before the next
    # decision and every result is still used.
    big = _big(1200)
    content = FakeContent(
        experiences=[EXPERIENCES[0].model_copy(update={"summary": big})],
        explorations=[EXPLORATIONS[0].model_copy(update={"summary": big})],
        services=[SERVICES[0].model_copy(update={"summary": big})],
    )
    history = (
        ChatExchange(question="What does Ilsa do?", answer=_big(1200).strip(), language="en"),
    )
    models = ScriptedModels(
        security=[verdict()],
        main=[
            calls(("list_experiences", {}), ("list_explorations", {}), ("list_services", {})),
            draft(refs=("src-1",)),
        ],
    )
    agent = ChatAgent(content=content, models=models)
    result = await agent.run(ChatRequest(question=QUESTION, history=history))
    assert result.outcome == "answered"
    statuses = [status for name, status in spans(result) if name.startswith("tool.")]
    assert statuses == ["ok", "ok", "ok"]
    cap = ExecutionLimits().main_input_tokens
    assert all(tokens <= cap for tokens in main_inputs(models))
    assert span(result, "stage.main").attributes["history_exchanges"] == 0


async def test_duplicate_record_identities_make_the_read_unavailable() -> None:
    twice = [PROJECTS[0], PROJECTS[0]]
    result, _ = await run(
        [tools("list_projects"), draft(outcome="refused", refs=())],
        content=FakeContent(projects=twice),
    )
    assert ("tool.list_projects", "error") in spans(result)
    assert result.evidence == []


async def test_a_failed_career_read_is_unavailable_to_the_model() -> None:
    result, models = await run(
        [tools("list_services"), draft("No data.", outcome="insufficient_evidence", refs=())],
        content=FakeContent(fail=True),
    )
    assert ("tool.list_services", "error") in spans(result)
    assert tool_results(models)[0]["error"] == "unavailable"


# --- Reads: cached per execution, independent reads concurrent within the cap ---------------------


async def test_a_repeated_read_is_served_from_the_execution_cache() -> None:
    content = FakeContent()
    result, models = await run(
        [tools("list_projects"), tools("list_projects"), draft("Two projects.")],
        content=content,
    )
    assert content.calls == [NAME_READ, "read_projects"]
    assert tool_results(models, 2)[1]["records"][0]["ref"] == "src-1"
    assert [e.ref for e in result.evidence] == ["src-1", "src-2"]


async def test_at_most_three_reads_run_at_once_and_evidence_keeps_the_call_order() -> None:
    content = FakeContent(
        delays={
            "read_experiences": 0.05,
            "read_projects": 0.01,
            "read_services": 0.02,
            "read_explorations": 0.0,
            "read_education": 0.0,
        }
    )
    result, models = await run(
        [
            calls(
                ("list_experiences", {}),
                ("list_projects", {}),
                ("list_services", {}),
                ("list_explorations", {}),
                ("list_education", {}),
                ("get_profile", {}),
            ),
            draft(refs=()),
        ],
        content=content,
    )
    assert content.peak == 3
    kinds = [record["records"][0]["kind"] for record in tool_results(models)[:5]]
    assert kinds == ["experience", "project", "service", "exploration", "education"]
    assert [e.kind for e in result.evidence][:2] == ["experience", "project"]
    assert result.evidence[0].ref == "src-1"
    names = [name for name, _ in spans(result) if name.startswith("tool.")]
    assert names[:6] == [
        "tool.list_experiences",
        "tool.list_projects",
        "tool.list_services",
        "tool.list_explorations",
        "tool.list_education",
        "tool.get_profile",
    ]


async def test_more_tool_requests_than_the_cap_stop_before_any_read() -> None:
    content = FakeContent()
    result, _ = await run([calls(*[("list_projects", {})] * 7), draft(refs=())], content=content)
    assert result.outcome == "limit_reached"
    assert result.reason == "tool_calls"
    assert content.calls == [NAME_READ]


async def test_the_public_profile_view_is_exactly_what_get_profile_gives_the_model() -> None:
    from llm_agent import profile_view
    from tests.unit.fakes import PERSON

    _, models = await run([tools("get_profile"), draft(refs=())])
    [seen] = tool_results(models)
    assert seen["data"] == profile_view(PERSON)
    assert {"id", "email", "links"}.isdisjoint(profile_view(PERSON))


# --- Exploration case studies and the homepage selection ------------------------------------------

STUDIED = [
    EXPLORATIONS[0].model_copy(
        update={
            "selected_for_homepage": True,
            "homepage_position": 1,
            "case_study": PublicCaseStudy(
                role="Sole engineer", body="The trial stopped at this test."
            ),
        }
    ),
    EXPLORATIONS[1],
]


async def test_list_explorations_shows_the_selection_and_whether_a_case_study_exists() -> None:
    result, models = await run(
        [tools("list_explorations"), draft("Ilsa tested a reranking trial.", refs=("src-1",))],
        content=FakeContent(explorations=STUDIED),
    )
    first, second = (r["data"] for r in tool_results(models)[0]["records"])
    assert (first["selected_for_homepage"], first["homepage_position"]) == (True, 1)
    assert (first["has_case_study"], second["has_case_study"]) == (True, False)
    assert "case_study" not in first
    assert sources(result) == [
        (
            "exploration",
            "reranking-trial",
            "Reranking trial",
            "/case-studies/explorations/reranking-trial",
        )
    ]
    assert [b["href"] for b in blocks(result)] == ["/case-studies/explorations/reranking-trial"]


async def test_get_exploration_adds_the_case_study_to_the_same_source() -> None:
    content = FakeContent(explorations=STUDIED)
    result, models = await run(
        [
            tools("list_explorations"),
            tools("get_exploration", args={"slug": "reranking-trial"}),
            draft("The trial stopped at this test.", refs=("src-1",)),
        ],
        content=content,
    )
    [detail] = tool_results(models, 2)[1:]
    [record] = detail["records"]
    assert record["ref"] == "src-1"
    assert record["data"]["status"] == "tested"
    assert record["data"]["case_study"] == {
        "role": "Sole engineer",
        "body": "The trial stopped at this test.",
    }
    # The detail supersedes the list summary: one evidence record per exploration.
    assert [e.ref for e in result.evidence] == ["src-1", "src-2"]
    assert result.evidence[0].data["case_study"]["role"] == "Sole engineer"
    assert content.calls == [NAME_READ, "read_explorations", "read_exploration:reranking-trial"]
    assert sources(result)[0][3] == "/case-studies/explorations/reranking-trial"


async def test_a_list_read_after_the_detail_shows_the_list_summary_under_the_same_ref() -> None:
    # A list read must not repeat a case study the detail already returned: the list shows its
    # own short summary under the existing ref, and the evidence keeps the detail.
    content = FakeContent(explorations=STUDIED)
    result, models = await run(
        [
            tools("get_exploration", args={"slug": "reranking-trial"}),
            tools("list_explorations"),
            draft("The trial stopped at this test.", refs=("src-1",)),
        ],
        content=content,
    )
    [listed] = tool_results(models, 2)[1:]
    first = listed["records"][0]
    assert first["ref"] == "src-1"
    assert first["data"]["has_case_study"] is True
    assert "case_study" not in first["data"]
    assert result.evidence[0].ref == "src-1"
    assert result.evidence[0].data["case_study"]["role"] == "Sole engineer"


async def test_a_missing_exploration_is_not_found_and_records_no_evidence() -> None:
    result, models = await run(
        [
            tools("get_exploration", args={"slug": "orbital-launcher"}),
            draft("There is no such exploration.", outcome="insufficient_evidence", refs=()),
        ]
    )
    assert tool_results(models)[0]["error"] == "not_found"
    assert ("tool.get_exploration", "not_found") in spans(result)
    assert [item.kind for item in result.evidence] == ["contact"]


@pytest.mark.parametrize("args", [{}, {"slug": "../admin"}, {"slug": "a" * 101}, {"slug": 7}])
async def test_get_exploration_arguments_are_validated_before_any_read(
    args: dict[str, Any],
) -> None:
    content = FakeContent()
    result, _ = await run(
        [tools("get_exploration", args=args), draft(outcome="refused", refs=())], content=content
    )
    assert content.calls == [NAME_READ]
    assert ("tool.get_exploration", "invalid_arguments") in spans(result)


async def test_a_project_shows_its_homepage_selection() -> None:
    selected = [PROJECTS[0].model_copy(update={"homepage_position": 0}), *PROJECTS[1:]]
    _, models = await run(
        [tools("list_projects"), draft("Ilsa built the support answer engine.", refs=("src-1",))],
        content=FakeContent(projects=selected),
    )
    first = tool_results(models)[0]["records"][0]["data"]
    assert first["homepage_position"] == 0
    assert "selected_for_homepage" in first


# --- Engineering focus on the profile -------------------------------------------------------------


async def test_the_profile_carries_the_engineering_focus_topics_when_some_are_marked() -> None:
    person = PERSON.model_copy(update={"engineering_focus": ["Retrieval", "Evaluation"]})
    _, models = await run(
        [tools("get_profile"), draft("Ilsa works on retrieval and evaluation.")],
        content=FakeContent(person),
    )
    record = tool_results(models)[0]
    assert record["kind"] == "profile"
    assert record["data"]["engineering_focus"] == ["Retrieval", "Evaluation"]


async def test_with_no_marked_topic_the_profile_is_unchanged() -> None:
    _, models = await run([tools("get_profile"), draft("Ilsa builds evaluated assistants.")])
    record = tool_results(models)[0]
    assert record["kind"] == "profile"
    assert "engineering_focus" not in record["data"]


async def test_the_profile_carries_the_ai_focus_summary_and_evidence_when_present() -> None:
    evidence = PublicAssistantEvidence(
        label="Support answer engine, latest evaluation",
        status="Passing",
        items=[PublicEvidenceItem(value="112/120", label="answers with a source")],
    )
    person = PERSON.model_copy(
        update={
            "ai_engineering_focus": ["Retrieval"],
            "experience_summary": "Backend services since 2015.",
            "assistant_evidence": evidence,
        }
    )
    _, models = await run(
        [tools("get_profile"), draft("Ilsa works on retrieval.")], content=FakeContent(person)
    )
    data = tool_results(models)[0]["data"]
    assert data["ai_engineering_focus"] == ["Retrieval"]
    assert data["experience_summary"] == "Backend services since 2015."
    assert data["assistant_evidence"] == {
        "label": "Support answer engine, latest evaluation",
        "status": "Passing",
        "items": [{"value": "112/120", "label": "answers with a source"}],
    }


async def test_without_ai_focus_summary_or_evidence_the_profile_leaves_them_out() -> None:
    _, models = await run([tools("get_profile"), draft("Ilsa builds evaluated assistants.")])
    data = tool_results(models)[0]["data"]
    assert not {"ai_engineering_focus", "experience_summary", "assistant_evidence"} & set(data)


async def test_the_profile_carries_the_focus_areas_in_their_order() -> None:
    areas = [
        PublicFocusArea(title="Retrieval", sentence="Source-grounded answers for support teams."),
        PublicFocusArea(title="Evaluation", sentence="Fixed questions that keep answers honest."),
    ]
    person = PERSON.model_copy(update={"focus_areas": areas})
    _, models = await run(
        [tools("get_profile"), draft("Ilsa works on retrieval.")], content=FakeContent(person)
    )
    data = tool_results(models)[0]["data"]
    assert data["focus_areas"] == [area.model_dump(mode="json") for area in areas]


async def test_without_focus_areas_the_profile_leaves_them_out() -> None:
    _, models = await run([tools("get_profile"), draft("Ilsa builds evaluated assistants.")])
    assert "focus_areas" not in tool_results(models)[0]["data"]


# --- Homepage cards (#525) --------------------------------------------------------------------


async def test_a_project_and_an_exploration_show_their_card_in_lists_and_details() -> None:
    card = PublicHomepageCard(teaser="A cited answer for every question.", tags=["RAG", "Evals"])
    project = PROJECTS[0].model_copy(update={"homepage_card": card})
    # The same slug lets one round read both details within the two-round limit.
    exploration = EXPLORATIONS[0].model_copy(update={"homepage_card": card, "slug": project.slug})
    _, models = await run(
        [
            tools("list_projects", "list_explorations"),
            tools("get_project", "get_exploration", args={"slug": project.slug}),
            draft("Ilsa tags it RAG.", refs=("src-1",)),
        ],
        content=FakeContent(projects=[project, *PROJECTS[1:]], explorations=[exploration]),
    )
    results = tool_results(models, decision=2)
    expected = {"teaser": "A cited answer for every question.", "tags": ["RAG", "Evals"]}
    # The two lists, then the two details.
    assert [result["records"][0]["data"]["homepage_card"] for result in results] == [expected] * 4
    assert "problem" in results[2]["records"][0]["data"]


async def test_without_a_card_the_records_carry_none() -> None:
    _, models = await run(
        [tools("list_projects"), draft("Ilsa built the support answer engine.", refs=("src-1",))]
    )
    assert tool_results(models)[0]["records"][0]["data"]["homepage_card"] is None


# --- Czech status words (#474) ----------------------------------------------------------------

CZECH_QUESTION = "Co Ilsa Marrow vyzkoušela v oblasti vyhledávání a hodnocení?"


async def run_cs(
    main: list[Any], *, content: FakeContent | None = None
) -> tuple[ChatResult, ScriptedModels]:
    models = ScriptedModels(security=[verdict()], main=main)
    agent = ChatAgent(content=content or FakeContent(), models=models)
    return await agent.run(ChatRequest(question=CZECH_QUESTION)), models


@pytest.mark.parametrize(
    ("stored", "czech"), [("built", "hotovo"), ("tested", "vyzkoušeno"), ("designed", "navrženo")]
)
def test_each_exploration_status_has_one_czech_word(stored: str, czech: str) -> None:
    assert registry.CZECH_STATUS[stored] == czech


async def test_a_czech_turn_reads_exploration_statuses_as_czech_words() -> None:
    """#474: Czech answers repeated the raw English status values the tools gave them."""
    result, models = await run_cs(
        [
            tools("list_explorations"),
            draft("Reranking trial je vyzkoušený.", language="cs", refs=("src-1", "src-2")),
        ]
    )
    records = tool_results(models)[0]["records"]
    assert [r["data"]["status"] for r in records] == ["vyzkoušeno", "navrženo"]
    # The evidence and the cards keep the stored value.
    assert [e.data["status"] for e in result.evidence] == ["tested", "designed"]
    assert [b["status"] for b in blocks(result)] == ["tested", "designed"]


async def test_a_czech_turn_reads_a_service_exploration_and_a_detail_in_czech() -> None:
    _, models = await run_cs(
        [
            tools("list_services"),
            tools("get_exploration", args={"slug": "reranking-trial"}),
            draft("Reranking trial je vyzkoušený.", language="cs", refs=("src-2",)),
        ],
        content=FakeContent(explorations=STUDIED),
    )
    [service] = tool_results(models)[0]["records"]
    assert [item["status"] for item in service["data"]["evidence"]] == [None, "vyzkoušeno"]
    [detail] = tool_results(models, 2)[1]["records"]
    assert detail["data"]["status"] == "vyzkoušeno"


async def test_an_english_turn_keeps_the_stored_status_values() -> None:
    _, models = await run([tools("list_explorations"), draft(refs=("src-1",))])
    records = tool_results(models)[0]["records"]
    assert [r["data"]["status"] for r in records] == ["tested", "designed"]


# --- A case study larger than one result (#579) ---------------------------------------------------


#: The note of a detail read whose optional fields were left out to fit (#579 review).
LEFT_OUT_NOTE = (
    "The fields named in left_out are published but not shown here to fit this answer; do not"
    " say they are not published."
)
#: The fitting rounds one detail read may take (#579 review): the first, and a few to converge.
MAX_FIT_ROUNDS = 4


def large_project(**update: Any) -> PublicProject:
    return PROJECTS[0].model_copy(update={"case_study": large_study("Lead engineer"), **update})


def large_exploration() -> PublicExploration:
    return EXPLORATIONS[0].model_copy(update={"case_study": large_study("Sole engineer")})


MORE = re.compile(r"^(\d+) of (\d+) case-study blocks shown; more in the case study at (\S+)$")


def shown_blocks(study: dict[str, Any], href: str) -> int:
    """How many leading blocks a shortened case study shows; it shows whole blocks only."""
    match = MORE.fullmatch(study["more"])
    assert match is not None
    shown, total, link = int(match[1]), int(match[2]), match[3]
    assert (total, link) == (len(LARGE_STUDY_BLOCKS), href)
    assert 0 < shown < total
    assert study["body"] == "\n\n".join(LARGE_STUDY_BLOCKS[:shown])
    return shown


async def test_a_project_with_a_case_study_over_the_budget_is_read_with_leading_blocks() -> None:
    """#579: a large case study made the whole project `too_large` and the chat had no evidence."""
    href = "/case-studies/projects/support-answer-engine"
    result, models = await run(
        [
            tools("get_project", args={"slug": "support-answer-engine"}),
            draft("Ilsa led the support answer engine.", refs=("src-1",)),
        ],
        content=FakeContent(projects=[large_project(), PROJECTS[1]]),
    )
    assert ("tool.get_project", "ok") in spans(result)
    [read] = tool_results(models)
    [record] = read["records"]
    data = record["data"]
    assert json_tokens([data]) <= ExecutionLimits().tool_result_tokens
    shown_blocks(data["case_study"], href)
    assert data["case_study"]["role"] == "Lead engineer"
    # The record's own fields all fit: none is left out.
    assert "left_out" not in data
    assert (data["problem"], data["work_done"], data["result"]) == (
        PROJECTS[0].problem,
        PROJECTS[0].work_done,
        PROJECTS[0].result,
    )
    # The evidence is the record the model read, and the answer cites the case study.
    assert result.evidence[0].data == data
    assert result.outcome == "answered"
    assert sources(result) == [("project", "support-answer-engine", "Support answer engine", href)]


async def test_an_exploration_with_a_case_study_over_the_budget_is_read_with_leading_blocks() -> (
    None
):
    href = "/case-studies/explorations/reranking-trial"
    result, models = await run(
        [
            tools("get_exploration", args={"slug": "reranking-trial"}),
            draft("The trial reranked support articles.", refs=("src-1",)),
        ],
        content=FakeContent(explorations=[large_exploration(), EXPLORATIONS[1]]),
    )
    assert ("tool.get_exploration", "ok") in spans(result)
    [record] = tool_results(models)[0]["records"]
    data = record["data"]
    assert json_tokens([data]) <= ExecutionLimits().tool_result_tokens
    shown_blocks(data["case_study"], href)
    assert data["status"] == "tested"
    assert result.outcome == "answered"
    assert sources(result)[0][3] == href


async def test_a_lower_result_budget_shows_fewer_whole_blocks() -> None:
    href = "/case-studies/projects/support-answer-engine"
    shown: list[int] = []
    for budget in (5000, 2500):
        _, models = await run(
            [
                tools("get_project", args={"slug": "support-answer-engine"}),
                draft("Ilsa led the support answer engine.", refs=("src-1",)),
            ],
            content=FakeContent(projects=[large_project()]),
            limits=ExecutionLimits(tool_result_tokens=budget),
        )
        [record] = tool_results(models)[0]["records"]
        assert json_tokens([record["data"]]) <= budget
        shown.append(shown_blocks(record["data"]["case_study"], href))
    assert shown[0] > shown[1]


async def test_own_fields_that_do_not_fit_are_left_out_and_named() -> None:
    """With no case-study block left to drop, the largest own fields go first and the record
    says which; its identity, dates and the case-study note stay, and the room the dropped fields
    free is filled with leading case-study blocks again."""
    project = large_project(work_done=_big(3000), problem=_big(3000))
    result, models = await run(
        [
            tools("get_project", args={"slug": "support-answer-engine"}),
            draft("Ilsa led the support answer engine.", refs=("src-1",)),
        ],
        content=FakeContent(projects=[project]),
    )
    assert ("tool.get_project", "ok") in spans(result)
    [record] = tool_results(models)[0]["records"]
    data = record["data"]
    assert json_tokens([data]) <= ExecutionLimits().tool_result_tokens
    assert data["left_out"] == ["work_done", "problem"]
    assert data["left_out_note"] == LEFT_OUT_NOTE
    assert "work_done" not in data
    assert "problem" not in data
    assert (data["slug"], data["name"], data["experience"]) == (
        "support-answer-engine",
        "Support answer engine",
        "brindle-labs-ai-engineer",
    )
    assert data["result"] == PROJECTS[0].result
    shown_blocks(data["case_study"], "/case-studies/projects/support-answer-engine")


async def test_a_record_whose_identity_alone_exceeds_the_budget_is_too_large() -> None:
    project = large_project(name=_big(3000))
    result, models = await run(
        [
            tools("get_project", args={"slug": "support-answer-engine"}),
            draft("No data.", outcome="insufficient_evidence", refs=()),
        ],
        content=FakeContent(projects=[project]),
    )
    assert ("tool.get_project", "too_large") in spans(result)
    assert tool_results(models)[0]["error"] == "too_large"
    assert all(item.kind != "project" for item in result.evidence)


@pytest.mark.parametrize(
    "blocks",
    [[_big(6000), "A", "B"], ["A", _big(6000), "B"]],
    ids=["first", "middle"],
)
async def test_a_block_too_large_to_show_on_its_own_is_skipped_not_a_stop(
    blocks: list[str],
) -> None:
    """#579 review: one oversized block no longer hides the blocks after it; it alone is left
    out, the note counts the blocks shown, and no block is cut."""
    href = "/case-studies/projects/support-answer-engine"
    study = large_study("Lead engineer", blocks)
    _, models = await run(
        [
            tools("get_project", args={"slug": "support-answer-engine"}),
            draft("Ilsa led the support answer engine.", refs=("src-1",)),
        ],
        content=FakeContent(projects=[PROJECTS[0].model_copy(update={"case_study": study})]),
    )
    [record] = tool_results(models)[0]["records"]
    data = record["data"]
    assert json_tokens([data]) <= ExecutionLimits().tool_result_tokens
    assert data["case_study"]["body"] == "A\n\nB"
    assert data["case_study"]["more"] == (
        f"2 of 3 case-study blocks shown; more in the case study at {href}"
    )
    assert "left_out" not in data


async def test_blocks_stop_at_the_first_that_does_not_fit_beside_the_shown_ones() -> None:
    """A block that would fit on its own but not beside the blocks already shown ends the case
    study there, so the model never reads a later block without the one before it."""
    href = "/case-studies/projects/support-answer-engine"
    study = large_study("Lead engineer", ["A", _big(1200), _big(1200), "B"])
    _, models = await run(
        [
            tools("get_project", args={"slug": "support-answer-engine"}),
            draft("Ilsa led the support answer engine.", refs=("src-1",)),
        ],
        content=FakeContent(projects=[PROJECTS[0].model_copy(update={"case_study": study})]),
    )
    [record] = tool_results(models)[0]["records"]
    data = record["data"]
    assert json_tokens([data]) <= ExecutionLimits().tool_result_tokens
    assert data["case_study"]["body"] == "A\n\n" + _big(1200)
    assert data["case_study"]["more"] == (
        f"2 of 4 case-study blocks shown; more in the case study at {href}"
    )


async def test_a_case_study_within_the_budget_is_read_whole_without_a_note() -> None:
    small = PROJECTS[0].model_copy(update={"case_study": large_study("Lead engineer", ["A", "B"])})
    _, models = await run(
        [
            tools("get_project", args={"slug": "support-answer-engine"}),
            draft("Ilsa led the support answer engine.", refs=("src-1",)),
        ],
        content=FakeContent(projects=[small]),
    )
    [record] = tool_results(models)[0]["records"]
    assert record["data"]["case_study"] == {"role": "Lead engineer", "body": "A\n\nB"}
    assert "left_out" not in record["data"]


# --- A detail read fitted to the room left under the Main input cap -------------------------------


async def first_input() -> int:
    """The estimated input of the first Main decision, before any tool result."""
    _, models = await run([draft("No data.", outcome="insufficient_evidence", refs=())])
    return main_inputs(models)[0]


async def test_a_detail_read_over_the_room_is_shortened_to_it_not_withheld() -> None:
    """C17, C19, C20, C29, C32, C33: a detail read that did not fit the room beside the earlier
    results was withheld as context_full, although a shorter case study would have fit."""
    href = "/case-studies/projects/support-answer-engine"
    limits = ExecutionLimits(main_input_tokens=await first_input() + 3000)
    result, models = await run(
        [
            tools("get_project", args={"slug": "support-answer-engine"}),
            draft("Ilsa led the support answer engine.", refs=("src-1",)),
        ],
        content=FakeContent(projects=[large_project(), PROJECTS[1]]),
        limits=limits,
    )
    assert ("tool.get_project", "ok") in spans(result)
    [record] = tool_results(models)[0]["records"]
    data = record["data"]
    assert json_tokens([data]) < 3000
    shown = shown_blocks(data["case_study"], href)
    # Fewer whole blocks than the result budget alone would show.
    _, full = await run(
        [
            tools("get_project", args={"slug": "support-answer-engine"}),
            draft("Ilsa led the support answer engine.", refs=("src-1",)),
        ],
        content=FakeContent(projects=[large_project(), PROJECTS[1]]),
    )
    assert shown < shown_blocks(tool_results(full)[0]["records"][0]["data"]["case_study"], href)
    assert all(tokens <= limits.main_input_tokens for tokens in main_inputs(models))
    # The evidence is the shortened record the model read, cited under its own ref.
    [item] = result.evidence
    assert (item.ref, item.data) == ("src-1", data)
    assert result.outcome == "answered"
    assert sources(result) == [("project", "support-answer-engine", "Support answer engine", href)]


async def test_a_detail_read_shares_the_room_with_the_results_before_it() -> None:
    limits = ExecutionLimits(main_input_tokens=await first_input() + 6000)
    content = FakeContent(
        experiences=[EXPERIENCES[0].model_copy(update={"summary": _big(1200)})],
        projects=[large_project(), PROJECTS[1]],
    )
    result, models = await run(
        [
            calls(("list_experiences", {}), ("get_project", {"slug": "support-answer-engine"})),
            draft("Ilsa led the support answer engine.", refs=("src-2",)),
        ],
        content=content,
        limits=limits,
    )
    statuses = [
        status
        for name, status in spans(result)
        if name in ("tool.list_experiences", "tool.get_project")
    ]
    assert statuses == ["ok", "ok"]
    listed, detail = tool_results(models)
    assert listed["records"][0]["data"]["summary"] == _big(1200)
    shown_blocks(
        detail["records"][0]["data"]["case_study"], "/case-studies/projects/support-answer-engine"
    )
    assert all(tokens <= limits.main_input_tokens for tokens in main_inputs(models))


async def test_a_detail_read_whose_bare_record_does_not_fit_the_room_is_withheld() -> None:
    """Shortening stops at the record's kept fields: a record that does not fit even then is
    withheld as before, and leaves no evidence."""
    project = large_project(case_study=large_study(_big(1600)))
    limits = ExecutionLimits(main_input_tokens=await first_input() + 3000)
    result, models = await run(
        [
            tools("get_project", args={"slug": "support-answer-engine"}),
            draft("No data.", outcome="insufficient_evidence", refs=()),
        ],
        content=FakeContent(projects=[project]),
        limits=limits,
    )
    assert ("tool.get_project", "context_full") in spans(result)
    assert tool_results(models)[0]["error"] == "context_full"
    assert all(item.kind != "project" for item in result.evidence)
    assert all(tokens <= limits.main_input_tokens for tokens in main_inputs(models))


async def test_a_list_over_the_room_is_withheld_never_shortened() -> None:
    """Decision 0031: a shortened list would be presented as complete data."""
    limits = ExecutionLimits(main_input_tokens=await first_input() + 3000)
    content = FakeContent(experiences=[EXPERIENCES[0].model_copy(update={"summary": _big(1200)})])
    result, models = await run(
        [tools("list_experiences"), draft("No data.", outcome="insufficient_evidence", refs=())],
        content=content,
        limits=limits,
    )
    assert ("tool.list_experiences", "context_full") in spans(result)
    assert tool_results(models)[0]["error"] == "context_full"
    assert all(item.kind != "experience" for item in result.evidence)


# --- A record already read in this turn -----------------------------------------------------------

#: A result that points back at an earlier ref is a small fraction of the record it stands for.
ALREADY_READ_TOKENS = 100


def already_read(result: dict[str, Any], ref: str, kind: str) -> None:
    """`result` is the short reply to a detail read of a record the model already read as `ref`."""
    assert text_tokens(json.dumps(result, ensure_ascii=False, separators=(",", ":"))) < (
        ALREADY_READ_TOKENS
    )
    [record] = result["records"]
    assert record["ref"] == ref
    assert record["kind"] == kind
    assert "data" not in record
    assert record["note"] == f"Already read in this answer as {ref}; use that earlier result."


async def test_a_second_read_of_the_same_project_returns_its_ref_not_the_record_again() -> None:
    """C32: a repeated detail read sent the whole record again and the next one did not fit."""
    href = "/case-studies/projects/support-answer-engine"
    result, models = await run(
        [
            tools("get_project", args={"slug": "support-answer-engine"}),
            tools("get_project", args={"slug": "support-answer-engine"}),
            draft("Ilsa led the support answer engine.", refs=("src-1",)),
        ],
        content=FakeContent(projects=[large_project(), PROJECTS[1]]),
    )
    first = tool_results(models)[0]["records"][0]
    already_read(tool_results(models, 2)[1], "src-1", "project")
    # Both reads count as successful reads of the tool; the evidence is the first read unchanged.
    statuses = [status for name, status in spans(result) if name == "tool.get_project"]
    assert statuses == ["ok", "ok"]
    [item] = result.evidence
    assert (item.ref, item.tool, item.data) == ("src-1", "get_project", first["data"])
    assert result.outcome == "answered"
    assert sources(result) == [("project", "support-answer-engine", "Support answer engine", href)]


async def test_a_second_read_of_the_same_exploration_in_one_decision_returns_its_ref() -> None:
    result, models = await run(
        [
            calls(
                ("get_exploration", {"slug": "reranking-trial"}),
                ("get_exploration", {"slug": "reranking-trial"}),
            ),
            draft("The trial stopped at this test.", refs=("src-1",)),
        ],
        content=FakeContent(explorations=STUDIED),
    )
    first, second = tool_results(models)
    assert first["records"][0]["data"]["case_study"]["role"] == "Sole engineer"
    already_read(second, "src-1", "exploration")
    statuses = [status for name, status in spans(result) if name == "tool.get_exploration"]
    assert statuses == ["ok", "ok"]
    assert [e.ref for e in result.evidence] == ["src-1"]


async def test_a_detail_read_after_the_list_still_returns_the_whole_record() -> None:
    """Only a detail already read is pointed back at; a list summary is not the record."""
    _, models = await run(
        [
            tools("list_projects"),
            tools("get_project", args={"slug": "support-answer-engine"}),
            draft("Ilsa led the support answer engine.", refs=("src-1",)),
        ],
    )
    [detail] = tool_results(models, 2)[1:]
    [record] = detail["records"]
    assert record["ref"] == "src-1"
    assert record["data"]["problem"] == PROJECTS[0].problem
    assert "note" not in record


async def test_the_evidence_keeps_the_list_summary_a_fitted_detail_left_out() -> None:
    """#579 review: a detail read fitted to the room with its summary left out replaced the list
    summary the model had read under the same ref, so the evidence no longer held that summary."""
    project = large_project(summary=_big(900))
    base = await first_input()
    exercised = 0
    for extra in range(1500, 5000, 250):
        result, models = await run(
            [
                tools("list_projects"),
                tools("get_project", args={"slug": "support-answer-engine"}),
                draft("Ilsa led the support answer engine.", refs=("src-1",)),
            ],
            content=FakeContent(projects=[project, PROJECTS[1]]),
            limits=ExecutionLimits(main_input_tokens=base + extra),
        )
        assert_evidence_holds_what_was_shown(result, models)
        statuses = [status for name, status in spans(result) if name.startswith("tool.")]
        if statuses != ["ok", "ok"]:
            continue
        [detail] = tool_results(models, 2)[1:]
        if "summary" in detail["records"][0]["data"].get("left_out", []):
            exercised += 1
            [item] = [e for e in result.evidence if e.record_id == "support-answer-engine"]
            assert item.data["summary"] == project.summary
            assert "summary" not in item.data.get("left_out", [])
    assert exercised


async def test_the_evidence_keeps_a_fitted_detail_after_its_list_summary() -> None:
    """#579 review: a list read after a fitted detail must not lose the detail's case study, and
    the summary the detail left out, which the list then showed, is held too."""
    exploration = EXPLORATIONS[0].model_copy(
        update={"summary": _big(60), "case_study": large_study("Sole engineer")}
    )
    base = await first_input()
    exercised = 0
    for extra in range(200, 3000, 50):
        result, models = await run(
            [
                tools("get_exploration", args={"slug": exploration.slug}),
                tools("list_explorations"),
                draft("The trial stopped at this test.", refs=("src-1",)),
            ],
            content=FakeContent(explorations=[exploration, *EXPLORATIONS[1:]]),
            limits=ExecutionLimits(main_input_tokens=base + extra),
        )
        assert_evidence_holds_what_was_shown(result, models)
        statuses = [status for name, status in spans(result) if name.startswith("tool.")]
        [detail] = tool_results(models, 1)
        if statuses == ["ok", "ok"] and detail["records"][0]["data"].get("left_out"):
            exercised += 1
            [item] = [e for e in result.evidence if e.record_id == exploration.slug]
            assert item.data["summary"] == exploration.summary
            assert item.data["case_study"] == detail["records"][0]["data"]["case_study"]
    assert exercised


@pytest.mark.parametrize(
    "project",
    [
        large_project(),
        large_project(work_done=_big(3000), problem=_big(3000)),
        PROJECTS[0].model_copy(update={"case_study": None, "summary": _big(600)}),
    ],
)
async def test_fitting_a_detail_read_to_the_room_takes_few_rounds(
    project: PublicProject, monkeypatch: pytest.MonkeyPatch
) -> None:
    """#579 review: the budget was lowered from the record cap by the excess of each round, so a
    small record over a small room took one round per token it started below the cap."""
    rounds: list[int] = []
    fit = registry._fit

    def counted(*args: Any) -> Any:
        rounds.append(1)
        return fit(*args)

    monkeypatch.setattr(registry, "_fit", counted)
    base = await first_input()
    for extra in range(300, 6000, 150):
        rounds.clear()
        await run(
            [
                tools("get_project", args={"slug": "support-answer-engine"}),
                draft("Ilsa led the support answer engine.", refs=("src-1",)),
            ],
            content=FakeContent(projects=[project]),
            limits=ExecutionLimits(main_input_tokens=base + extra),
        )
        assert len(rounds) <= MAX_FIT_ROUNDS, extra


async def test_one_failed_read_among_successful_ones_still_yields_a_cited_answer() -> None:
    """#579 owner comment: one read that fails must not discard what the others support."""
    result, _ = await run(
        [
            calls(
                ("get_project", {"slug": "support-answer-engine"}),
                ("get_project", {"slug": "no-such-project"}),
                ("get_project", {"slug": "evaluation-harness"}),
            ),
            draft(
                "Ilsa built the support answer engine (src-1) and the evaluation harness (src-2).",
                refs=("src-1", "src-2"),
            ),
        ],
        content=FakeContent(projects=[large_project(), PROJECTS[1]]),
    )
    assert ("tool.get_project", "not_found") in spans(result)
    assert result.outcome == "answered"
    assert [source.record_id for source in result.sources] == [
        "support-answer-engine",
        "evaluation-harness",
    ]
