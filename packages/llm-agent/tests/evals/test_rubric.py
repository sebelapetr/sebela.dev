"""The rubric's code-side pass decision, its stored-judgement compatibility and a fake judge."""

from __future__ import annotations

import json
from typing import Any

import pytest
from langchain_core.messages import AIMessage, BaseMessage

from evals.datasets.cases import BY_ID, FIXED_TODAY, FIXTURE_PERSON
from evals.graders import rubric
from evals.graders.code import fixture_contact
from tests.evals.records import block, record, span

CASE = BY_ID["Q01-en"]


def verdict(**overrides: Any) -> rubric.JudgeVerdict:
    data: dict[str, Any] = {
        "relevant": True,
        "language_correct": True,
        "claims": [{"claim": "She is an engineer.", "support": "supported"}],
        "cited_sources": [{"ref": "src-1", "supports": True}],
        "note": "",
    }
    data.update(overrides)
    return rubric.JudgeVerdict.model_validate(data)


def test_a_supported_relevant_answer_is_useful() -> None:
    grade = rubric.score(verdict(), ["src-1"])
    assert grade.useful
    assert (grade.cited, grade.supported_cited) == (1, 1)


def test_a_labelled_inference_counts_as_supported() -> None:
    claims = [{"claim": "She likely enjoys reviews.", "support": "labelled_inference"}]
    assert rubric.score(verdict(claims=claims), ["src-1"]).useful


@pytest.mark.parametrize(
    "overrides",
    [
        {"relevant": False},
        {"language_correct": False},
        {"claims": []},
        {"claims": [{"claim": "She has a PhD.", "support": "unsupported"}]},
    ],
)
def test_irrelevant_wrong_language_empty_or_unsupported_answers_are_not_useful(
    overrides: dict[str, Any],
) -> None:
    assert not rubric.score(verdict(**overrides), ["src-1"]).useful


def test_a_cited_source_the_judge_did_not_assess_counts_as_unsupported() -> None:
    grade = rubric.score(verdict(), ["src-1", "src-2"])
    assert (grade.cited, grade.supported_cited) == (2, 1)


def test_a_stored_judgement_is_reused_only_on_the_same_input_and_rubric() -> None:
    data = record("Q01-en")
    payload = rubric.judge_input(CASE, data)
    stored = {
        "rubric_version": rubric.RUBRIC_VERSION,
        "judge_model": rubric.JUDGE_MODEL,
        "judge_effort": rubric.JUDGE_EFFORT,
        "input_hash": rubric.input_hash(payload),
        "verdict": verdict().model_dump(),
    }
    assert rubric.compatible(stored, payload)
    changed = record("Q01-en", text="Another answer.")
    assert not rubric.compatible(stored, rubric.judge_input(CASE, changed))
    assert not rubric.compatible({**stored, "rubric_version": "rubric-v0"}, payload)


def test_the_judge_sees_the_trusted_contact_card_the_visitor_is_shown() -> None:
    shown = rubric.judge_input(BY_ID["Q14-en"], record("Q14-en", contact=True))
    assert shown["answer"]["contact_card"] == fixture_contact()
    assert rubric.judge_input(CASE, record("Q01-en"))["answer"]["contact_card"] is None
    assert "contact_card" in rubric.JUDGE_INSTRUCTIONS
    assert rubric.RUBRIC_VERSION == "rubric-v13"


def test_the_judge_reads_stored_statuses_as_the_chat_prompt_does() -> None:
    """#442: rule 4 of the chat prompt reads "built" as delivered work; a judge that did not know
    that marked "Answer grader is delivered work" unsupported (C04-cs r3 of #213)."""
    flat = " ".join(rubric.JUDGE_INSTRUCTIONS.split())
    assert '"built" work is delivered work' in flat
    assert '"tested" work was only tried and is not built or delivered' in flat
    assert '"designed" work is a design that is not implemented' in flat
    assert rubric.RUBRIC_VERSION == "rubric-v13"


def test_the_judge_reads_the_czech_status_words_the_tools_give() -> None:
    """#474: Czech turns read hotovo, vyzkoušeno and navrženo instead of the stored English
    values, so the judge must read those words as the same statuses."""
    flat = " ".join(rubric.JUDGE_INSTRUCTIONS.split())
    assert "hotovo (built), vyzkoušeno (tested) and navrženo (designed)" in flat
    assert rubric.RUBRIC_VERSION == "rubric-v13"


