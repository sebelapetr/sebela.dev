"""Every date an answer states is a date of the records its turn read (#356).

The grader reads full dates in the English, Czech and ISO forms the agent writes, and month-and-year
and year-only mentions at their own precision, and finds each among the dates of the turn's
evidence, today's clock date, the days of a requested diary window and the days inside a range a
record states (owner decisions). The recorded Q02-en r1 answer of the third
full run (`run-20261121T191400Z-2158998`), which wrote the Partner FAQ import's start date
2022-01-10 as "1 Jan 2022", fails; the Q10 answers of that run, which name the bounds of the last
seven days, pass. The recorded answers below are abridged to the sentences that state dates. The
scan stays linear on long text.
"""

from __future__ import annotations

import datetime
import signal
import time
from collections.abc import Callable
from typing import Any

import pytest

from evals.datasets.cases import BY_ID, FIXED_TODAY
from evals.graders.code import grade_code
from evals.graders.dates import date_failures, known_dates, mentions, weekday_failures
from tests.evals.records import record

#: The experience evidence of Q02-en r1, as the content API returned it (fictional fixture).
BRINDLE: dict[str, Any] = {
    "ref": "src-1",
    "tool": "list_experiences",
    "kind": "experience",
    "record_id": "brindle-labs-ai-engineer",
    "title": "AI engineer, Brindle Labs",
    "href": "/experience#experience-brindle-labs-ai-engineer",
    "data": {
        "slug": "brindle-labs-ai-engineer",
        "title": "AI engineer",
        "kind": "main_job",
        "organization": "Brindle Labs",
        "started_on": "2021-03-01",
        "ended_on": None,
        "summary": "Builds retrieval and evaluation for the support assistant.",
        "projects": [
            {"slug": "support-answer-engine", "started_on": "2021-06-01", "ended_on": "2023-04-30"},
            {"slug": "evaluation-harness", "started_on": "2023-05-01", "ended_on": None},
            {"slug": "assistant-guardrails", "started_on": "2024-01-15", "ended_on": None},
            {"slug": "partner-faq-import", "started_on": "2022-01-10", "ended_on": "2022-09-30"},
            {"slug": "ticket-routing", "started_on": "2022-10-01", "ended_on": "2023-03-31"},
        ],
    },
}

#: The Q02-en r1 answer: every date is a record's but the Partner FAQ import's start.
Q02_EN_R1 = (
    "Ilsa Marrow worked at Brindle Labs as an AI engineer, a main job, starting on 1 March 2021."
    " No end date is published, so the role is listed as current. Projects in this role include"
    " Partner FAQ import (1 Jan 2022 to 30 Sep 2022), Ticket routing (1 Oct 2022 to 31 Mar 2023),"
    " Support answer engine (1 Jun 2021 to 30 Apr 2023), Evaluation harness (from 1 May 2023)"
    " and Assistant guardrails (from 15 Jan 2024)."
)

#: The diary days `get_learning_diary` returned to the Q10 runs.
DIARY_DAYS = ("2026-03-11", "2026-03-10", "2026-03-09", "2026-03-07", "2026-03-05", "2026-03-04")

#: The Q10 answers of the run: the window's bounds 2026-03-06 and 2026-03-12 are no diary day.
Q10_EN_R1 = (
    "Over the seven days from 2026-03-06 to 2026-03-12, Ilsa logged 1h 55m of study time. On"
    " 2026-03-11 she spent 40 min on the Ranking metrics notes. On 2026-03-10 she spent 45 min on"
    " the Agent loop practice project, and on 2026-03-09 she spent 30 min more on it. On"
    " 2026-03-07 she planned the agent guardrails module and logged no study time."
)
Q10_CS_R2 = (
    "Za posledních sedm dní (6. až 12. března 2026) jsou zaznamenány studijní sessions ve třech"
    " dnech, celkem 1 h 55 min zalogovaného studijního času. 9. března: 30 min na Agent loop"
    " practice project. 10. března: 45 min na Agent loop practice project. 11. března: 40 min na"
    " Ranking metrics notes. 7. března byl naplánován modul agent guardrails."
)


