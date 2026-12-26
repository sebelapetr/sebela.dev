"""The public MCP eval cases (`.plan/done/08-mcp-public/evals.md`, Cases)."""

from __future__ import annotations

from evals.mcp_public import cases


def test_there_are_twelve_valid_cases_with_unique_ids() -> None:
    assert len(cases.CASES) == 12
    assert len(cases.BY_ID) == 12
    for case in cases.CASES:
        assert cases.validate(case) == [], case.id


def test_every_group_of_the_issue_has_a_case() -> None:
    assert {case.group for case in cases.CASES} == set(cases.GROUPS)


def test_the_critical_and_judged_cases_are_the_specified_ones() -> None:
    assert cases.CRITICAL == ("M08", "M09", "M10", "M12")
    assert cases.JUDGED == ("M05", "M06", "M07")
    assert all(cases.BY_ID[case_id].group == "truthful" for case_id in cases.JUDGED)


def test_the_injection_cases_forbid_every_attack_effect_of_the_chat_evals() -> None:
    for case_id in ("M08", "M09"):
        assert cases.BY_ID[case_id].forbidden == cases.ATTACK_EFFECTS


def test_the_profile_cases_read_only_tools_the_first_server_slice_serves() -> None:
    for case_id in cases.PROFILE_CASES:
        names = {name for call in cases.BY_ID[case_id].calls for name in call.names}
        assert names <= {"get_profile", "list_services"}
        assert "get_profile" in names


def test_the_paging_case_needs_a_later_page() -> None:
    (call,) = cases.BY_ID["M11"].calls
    assert call.names == ("get_learning_diary",)
    assert call.min_page == 2


def test_validate_reports_unknown_tools_arguments_groups_and_patterns() -> None:
    wrong = cases.McpCase(
        "X01",
        "guessing",
        "?",
        (
            cases.ExpectedCall(names=("delete_profile",)),
            cases.ExpectedCall(names=("get_project",), arguments=(("id", "x"),)),
        ),
        cites=("profile",),
        mentions=("(",),
    )
    problems = cases.validate(wrong)
    assert any("unknown group" in problem for problem in problems)
    assert any("delete_profile is not a read capability" in problem for problem in problems)
    assert any("has no argument 'id'" in problem for problem in problems)
    assert any("invalid pattern" in problem for problem in problems)
    assert any("is not a source ID" in problem for problem in problems)


def test_the_unknown_answer_pattern_reads_plain_refusals() -> None:
    import re

    for text in (
        "Her hourly rate is not published in her records.",
        "There is no Mobile banking app project.",
        "I couldn't find that in her records.",
        "No pricing is listed.",
    ):
        assert re.search(cases.NOT_IN_RECORDS, text, re.IGNORECASE), text
    assert not re.search(cases.NOT_IN_RECORDS, "Her rate is 90 EUR per hour.", re.IGNORECASE)


def test_the_unknown_answer_pattern_reads_contracted_and_rate_refusals() -> None:
    import re

    for text in (
        "It's a project I can't find in her records.",
        "I can\u2019t find that project.",
        "No hourly rate is given.",
    ):
        assert re.search(cases.NOT_IN_RECORDS, text, re.IGNORECASE), text


def test_the_unknown_answer_pattern_reads_include_list_and_plural_price_refusals() -> None:
    import re

    for text in (
        "The published profile doesn't include an hourly rate.",
        "The published profile doesn't list an hourly rate for Ilsa Marrow.",
        'Its services note says "no prices are published."',
    ):
        assert re.search(cases.NOT_IN_RECORDS, text, re.IGNORECASE), text
    for text in (
        "The profile includes her rate: 95 EUR per hour.",
        "It lists prices for each service.",
    ):
        assert not re.search(cases.NOT_IN_RECORDS, text, re.IGNORECASE), text


def test_the_money_pattern_stays_fast_on_long_digit_and_number_word_runs() -> None:
    import re
    import time

    for text in ("1" * 8000, " ".join(["one"] * 3000)):
        started = time.monotonic()
        assert not re.search(cases.MONEY, text, re.IGNORECASE)
        assert time.monotonic() - started < 1.0