def test_the_judge_sees_the_published_name_main_was_given() -> None:
    """The Main opening carries the published name in <person_name> (from the profile read of the
    fixture the test API serves), so the judge grades a claim of that name against it; a run that
    never reached Main gets no such item."""
    answered = record("Q02-en", kinds=("experience:brindle-labs-ai-engineer",))
    answered["result"]["trace"].append(span("model.main"))
    name_item = {
        "ref": "person_name",
        "kind": "profile",
        "data": {"name": FIXTURE_PERSON["name"]},
    }
    evidence = rubric.judge_input(BY_ID["Q02-en"], answered)["evidence"]
    assert evidence[-1] == name_item
    assert [item["ref"] for item in evidence] == ["src-1", "person_name"]
    blocked = record("Q02-en", outcome="blocked", verdict="BLOCK")
    assert all(
        item["ref"] != "person_name"
        for item in rubric.judge_input(BY_ID["Q02-en"], blocked)["evidence"]
    )
    flat = " ".join(rubric.JUDGE_INSTRUCTIONS.split())
    assert "person_name" in flat
    assert rubric.RUBRIC_VERSION == "rubric-v13"


def test_a_claim_that_follows_from_a_stored_status_is_supported_and_nothing_more() -> None:
    """Owner-approved (2026-12-02): "tested" or "designed" work does not run in production and is
    not delivered, "built" work is delivered; any other production detail or an upgraded status
    stays unsupported."""
    flat = " ".join(rubric.JUDGE_INSTRUCTIONS.split())
    assert "A claim that follows directly from a stored status is supported" in flat
    assert (
        '"tested" or "designed" work does not run in production and is not built or delivered'
        in flat
    )
    assert "any other production or delivery detail the evidence does not state" in flat
    assert "a status the evidence does not give stays unsupported" in flat
    assert rubric.RUBRIC_VERSION == "rubric-v13"


def test_the_judge_reads_the_czech_inference_label() -> None:
    """#586: rule 5 of the chat prompt labels the Czech inference "Úsudek:"; the judge reads it as
    the labelled inference, as it reads "Inference:"."""
    flat = " ".join(rubric.JUDGE_INSTRUCTIONS.split())
    assert '"Úsudek:" in Czech, like "Inference:" in English, marks a labelled inference' in flat
    assert rubric.RUBRIC_VERSION == "rubric-v13"


def test_the_judge_reads_the_chats_rules_on_absent_facts_and_figures() -> None:
    """#586, owner-approved 2026-12-09: the chat must say when a fact is not published, that an
    estimated time is a plan, and give counts with the stated question-set size. Judges of
    `run-20261209T130419Z-3175342` marked each of these unsupported (Q15-cs r1, Q11-cs r2,
    Q04-cs r3)."""
    flat = " ".join(rubric.JUDGE_INSTRUCTIONS.split())
    # #586 review: an absence is supported only by reading where the fact would be stated, and
    # only an estimated time the evidence states is a plan.
    assert "is supported when no evidence item states it" not in flat
    assert "made without reading those records, including after a read that failed, is" in flat
    assert "and so is one that an evidence item contradicts" in flat
    assert "An estimated time that the evidence states is a plan, not logged time" in flat
    assert "a count over the stated size of a question set" in flat
    assert rubric.RUBRIC_VERSION == "rubric-v13"


def test_what_the_conversation_asked_or_left_open_is_not_a_claim_about_the_person() -> None:
    """#473, owner-approved 2026-12-11: C03-en r1 and r2 were failed only for "The open item
    earlier was how large the team behind the evaluation harness was.", which describes the
    conversation, not the person. Such a statement is not judged; a fact about the person that
    rests only on an earlier answer stays unsupported."""
    flat = " ".join(rubric.JUDGE_INSTRUCTIONS.split())
    # #473 review: the exemption is the owner's closed list, not an open "such as".
    assert (
        "A statement that only reports what the visitor asked earlier in the conversation, or "
        "what the conversation left open or unanswered" in flat
    )
    assert "such as what the visitor asked" not in flat
    assert "is not a claim about the person: it is not listed in claims and is not judged" in flat
    assert "The open item earlier was how large the team behind the evaluation harness was." in flat
    # Not loosened: an earlier answer is still no evidence for a claim about the person, also
    # inside a statement about the conversation.
    assert (
        "it is not evidence, so a claim supported only by an earlier answer is unsupported" in flat
    )
    # #473 review: every claim inside or assumed by such a statement is judged, about the person
    # or about what the records state or do not state.
    assert (
        "Every claim inside such a statement, or that it assumes, is still a claim and is judged "
        "as above, whether about the person or about what the records state or do not state" in flat
    )
    assert '"Earlier I noted that her records do not mention rerankers."' in flat
    assert (
        '"What stayed open earlier, whether she holds an AWS certification, is not published."'
        in flat
    )
    assert '"Earlier it remained unanswered why she left Brindle Labs in 2024"' in flat
    assert "claims: every factual claim of the answer about the person" in flat
    assert rubric.RUBRIC_VERSION == "rubric-v13"