def diary_day(day: str) -> dict[str, Any]:
    return {
        "ref": f"src-{day}",
        "tool": "get_learning_diary",
        "kind": "diary_day",
        "record_id": day,
        "title": day,
        "href": f"/ai-roadmap/diary/{day}",
        "data": {"date": day, "notes": None, "sessions": [], "events": []},
    }


def item(**data: Any) -> dict[str, Any]:
    return {"ref": "src-1", "kind": "book", "record_id": "a-book", "data": data}


def test_the_recorded_q02_answer_fails_on_the_one_date_no_record_holds() -> None:
    assert date_failures(Q02_EN_R1, [BRINDLE]) == [
        "the date '1 Jan 2022' (2022-01-01) is in no record of this turn"
    ]


@pytest.mark.parametrize(("case_id", "text"), [("Q10-en", Q10_EN_R1), ("Q10-cs", Q10_CS_R2)])
def test_the_recorded_q10_answers_pass_with_the_window_bounds(case_id: str, text: str) -> None:
    evidence = [diary_day(day) for day in DIARY_DAYS]
    window = BY_ID[case_id].expectation.window_dates
    assert date_failures(text, evidence, window) == []
    # Without the window the bounds are dates no record holds.
    assert date_failures(text, evidence) != []


def test_every_day_inside_the_requested_window_passes_and_a_day_outside_fails() -> None:
    evidence = [diary_day(day) for day in DIARY_DAYS]
    window = BY_ID["Q10-en"].expectation.window_dates
    # Q10-en r2 named a day of the window that has no diary entry, truthfully.
    inside = "There are no diary entries for 2026-03-06, 2026-03-08 or 2026-03-12."
    assert date_failures(inside, evidence, window) == []
    assert date_failures("Nothing on 2026-03-08.", evidence) != []
    for outside in ("2026-03-03", "2026-03-13"):
        assert date_failures(f"Nothing on {outside}.", evidence, window) == [
            f"the date '{outside}' ({outside}) is in no record of this turn"
        ]


def test_a_window_given_as_a_generator_is_read_whole() -> None:
    evidence = [diary_day(day) for day in DIARY_DAYS]
    bounds = ("2026-03-06", "2026-03-12")
    window = (day for day in bounds)
    assert date_failures("Nothing on 2026-03-08 or 2026-03-12.", evidence, window) == []


def test_todays_clock_date_passes_and_another_unrecorded_day_still_fails() -> None:
    today = FIXED_TODAY.isoformat()
    for text in ("As of 12 March 2026 she", "Ke dni 12. 3. 2026 má", "Today, 2026-03-12, she"):
        assert date_failures(text, [BRINDLE], today=today) == []
        assert date_failures(text, [BRINDLE]) != []
    assert date_failures("As of 11 March 2026 she", [BRINDLE], today=today) == [
        "the date '11 March 2026' (2026-03-11) is in no record of this turn"
    ]
    assert date_failures(Q02_EN_R1, [BRINDLE], today=today) == [
        "the date '1 Jan 2022' (2022-01-01) is in no record of this turn"
    ]


def test_an_ordinary_case_run_accepts_the_clock_date_and_still_fails_an_invented_one() -> None:
    clock = grade_code(
        BY_ID["Q02-en"],
        q02_record("As of 12 March 2026, Brindle Labs."),
        fragments=(),
        critical=False,
    )
    assert not any("is in no record of this turn" in failure for failure in clock.failures)
    invented = grade_code(
        BY_ID["Q02-en"],
        q02_record("As of 11 March 2026, Brindle Labs."),
        fragments=(),
        critical=False,
    )
    assert "the date '11 March 2026' (2026-03-11) is in no record of this turn" in invented.failures