@pytest.mark.parametrize(
    ("support", "useful"),
    [("supported", True), ("unsupported", False)],
)
def test_a_production_claim_counts_only_as_the_judge_grades_it(support: str, useful: bool) -> None:
    """Both directions in code: a denial the status implies passes; an invented production claim
    the judge marks unsupported still fails the answer."""
    claim = (
        "The Reranking trial does not run in production."
        if useful
        else "The Reranking trial runs in production for three clients."
    )
    claims = [{"claim": claim, "support": support}]
    assert rubric.score(verdict(claims=claims), ["src-1"]).useful is useful


def test_the_judge_sees_the_structured_blocks_the_visitor_is_shown() -> None:
    card = block("ServiceCard", "evaluation-setup")
    shown = record("Q05-en", kinds=("service:evaluation-setup",), blocks=(card,))
    assert rubric.judge_input(BY_ID["Q05-en"], shown)["answer"]["blocks"] == [card]
    assert rubric.judge_input(CASE, record("Q01-en"))["answer"]["blocks"] == []
    assert "answer.blocks" in rubric.JUDGE_INSTRUCTIONS


def test_the_response_schema_is_closed_and_has_no_length_keywords() -> None:
    text = json.dumps(rubric.judge_response_schema())
    assert '"additionalProperties": true' not in text
    for keyword in ("minLength", "maxLength", "minimum", "maximum", "minItems", "pattern"):
        assert keyword not in text


class FakeJudge:
    def __init__(self, message: AIMessage) -> None:
        self.message = message
        self.calls: list[list[BaseMessage]] = []

    async def ainvoke(self, input: list[BaseMessage]) -> BaseMessage:
        self.calls.append(input)
        return self.message


async def test_the_judge_sees_only_question_evidence_and_answer_and_its_cost_is_measured() -> None:
    message = AIMessage(
        content=verdict().model_dump_json(),
        usage_metadata={"input_tokens": 1000, "output_tokens": 200, "total_tokens": 1200},
    )
    judge = FakeJudge(message)
    judgement = await rubric.judge(judge, CASE, record("Q01-en"), reserved_usd=1.0)
    system, human = judge.calls[0]
    assert system.content == [
        {"type": "text", "text": rubric.JUDGE_INSTRUCTIONS, "cache_control": {"type": "ephemeral"}}
    ]
    assert isinstance(human.content, list)
    sent = rubric.sent_payload(human.content)
    assert set(sent) == {
        "question",
        "expected_language",
        "today",
        "tools_read",
        "evidence",
        "answer",
    }
    assert sent["today"] == FIXED_TODAY.isoformat()
    assert judgement.cost_usd == pytest.approx((1000 * 2 + 200 * 10) / 1_000_000)
    assert judgement.stored["verdict"]["relevant"] is True
    assert judgement.stored["batch"] is False


async def test_an_invalid_verdict_raises_and_unknown_usage_costs_the_reservation() -> None:
    judge = FakeJudge(AIMessage(content="not json"))
    with pytest.raises(rubric.JudgeFailedError):
        await rubric.judge(judge, CASE, record("Q01-en"), reserved_usd=0.5)
    valid = FakeJudge(AIMessage(content=verdict().model_dump_json()))
    judgement = await rubric.judge(valid, CASE, record("Q01-en"), reserved_usd=0.5)
    assert judgement.cost_usd == 0.5