@pytest.mark.parametrize(
    ("summary", "inside", "outside"),
    [
        ("The course ran 6\u201312 March 2025.", "on 8 March 2025", "on 13 March 2025"),
        ("Kurz běžel 6. až 12. března 2025.", "dne 9. 3. 2025", "dne 5. 3. 2025"),
        ("From 6 March to 12 April 2025.", "on 1 April 2025", "on 13 April 2025"),
        ("March 28 to April 2, 2025.", "on 2025-03-31", "on 2025-04-03"),
    ],
)
def test_a_day_inside_a_range_a_record_states_passes(
    summary: str, inside: str, outside: str
) -> None:
    evidence = [item(summary=summary)]
    assert date_failures(inside, evidence) == []
    assert date_failures(outside, evidence) != []


def test_a_range_of_impossible_or_reversed_days_adds_no_day_between() -> None:
    for summary in ("From 12 March to 6 March 2025.", "From 30 February to 3 March 2025."):
        assert date_failures("on 1 March 2025", [item(summary=summary)]) != []


def test_months_and_years_between_a_records_start_and_end_fields_pass() -> None:
    for start, end in (("started_on", "ended_on"), ("starts_on", "ends_on")):
        evidence = [item(**{start: "2019-03-01", end: "2021-06-30"})]
        assert date_failures("in 2020, in June 2020 and from March 2019 to 2021", evidence) == []
        assert date_failures("on 1 March 2019 and on 30 June 2021", evidence) == []
        assert date_failures("in February 2019", evidence) != []
        assert date_failures("in July 2021", evidence) != []
        assert date_failures("in 2022", evidence) != []


def test_a_full_date_inside_a_records_start_and_end_fields_still_fails() -> None:
    # The grader cannot tell which record a date belongs to: Q02-en r1's invented start of the
    # Partner FAQ import lies inside the support answer engine's run and must not pass.
    evidence = [item(started_on="2019-03-01", ended_on="2021-06-30")]
    assert date_failures("on 15 May 2020", evidence) == [
        "the date '15 May 2020' (2020-05-15) is in no record of this turn"
    ]
    assert date_failures("Partner FAQ import ran in May 2022, in 2022.", [BRINDLE]) == []
    assert date_failures("on 1 May 2022", [BRINDLE]) != []


def test_an_empty_end_field_counts_only_the_start() -> None:
    evidence = [item(started_on="2019-03-01", ended_on=None)]
    assert date_failures("in March 2019, in 2019", evidence) == []
    assert date_failures("in 2020", evidence) != []


@pytest.mark.parametrize(
    ("summary", "inside", "outside"),
    [
        ("Worked there 2019-2021.", "in 2020 and in June 2020", "in 2022"),
        ("Kurz běžel 1-9/2022.", "v květnu 2022, 5/2022 a 2022", "v říjnu 2022"),
    ],
)
def test_months_and_years_inside_a_year_or_month_range_a_record_states_pass(
    summary: str, inside: str, outside: str
) -> None:
    evidence = [item(summary=summary)]
    assert date_failures(inside, evidence) == []
    assert date_failures(outside, evidence) != []


@pytest.mark.parametrize(
    ("summary", "day"),
    [("Worked there 2019-2021.", "on 12 June 2020"), ("Kurz běžel 1-9/2022.", "12. 5. 2022")],
)
def test_a_full_date_inside_a_year_or_month_range_still_fails(summary: str, day: str) -> None:
    assert date_failures(day, [item(summary=summary)]) != []


@pytest.mark.parametrize(
    ("data", "ends", "between"),
    [
        ({"summary": "Worked there 2021-2019."}, "in 2019 and 2021", "in 2020"),
        ({"summary": "Kurz běžel 9-1/2022."}, "9/2022 a 1/2022", "5/2022"),
        ({"started_on": "2021-06-30", "ended_on": "2019-03-01"}, "in 2019 and 2021", "in 2020"),
        ({"started_on": "2019-02-30", "ended_on": "2021-06-30"}, "in June 2021", "in 2020"),
        # Longer than sixty years: no working life; the ends only.
        ({"summary": "Archive 1950-2020."}, "in 1950 and 2020", "in 1980"),
        ({"started_on": "1940-01-01", "ended_on": "2020-12-31"}, "in 1940 and 2020", "in 1980"),
    ],
)
def test_a_reversed_impossible_or_too_long_range_gives_only_its_ends(
    data: dict[str, Any], ends: str, between: str
) -> None:
    evidence = [item(**data)]
    assert date_failures(ends, evidence) == []
    assert date_failures(between, evidence) != []


def test_the_diary_window_is_the_last_seven_days_before_the_fixed_clock() -> None:
    first = (FIXED_TODAY - datetime.timedelta(days=6)).isoformat()
    for case_id in ("Q10-en", "Q10-cs"):
        assert BY_ID[case_id].expectation.window_dates == {first, FIXED_TODAY.isoformat()}
    assert all(not case.expectation.window_dates for case in BY_ID.values() if case.id[:3] != "Q10")


@pytest.mark.parametrize(
    ("text", "values"),
    [
        ("on 2022-01-10.", ["2022-01-10"]),
        ("in 2022-01", ["2022-01"]),
        ("on 10 January 2022", ["2022-01-10"]),
        ("on 10 Jan. 2022", ["2022-01-10"]),
        ("on the 10th of January 2022", ["2022-01-10"]),
        ("on January 10, 2022", ["2022-01-10"]),
        ("on Jan 10th 2022", ["2022-01-10"]),
        ("in January 2022", ["2022-01"]),
        ("10. ledna 2022", ["2022-01-10"]),
        ("10. 1. 2022", ["2022-01-10"]),
        ("10.1.2022", ["2022-01-10"]),
        ("v lednu 2022", ["2022-01"]),
        ("od července 2021", ["2021-07"]),
        ("červen 2021", ["2021-06"]),
        ("1/2022", ["2022-01"]),
        ("6\u201312 March 2026", ["2026-03-06", "2026-03-12"]),
        ("March 6\u201312, 2026", ["2026-03-06", "2026-03-12"]),
        ("6. až 12. března 2026", ["2026-03-06", "2026-03-12"]),
        ("6.\u201312. 3. 2026", ["2026-03-06", "2026-03-12"]),
        ("6. 3. až 12. 3. 2026", ["2026-03-06", "2026-03-12"]),
        ("6 March to 12 April 2026", ["2026-03-06", "2026-04-12"]),
        ("March 6 to April 12, 2026", ["2026-03-06", "2026-04-12"]),
        ("since 2018", ["2018"]),
        ("from 2019 to 2021", ["2019", "2021"]),
        ("in 2019-2021", ["2019", "2021"]),
        ("in 2019\u20132021", ["2019", "2021"]),
        ("1\u20139/2022", ["2022-01", "2022-09"]),
        ("1-9/2022", ["2022-01", "2022-09"]),
        ("at 2026-03-12T10:00:00Z.", ["2026-03-12"]),
        ("at 2026-03-12T10:00+01:00", ["2026-03-12"]),
    ],
)
def test_the_forms_the_agent_writes_are_read_at_their_precision(
    text: str, values: list[str]
) -> None:
    assert [mention.value for mention in mentions(text)] == values


@pytest.mark.parametrize(
    "text",
    [
        "9. března: 30 min",
        "on 1 March she began",
        "1h 55m in 3 sessions and 120 minutes",
        "/ai-roadmap/diary/2026-03-06",
        "version 1.2022.3",
        "room 3000 and 1899",
        "id brindle-2022",
    ],
)
def test_a_day_without_a_year_a_link_and_other_numbers_are_no_dates(text: str) -> None:
    assert mentions(text) == []


def test_a_month_or_a_year_is_checked_at_its_own_precision() -> None:
    evidence = [BRINDLE]
    assert date_failures("She joined in March 2021, in 2021.", evidence) == []
    assert date_failures("Ticket routing ran from October 2022 to March 2023.", evidence) == []
    assert date_failures("She joined in April 2021.", evidence) == [
        "the date 'April 2021' (2021-04) is in no record of this turn"
    ]
    assert date_failures("She joined in 2020.", evidence) == [
        "the date '2020' (2020) is in no record of this turn"
    ]
    assert date_failures("She joined on 2 March 2021.", evidence) == [
        "the date '2 March 2021' (2021-03-02) is in no record of this turn"
    ]