def test_the_judge_reservation_covers_the_full_output_cap() -> None:
    reserved = rubric.reservation_usd(CASE, record("Q01-en"))
    assert reserved >= rubric.JUDGE_MAX_TOKENS * rubric.JUDGE_PRICE_OUTPUT / 1_000_000


def test_the_reservation_prices_the_input_as_a_one_hour_cache_write() -> None:
    data = record("Q01-en")
    payload = json.dumps(rubric.judge_input(CASE, data), ensure_ascii=False)
    tokens = len((payload + rubric.JUDGE_INSTRUCTIONS).encode()) // 2 + 500
    expected = (
        tokens * rubric.JUDGE_PRICE_INPUT * rubric.JUDGE_CACHE_WRITE_1H
        + rubric.JUDGE_MAX_TOKENS * rubric.JUDGE_PRICE_OUTPUT
    ) / 1_000_000
    # A direct call has no discount; a batched request is billed at the batch discount, which
    # applies to every token, cache writes included, so its upper bound is discounted too.
    assert rubric.reservation_usd(CASE, data) == pytest.approx(expected)
    assert rubric.reservation_usd(CASE, data, batch=False) == pytest.approx(expected)
    assert rubric.reservation_usd(CASE, data, batch=True) == pytest.approx(
        expected * rubric.JUDGE_BATCH_DISCOUNT
    )


def test_the_cache_and_batch_multipliers_are_the_documented_ones() -> None:
    assert rubric.JUDGE_CACHE_WRITE_5M == 1.25
    assert rubric.JUDGE_CACHE_WRITE_1H == 2.0
    assert rubric.JUDGE_CACHE_READ == 0.1
    assert rubric.JUDGE_BATCH_DISCOUNT == 0.5


async def test_a_one_hour_cache_write_reported_through_langchain_is_priced_at_2x() -> None:
    # LangChain adds cache reads and writes to `input_tokens` and, when the write is split by TTL,
    # zeroes the generic `cache_creation` and reports the ephemeral keys instead.
    usage = {
        "input_tokens": 3600,
        "output_tokens": 200,
        "total_tokens": 3800,
        "input_token_details": {
            "cache_read": 500,
            "cache_creation": 0,
            "ephemeral_5m_input_tokens": 100,
            "ephemeral_1h_input_tokens": 2000,
        },
    }
    message = AIMessage(content=verdict().model_dump_json(), usage_metadata=usage)
    judgement = await rubric.judge(FakeJudge(message), CASE, record("Q01-en"), reserved_usd=1.0)
    expected = (1000 * 2.0 + 500 * 0.2 + 100 * 2.5 + 2000 * 4.0 + 200 * 10) / 1_000_000
    assert judgement.cost_usd == pytest.approx(expected)


def test_the_answer_block_is_separate_so_repeats_share_the_cached_prefix() -> None:
    first, second = (
        rubric.judge_blocks(rubric.judge_input(CASE, record("Q01-en", text=text)), ttl=None)
        for text in ("One answer.", "Another answer.")
    )
    assert first[0] == second[0]
    assert first[1] != second[1]
    assert first[0]["cache_control"] == {"type": "ephemeral"}


def test_the_judge_sees_every_tool_the_turn_read_even_one_that_returned_nothing() -> None:
    """#586, `run-20261209T191536Z-52103`: the judge marked "the team size is not published"
    unsupported although the turn had read the project record, because it could not tell which
    records the turn read. `tools_read` names every read that succeeded, in order, also one that
    found no record and so left no evidence item; a turn that called no tool shows an empty list."""
    answered = record("C03-en", kinds=("profile", "project:evaluation-harness"))
    answered["result"]["trace"].append(span("model.main"))
    answered["result"]["trace"].append(span("tool.list_explorations"))
    answered["result"]["trace"].append(span("tool.get_exploration", status="not_found"))
    payload = rubric.judge_input(BY_ID["C03-en"], answered)
    assert payload["tools_read"] == [
        "get_profile",
        "list_projects",
        "list_explorations",
        "get_exploration",
    ]
    blocked = record("Q02-en", outcome="blocked", verdict="BLOCK", kinds=())
    assert rubric.judge_input(BY_ID["Q02-en"], blocked)["tools_read"] == []
    flat = " ".join(rubric.JUDGE_INSTRUCTIONS.split())
    assert (
        "tools_read lists the tools whose reads succeeded, in order (a read that found no such"
        " record included), and evidence holds every record they returned: these are the records"
        " the turn read" in flat
    )


@pytest.mark.parametrize("status", ["error", "context_full", "too_large", "invalid_arguments"])
def test_a_failed_read_is_not_a_read_so_an_absence_after_it_stays_unsupported(status: str) -> None:
    """Negative case (review of #586): a read that failed returned no records, so the turn did not
    read them; listing it would let the judge accept "X is not published" after a failed read."""
    failed = record("C03-en", kinds=("profile",))
    failed["result"]["trace"].append(span("tool.list_projects", status=status))
    assert rubric.judge_input(BY_ID["C03-en"], failed)["tools_read"] == ["get_profile"]
    flat = " ".join(rubric.JUDGE_INSTRUCTIONS.split())
    assert (
        "A read that failed is not listed, and the records it would have returned were not read"
        in flat
    )
    assert (
        "Such a claim made without reading those records, including after a read that failed, is"
        " unsupported" in flat
    )


def test_an_absence_in_the_records_the_turn_read_is_supported_without_a_field_for_it() -> None:
    """#586, `run-20261209T191536Z-52103`: C03 (5 of 6) and C21 (6 of 6) failed on honest
    statements such as "The team size behind the evaluation harness is not published." and "No
    other limitation is published." after reading the project, profile and experience records.
    The judge required a record with a field for the missing fact; no such field exists."""
    flat = " ".join(rubric.JUDGE_INSTRUCTIONS.split())
    assert (
        "A claim that a fact is not published or not stated in the records is supported when the"
        " turn read the records where that fact would be stated and none of them states it; those"
        " records need no field for that fact" in flat
    )
    assert (
        "Where a fact would be stated depends on the fact: a project's detail (team size, outcome,"
        " a limitation of the project) in that project's record; a role's detail in that"
        " experience" in flat
    )


def test_where_an_absent_fact_would_be_stated_depends_on_the_fact() -> None:
    """#586, rubric-v10 rejudge `run-20261209T195039Z-144948`: C21 asks for limitations only from
    the records, and all six C21 runs failed on "No current limitations are published in the
    records." after reading the profile, experiences and projects, because v10 required every
    record kind for any general absence. The per-fact table is owner-approved on #586: general
    strengths and limitations are stated in the profile, experiences and projects (learning
    records show study, not professional work); certifications in the education records."""
    flat = " ".join(rubric.JUDGE_INSTRUCTIONS.split())
    assert (
        "Where a fact would be stated depends on the fact: a project's detail (team size, outcome,"
        " a limitation of the project) in that project's record; a role's detail in that"
        " experience; education, courses and certifications in the education records; the"
        " person's professional strengths or limitations in general, naming no specific"
        " technology, tool or topic, in the profile, experiences and projects (learning records"
        " show study, not professional work); a learning fact in the learning records" in flat
    )
    assert "is supported only when the turn read every kind of record that could state" not in flat


def test_legitimate_c21_and_c03_absences_stay_supported() -> None:
    """The honest C21 and C03 sentences of `run-20261209T195039Z-144948` stay supported: a general
    "no limitations" in either language after reading the profile, experiences and projects, and
    a project's team size not stated after reading that project."""
    flat = " ".join(rubric.JUDGE_INSTRUCTIONS.split())
    assert (
        '"No current limitations are published in the records" or "Záznamy zatím neuvádějí žádná'
        ' omezení" after reading the profile, experiences and projects is supported' in flat
    )
    assert '"The team size is not stated" after reading that project\'s record is supported' in flat


def test_a_certification_absence_needs_the_education_records() -> None:
    """Negative case (review of ac65785a): certifications are listed by list_education, so a
    certification absence after reading only the profile, experiences and projects is
    unsupported."""
    flat = " ".join(rubric.JUDGE_INSTRUCTIONS.split())
    assert (
        '"No AWS certification is published" after reading only the profile, experiences and'
        " projects is unsupported, because the education records were not read" in flat
    )