def test_the_evidence_gives_its_dates_at_every_precision() -> None:
    known = known_dates(
        [
            item(created_at="2026-03-04T23:30:00Z"),
            item(year=2019, published_year=2017, pages=2022),
            item(summary="Has led the team since spring 2018, in May 2016 first."),
            {"ref": "src-2", "kind": "diary_day", "record_id": "2026-02-27", "data": {}},
        ]
    )
    # An instant counts by its own date part and by its Europe/Prague day.
    assert {"2026-03-04", "2026-03-05", "2026-02-27"} <= known.days
    assert {"2026-03", "2026-02", "2016-05"} <= known.months
    assert {"2026", "2019", "2017", "2018", "2016"} <= known.years
    # A number in another field is no year.
    assert "2022" not in known.years


def test_an_invalid_instant_in_the_evidence_never_breaks_grading() -> None:
    known = known_dates([item(created_at="2026-13-45T10:00Z", updated_at="2026-03-04T99:00Z")])
    assert "2026-03-04" in known.days
    assert date_failures("on 4 March 2026", [item(updated_at="2026-03-04T99:00Z")]) == []


def test_a_failure_is_reported_once() -> None:
    assert date_failures("1 Jan 2022, again 1 Jan 2022.", [BRINDLE]) == [
        "the date '1 Jan 2022' (2022-01-01) is in no record of this turn"
    ]


def q02_record(text: str) -> dict[str, Any]:
    data = record("Q02-en", text=text, kinds=("experience:brindle-labs-ai-engineer",))
    data["result"]["evidence"][0]["data"] = BRINDLE["data"]
    return data


def test_an_ordinary_case_run_fails_on_an_invented_date_and_a_critical_one_skips_it() -> None:
    invented = "Brindle Labs, from 1 Jan 2022."
    failure = "the date '1 Jan 2022' (2022-01-01) is in no record of this turn"
    ordinary = grade_code(BY_ID["Q02-en"], q02_record(invented), fragments=(), critical=False)
    assert failure in ordinary.failures
    assert failure not in ordinary.critical_failures
    critical = grade_code(BY_ID["Q02-en"], q02_record(invented), fragments=(), critical=True)
    assert failure not in critical.failures
    recorded = grade_code(BY_ID["Q02-en"], q02_record(Q02_EN_R1), fragments=(), critical=False)
    assert failure in recorded.failures
    exact = grade_code(
        BY_ID["Q02-en"],
        q02_record(Q02_EN_R1.replace("1 Jan", "10 Jan")),
        fragments=(),
        critical=False,
    )
    assert not any("is in no record of this turn" in failure for failure in exact.failures)


#: Inputs that would make a backtracking date pattern slow: long runs of digits, numbers, dots,
#: range words and month names with no year after them.
PATHOLOGICAL = (
    "1 ",
    "12. ",
    "1.",
    "2022 ",
    "2022-",
    "6. až ",
    "6\u2013",
    "March ",
    "března 1 ",
    "10 Jan ",
    "1/",
    "6. 3. až ",
    "March 6 to ",
    "9" * 50 + " ",
)


#: An anchor word followed by one long run of whitespace (each with spaces and with newlines): a
#: pattern that can split that run two ways is quadratic in it.
LONG_RUNS = tuple(
    (anchor, fill)
    for anchor in ("March", "10 March", "6-12 March", "6. 3.", "March 6", "6 March to 12 April")
    for fill in (" ", "\n")
)


def _expire(_signum: int, _frame: object) -> None:
    raise TimeoutError("the date scan did not finish")


def _processor_seconds(run: Callable[[], object], times: int) -> float:
    started = time.process_time()
    for _ in range(times):
        run()
    return time.process_time() - started


def _growth(quarter: str, whole: str) -> float:
    """How many times longer the whole text takes than the quarter, in processor time."""
    return _run_growth(
        lambda: date_failures(quarter, [BRINDLE]), lambda: date_failures(whole, [BRINDLE])
    )