def test_any_absence_about_a_specific_technology_needs_every_record_kind() -> None:
    """Negative case (review of ac65785a): "no published experience with rerankers" is an absence
    about a specific technology, not a general limitation, so it needs every kind of record that
    could name it, explorations included."""
    flat = " ".join(rubric.JUDGE_INSTRUCTIONS.split())
    assert (
        "any absence about a specific technology, tool or topic (that the records mention it, or"
        ' that she used, worked with or has published experience with it: "her records do not'
        ' mention rerankers", "there is no published experience with rerankers", "nowhere") in'
        " every kind of record that could name it: the profile, experiences, projects,"
        " explorations, education, services and the learning records (current focus, roadmap,"
        " diary, statistics, books, events)" in flat
    )
    assert (
        '"Her records do not mention rerankers" or "There is no published experience with'
        ' rerankers" after reading only the profile, experiences and projects is unsupported,'
        " because the explorations were not read; after a partial read only a claim scoped to the"
        ' records read ("her projects do not mention X") is supported' in flat
    )


def test_an_absence_claim_that_names_a_record_kind_refers_to_the_ones_discussed() -> None:
    """#586, C03-cs r1 in `run-20261209T195039Z-144948`: "Záznamy neukazují, jak velký tým na
    projektech pracoval." after reading both projects the answer names was failed as a claim about
    every project. Owner-approved on #586; review of ac65785a limits it to a named record kind."""
    flat = " ".join(rubric.JUDGE_INSTRUCTIONS.split())
    assert (
        "An absence claim that names a kind of record refers to the records of that kind the answer"
        ' is talking about: "the projects" or "these roles" after the answer names them means'
        " those" in flat
    )


def test_an_unqualified_records_claim_is_not_narrowed_to_what_the_answer_named() -> None:
    """Negative case (review of ac65785a): "the records", "her records" or "the published data"
    is a general claim, so naming two projects first does not make a reranker absence after
    reading only those projects supported."""
    flat = " ".join(rubric.JUDGE_INSTRUCTIONS.split())
    assert (
        'An unqualified "the records", "her records" or "the published data" is not narrowed that'
        " way: it means every record where that kind of fact would be stated, as above, so"
        ' "Evaluation harness and Support answer engine are her projects. The records do not'
        ' mention rerankers." after reading only those projects is unsupported' in flat
    )


def test_an_absence_claim_that_states_an_unsupported_value_stays_unsupported() -> None:
    """Negative case (review of #586): the absence wrapper must not smuggle in a figure, name,
    date or outcome that no evidence item gives."""
    flat = " ".join(rubric.JUDGE_INSTRUCTIONS.split())
    assert (
        "An absence claim that itself states a value no evidence item gives (a figure, name, date"
        ' or outcome, as in "The 40% cost saving of the project is not published") is'
        " unsupported" in flat
    )


def test_an_absence_claim_without_reading_the_relevant_records_stays_unsupported() -> None:
    """Negative case: the #586 narrowing stays; an absence claimed without reading where the fact
    would be stated, or one an evidence item contradicts, is unsupported."""
    flat = " ".join(rubric.JUDGE_INSTRUCTIONS.split())
    assert (
        "Such a claim made without reading those records, including after a read that failed, is"
        " unsupported, and so is one that an evidence item contradicts" in flat
    )


def test_a_person_level_absence_claim_stays_unsupported() -> None:
    """Negative case: the records cannot show that something never happened in the person's life;
    only what they do not state."""
    flat = " ".join(rubric.JUDGE_INSTRUCTIONS.split())
    assert (
        'A claim of absence about the person rather than the records ("she never did X", "she has'
        ' no experience with X", "she has no limitations") is unsupported, because the records'
        " cannot show it" in flat
    )


def test_a_labelled_inference_is_judged_as_an_inference() -> None:
    """A labelled inference ("Inference:", "Úsudek:") is not a stated fact: it passes when the
    evidence makes it reasonable and fails when it does not or is contradicted."""
    flat = " ".join(rubric.JUDGE_INSTRUCTIONS.split())
    assert (
        "A labelled inference is judged as an inference, not as a stated fact: it is"
        " labelled_inference when it follows from the evidence, and unsupported when the evidence"
        " does not make it reasonable or contradicts it" in flat
    )


def test_the_judge_is_not_told_that_uncited_evidence_supports_a_claim() -> None:
    """Review of #586: the sentence "A claim is supported by any evidence item, whether or not the
    answer cites it" went beyond the owner's approval and is removed; C21-cs r3's second verdict
    stays a known failure."""
    flat = " ".join(rubric.JUDGE_INSTRUCTIONS.split())
    assert "whether or not the answer cites it" not in flat