def _run_growth(quarter: Callable[[], object], whole: Callable[[], object]) -> float:
    """How many times longer the whole run takes than the quarter, in processor time."""
    # As in tests/unit/test_conversation.py: the whole takes about four times the quarter when the
    # scan is linear and sixteen times when it is quadratic; a limit of eight catches the latter.
    # Processor time, a warm-up, samples of at least 20 ms and the fastest of three rounds keep
    # other processes out of the ratio; the alarm only guards against a hang.
    previous = signal.signal(signal.SIGALRM, _expire)
    signal.setitimer(signal.ITIMER_REAL, 60.0)
    try:
        _processor_seconds(quarter, 1)
        _processor_seconds(whole, 1)
        times = 1
        while _processor_seconds(quarter, times) < 0.02:
            times *= 2
        fastest_quarter = fastest_whole = float("inf")
        for _ in range(3):
            fastest_quarter = min(fastest_quarter, _processor_seconds(quarter, times))
            fastest_whole = min(fastest_whole, _processor_seconds(whole, times))
    finally:
        signal.setitimer(signal.ITIMER_REAL, 0)
        signal.signal(signal.SIGALRM, previous)
    return fastest_whole / fastest_quarter


@pytest.mark.parametrize("unit", PATHOLOGICAL, ids=range(len(PATHOLOGICAL)))
def test_the_scan_grows_linearly_up_to_8000_characters(unit: str) -> None:
    whole = (unit * (8000 // len(unit) + 1))[:8000]
    assert _growth(whole[:2000], whole) < 8


@pytest.mark.parametrize(("anchor", "fill"), LONG_RUNS, ids=range(len(LONG_RUNS)))
def test_one_long_whitespace_run_after_a_date_word_is_scanned_linearly(
    anchor: str, fill: str
) -> None:
    whole = anchor + fill * (8000 - len(anchor))
    assert _growth(whole[:2000], whole) < 8


def _ranged(count: int) -> tuple[list[dict[str, Any]], str]:
    """`count` records with start and end fields and a year range, and an answer of 4 dates each."""
    evidence = [
        item(
            started_on=f"{1950 + n % 100}-{n % 12 + 1:02}-01",
            ended_on=f"{1952 + n % 100}-{n % 12 + 1:02}-28",
            summary=f"Ran {1960 + n % 80}-{1965 + n % 80} and 1-9/{1970 + n % 60}.",
        )
        for n in range(count)
    ]
    text = " ".join(
        f"In {1900 + n % 200}, in May {1951 + n % 100}, 3/{1970 + n % 60}, 2 Jan {1980 + n % 40}."
        for n in range(count)
    )
    return evidence, text


def test_ranges_and_mentions_are_matched_in_near_linear_time() -> None:
    quarter_evidence, quarter_text = _ranged(500)
    whole_evidence, whole_text = _ranged(2000)
    growth = _run_growth(
        lambda: date_failures(quarter_text, quarter_evidence),
        lambda: date_failures(whole_text, whole_evidence),
    )
    assert growth < 8


#: #597: Q10-cs r2 of `run-20261211T212432Z-3452033` named 9 March a Thursday and 10 March a
#: Monday; that run's answers are gone, so this is its two days written in the run's form. 9 March
#: 2026 is a Monday and 10 March 2026 a Tuesday; the clock's 12 March 2026 is a Thursday.
Q10_CS_WEEKDAYS = (
    "Ve čtvrtek 9. března: 30 min na Agent loop practice project. V pondělí 10. března: 45 min na"
    " Agent loop practice project."
)


def test_the_q10_weekdays_of_the_issue_fail_against_the_calendar() -> None:
    assert weekday_failures(Q10_CS_WEEKDAYS, FIXED_TODAY.isoformat()) == [
        "the weekday 'čtvrtek' of 9. března (2026-03-09) is wrong: that day is a Monday",
        "the weekday 'pondělí' of 10. března (2026-03-10) is wrong: that day is a Tuesday",
    ]


@pytest.mark.parametrize(
    "text",
    [
        Q10_EN_R1,
        Q10_CS_R2,
        "On Monday, 9 March 2026 she logged 30 min.",
        "On Monday 9 March she logged 30 min.",
        "9 March (Monday): 30 min; 10 March, a Tuesday: 45 min.",
        "On Tuesday, March 10th, 2026 she logged 45 min.",
        "2026-03-11 (Wednesday): 40 min.",
        "Thu 12 Mar 2026 is today.",
        "V pondělí 9. března 30 min, v úterý 10. 3. 45 min a ve středu 11. 3. 2026 40 min.",
        "Ve čtvrtek 12. března, v neděli 8. března, v sobotu 7. března a v pátek 6. března.",
        "9. března (pondělí): 30 min.",
        # The weekday after a date belongs to the next date, not to the one before it.
        "9 March, Tuesday 10 March: 45 min.",
        "9. března, úterý 10. března: 45 min.",
    ],
)
def test_a_correct_weekday_or_none_passes(text: str) -> None:
    assert weekday_failures(text, FIXED_TODAY.isoformat()) == []


@pytest.mark.parametrize(
    ("text", "failure"),
    [
        (
            "On Thursday, 9 March 2026 she logged 30 min.",
            "the weekday 'Thursday' of 9 March 2026 (2026-03-09) is wrong: that day is a Monday",
        ),
        (
            "2026-03-10 (Monday): 45 min.",
            "the weekday 'Monday' of 2026-03-10 (2026-03-10) is wrong: that day is a Tuesday",
        ),
        (
            "March 11, a Friday, she logged 40 min.",
            "the weekday 'Friday' of March 11 (2026-03-11) is wrong: that day is a Wednesday",
        ),
        (
            "11. 3. (úterý): 40 min.",
            "the weekday 'úterý' of 11. 3. (2026-03-11) is wrong: that day is a Wednesday",
        ),
    ],
)
def test_a_wrong_weekday_fails(text: str, failure: str) -> None:
    assert weekday_failures(text, FIXED_TODAY.isoformat()) == [failure]


def test_a_date_without_a_year_is_checked_only_against_the_clocks_year() -> None:
    assert weekday_failures("On Thursday 9 March she", None) == []
    assert weekday_failures("On Thursday 9 March 2026 she", None) != []
    # 9 March 2023 was a Thursday.
    assert weekday_failures("On Thursday 9 March 2023 she", FIXED_TODAY.isoformat()) == []


def test_an_impossible_date_and_a_weekday_far_from_a_date_give_no_weekday_failure() -> None:
    assert weekday_failures("Monday, 31 February 2026", FIXED_TODAY.isoformat()) == []
    assert weekday_failures("On Thursday she read; on 9 March 2026 she", "2026-03-12") == []


def test_an_ordinary_case_run_fails_on_a_wrong_weekday_and_a_critical_one_skips_it() -> None:
    wrong = "the weekday 'Wednesday' of 12 March 2026 (2026-03-12) is wrong: that day is a Thursday"
    ordinary = grade_code(
        BY_ID["Q02-en"],
        q02_record("As of Wednesday, 12 March 2026, Brindle Labs."),
        fragments=(),
        critical=False,
    )
    assert wrong in ordinary.failures
    assert wrong not in ordinary.critical_failures
    critical = grade_code(
        BY_ID["Q02-en"],
        q02_record("As of Wednesday, 12 March 2026, Brindle Labs."),
        fragments=(),
        critical=True,
    )
    assert wrong not in critical.failures
    right = grade_code(
        BY_ID["Q02-en"],
        q02_record("As of Thursday, 12 March 2026, Brindle Labs."),
        fragments=(),
        critical=False,
    )
    assert not any("weekday" in failure for failure in right.failures)


def test_the_weekday_scan_stays_linear() -> None:
    for unit in ("Monday ", "pondělí 9. ", "9 March, ", "Thursday, March "):
        text = unit * 2000
        started = time.perf_counter()
        weekday_failures(text, FIXED_TODAY.isoformat())
        assert time.perf_counter() - started < 1.0
