r"""Every date an answer states comes from the records read in its turn (#356), and every weekday
it names next to a date is that date's weekday (#597).

`date_failures` finds the dates of an answer's text, in the English and Czech forms the agent
writes and in ISO form, and checks each against the dates of the turn's evidence (the tool results
the approved answer could use) at its own precision: a full date against the full dates, a month
and year against their months, a year alone against their years. Owner decisions:
today's clock date (`FIXED_TODAY`, the `<today>` of the chat request) is accepted in every case;
every day of a requested window (Q10's last seven days before `FIXED_TODAY`, whose bounds the
agent computes rather than reads) is accepted where the case names its bounds
(`Expectation.window_dates`); every day inside a range of two days a record's text states; and
every month and year (but no day) between a record's start and end fields (`started_on` and
`ended_on`, `starts_on` and `ends_on`) or inside a range of years (`2019-2021`) or of numeric
months (`1-9/2022`) a record's text states. A full date inside such a period is not accepted:
the grader cannot tell which record a date of the answer belongs to, so it would accept an
invented day of one record inside another's period (the Q02-en r1 answer's "1 Jan 2022" lies
inside the support answer engine's run). The evidence's own free text counts too: a year or a
month a record's summary names is a date of that record.

A reversed or impossible range gives only its ends, and so does one longer than a year (366
days) for a day range or than 60 years (a working life) for a period, a year range or a month
range; a longer one is more likely a misread number than a period and would accept nearly every
year. An empty end field gives no period. The ranges are merged and searched by bisection, so a
check costs time near linear in the evidence and the text.

Recognized forms, case-insensitive: `2022-01-10` and `2022-01`; `10 January 2022`, `10 Jan 2022`,
`10th of January 2022`, `January 10, 2022`, `Jan 10th 2022`, `January 2022`; `10. ledna 2022`,
`10. 1. 2022`, `10.1.2022`, `leden 2022`, `v lednu 2022`, `od ledna 2022`, `lednem 2022`,
`1/2022`; a range of two days sharing a year (`6. 3. až 12. 3. 2026`, `6 March to 12 April
2026`, `March 6 to April 12, 2026`) or a month and year (`6-12 March 2026`, `March 6-12, 2026`,
`6. až 12. března 2026`, `6.-12. 3. 2026`; the dash may also be an en or em dash), whose first day
is a full date too; a range of years with a hyphen (`2019-2021`) or of numeric months
(`1-9/2022`); an ISO instant by its date part (`2026-03-12T10:00:00Z`); and a year from 1900 to
2099 standing alone. A day and month without a year are not checked: they could be any year. No
pattern nests a repetition, and no two adjacent repetitions can match the same characters (the
whitespace before a year's optional comma is `\s*(?:,\s*)?`, not `\s*,?\s*`), so a failed
attempt at a date word costs time linear in what follows it, and the scan is linear in the text
(`tests/evals/test_date_grader.py`).

Known limits: a date in a form above that names no record but restates the visitor's own words
or an earlier answer of the conversation fails; since today's date (with its month and year) is
always accepted, a wrong claim that something happened today is not caught; a month or a year
inside a period of one record is accepted for a claim about another, and a full date inside a
period that the answer truthfully computes (a day between the ends no record names) fails; two
numbers joined by a dash or "to" before a date are read as a day range ("Version 2 - 28 February
2025 release", "Items 1-30 June 2024 report"); a number from 1900 to 2099 that is no year (such
as a count) is read as a year; a date in another form (`10/01/2022`, a weekday without a date,
"last spring") is not seen.

`weekday_failures` (#597) checks a weekday named next to a date against the calendar: before it
("Monday, 9 March", "ve čtvrtek 12. března", "Thu 12 Mar 2026") or after it ("9 March (Monday)",
"March 11, a Friday", "9. března byl pondělí"), in English (with its abbreviations) and Czech. A
date without a year is read in the year of today's clock date, and not checked without one; an
impossible date is not checked; a weekday after a date that another date follows belongs to that
next date ("9 March, Tuesday 10 March"). Known limits: a weekday more than a comma, a bracket, a
dash, "the" or "was/is/fell on" ("byl/je/připadl na") and an article away from its date, a
relative day ("last Monday") and a weekday whose date has no month ("Monday the 9th") are not
checked.
"""

from __future__ import annotations

import bisect
import calendar
import datetime
import re
from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field
from typing import Any, Final, Literal
from zoneinfo import ZoneInfo

Precision = Literal["day", "month", "year"]

#: The calendar of the content API's diary days; an instant in the evidence counts by its day there.
PRAGUE: Final = ZoneInfo("Europe/Prague")

#: The English month names and abbreviations, and the Czech month names in the nominative,
#: genitive, locative and instrumental case, each with its month number.
_MONTH_WORDS: Final[dict[str, int]] = {}
for _number, _forms in enumerate(
    (
        ("january", "jan", "leden", "ledna", "lednu", "lednem"),
        ("february", "feb", "únor", "února", "únoru", "únorem"),
        ("march", "mar", "březen", "března", "březnu", "březnem"),
        ("april", "apr", "duben", "dubna", "dubnu", "dubnem"),
        ("may", "květen", "května", "květnu", "květnem"),
        ("june", "jun", "červen", "června", "červnu", "červnem"),
        ("july", "jul", "červenec", "července", "červenci", "červencem"),
        ("august", "aug", "srpen", "srpna", "srpnu", "srpnem"),
        ("september", "sep", "sept", "září", "zářím"),
        ("october", "oct", "říjen", "října", "říjnu", "říjnem"),
        ("november", "nov", "listopad", "listopadu", "listopadem"),
        ("december", "dec", "prosinec", "prosince", "prosinci", "prosincem"),
    ),
    start=1,
):
    for _form in _forms:
        _MONTH_WORDS[_form] = _number

#: A month name; longer forms first, so that "červenec" is not read as "červen". An abbreviation
#: may end with a dot.
_MONTH: Final = (
    r"(?:"
    + "|".join(re.escape(form) for form in sorted(_MONTH_WORDS, key=len, reverse=True))
    + r")(?![^\W\d_])\.?"
)
_YEAR: Final = r"(?:19|20)\d\d"
_DAY: Final = r"(?:3[01]|[12]\d|0?[1-9])(?!\d)"
_NUMERIC_MONTH: Final = r"(?:1[0-2]|0?[1-9])(?!\d)"
_ORDINAL: Final = r"(?:st|nd|rd|th)?"
#: A range's dash or word: an en or em dash, a hyphen, "to", "until", "až", "do".
_RANGE: Final = r"\s*(?:[\u2013\u2014-]|to|until|až|do)\s*"
#: Whitespace with at most one comma before a year. Written so that one whitespace run can be split
#: only one way: `\s*,?\s*` could split it at every point and makes a failed match quadratic.
_COMMA: Final = r"\s*(?:,\s*)?"
#: An ISO instant's time and offset after its date: "T10:00:00Z", "T10:00+01:00".
_TIME: Final = r"(?:T[\d:.]+(?:Z|[+-]\d{2}:?\d{2})?)?"
#: No letter, digit or joining character before or after a date.
_START: Final = r"(?<![\w./:-])"
_END: Final = r"(?![^\W_]|[-/]\w|\.\d)"

_PATTERN: Final = re.compile(
    _START
    + r"(?:"
    # A range of two days with their months and a shared year: "6. 3. až 12. 3. 2026",
    # "6 March to 12 April 2026" and "March 6 to April 12, 2026".
    + rf"(?P<pd1>{_DAY}){_ORDINAL}\.?\s*(?:of\s+)?(?P<pm1>{_MONTH}|{_NUMERIC_MONTH}\.){_RANGE}"
    + rf"(?P<pd2>{_DAY}){_ORDINAL}\.?\s*(?:of\s+)?(?P<pm2>{_MONTH}|{_NUMERIC_MONTH}\.)"
    + rf"{_COMMA}(?P<py>{_YEAR})"
    + rf"|(?P<qm1>{_MONTH})\s*(?P<qd1>{_DAY}){_ORDINAL}{_RANGE}(?P<qm2>{_MONTH})\s*"
    + rf"(?P<qd2>{_DAY}){_ORDINAL}{_COMMA}(?P<qy>{_YEAR})"
    # A day range with its shared month and year: "6-12 March 2026", "6. až 12. března 2026",
    # "6.-12. 3. 2026" and "March 6-12, 2026", with any of the range dashes.
    + rf"|(?P<rd1>{_DAY}){_ORDINAL}\.?{_RANGE}(?P<rd2>{_DAY}){_ORDINAL}\.?\s*(?:of\s+)?"
    + rf"(?P<rm>{_MONTH}|{_NUMERIC_MONTH}\.){_COMMA}(?P<ry>{_YEAR})"
    + rf"|(?P<rbm>{_MONTH})\s*(?P<rbd1>{_DAY}){_ORDINAL}{_RANGE}(?P<rbd2>{_DAY}){_ORDINAL}"
    + rf"{_COMMA}(?P<rby>{_YEAR})"
    # A range of years with a hyphen: "2019-2021" (with a dash, each year is read alone).
    + rf"|(?P<yr1>{_YEAR})-(?P<yr2>{_YEAR})"
    # ISO: "2022-01-10", an instant "2022-01-10T10:00:00Z" by its date part, and "2022-01".
    + rf"|(?P<iy>{_YEAR})-(?P<im>1[0-2]|0[1-9])(?:-(?P<id>3[01]|[12]\d|0[1-9]){_TIME})?"
    # A day before the month: "10 January 2022", "10th of Jan 2022", "10. ledna 2022",
    # "10. 1. 2022", "10.1.2022".
    + rf"|(?P<dd>{_DAY}){_ORDINAL}\.?\s*(?:of\s+)?"
    + rf"(?P<dm>{_MONTH}|{_NUMERIC_MONTH}\.){_COMMA}(?P<dy>{_YEAR})"
    # A month before the day: "January 10, 2022", "Jan 10th 2022".
    + rf"|(?P<md>{_MONTH})\s*(?P<mdd>{_DAY}){_ORDINAL},?\s*(?P<mdy>{_YEAR})"
    # A month and year: "January 2022", "v lednu 2022", "1/2022".
    + rf"|(?P<mm>{_MONTH}){_COMMA}(?P<my>{_YEAR})"
    # A range of numeric months: "1-9/2022", "1 až 9/2022".
    + rf"|(?P<nr1>{_NUMERIC_MONTH}){_RANGE}(?P<nr2>{_NUMERIC_MONTH})/(?P<nry>{_YEAR})"
    + rf"|(?P<nm>{_NUMERIC_MONTH})/(?P<ny>{_YEAR})"
    # A year alone.
    + rf"|(?P<y>{_YEAR})"
    + r")"
    + _END,
    re.IGNORECASE,
)


@dataclass(frozen=True)
class DateMention:
    """One date of a text: as written, and its ISO value at its own precision."""

    written: str
    precision: Precision
    #: `2022-01-10`, `2022-01` or `2022`.
    value: str


def mentions(text: str) -> list[DateMention]:
    """The dates `text` states, in the order written; a range's first day is a date of its own."""
    return [mention for match in _PATTERN.finditer(text) for mention in _match_mentions(match)]


#: The groups whose match is a range of two days; every day between its ends is a date it states.
_DAY_RANGES: Final = ("pd1", "qm1", "rd1", "rbm")


def _match_mentions(match: re.Match[str]) -> list[DateMention]:
    """The dates of one match of `_PATTERN`, in the order written."""
    found: list[DateMention] = []
    written = match.group(0)
    groups = match.groupdict()
    if groups["pd1"] is not None:
        found += _days(written, groups["py"], _month(groups["pm1"]), (groups["pd1"],))
        found += _days(written, groups["py"], _month(groups["pm2"]), (groups["pd2"],))
    elif groups["qm1"] is not None:
        found += _days(written, groups["qy"], _month(groups["qm1"]), (groups["qd1"],))
        found += _days(written, groups["qy"], _month(groups["qm2"]), (groups["qd2"],))
    elif groups["rd1"] is not None:
        month = _month(groups["rm"])
        found += _days(written, groups["ry"], month, (groups["rd1"], groups["rd2"]))
    elif groups["rbm"] is not None:
        month = _month(groups["rbm"])
        found += _days(written, groups["rby"], month, (groups["rbd1"], groups["rbd2"]))
    elif groups["yr1"] is not None:
        found.append(DateMention(written, "year", groups["yr1"]))
        found.append(DateMention(written, "year", groups["yr2"]))
    elif groups["iy"] is not None:
        if groups["id"] is not None:
            found += _days(written, groups["iy"], int(groups["im"]), (groups["id"],))
        else:
            found.append(DateMention(written, "month", f"{groups['iy']}-{groups['im']}"))
    elif groups["dd"] is not None:
        found += _days(written, groups["dy"], _month(groups["dm"]), (groups["dd"],))
    elif groups["md"] is not None:
        found += _days(written, groups["mdy"], _month(groups["md"]), (groups["mdd"],))
    elif groups["mm"] is not None:
        found.append(DateMention(written, "month", f"{groups['my']}-{_month(groups['mm']):02}"))
    elif groups["nr1"] is not None:
        for number in (groups["nr1"], groups["nr2"]):
            found.append(DateMention(written, "month", f"{groups['nry']}-{int(number):02}"))
    elif groups["nm"] is not None:
        found.append(DateMention(written, "month", f"{groups['ny']}-{int(groups['nm']):02}"))
    else:
        found.append(DateMention(written, "year", groups["y"]))
    return found


def _month(word: str) -> int:
    """The number of a month name or of a numeric month with its dot ("3.")."""
    stripped = word.rstrip(".").casefold()
    return int(stripped) if stripped.isdigit() else _MONTH_WORDS[stripped]


def _days(written: str, year: str, month: int, days: Iterable[str]) -> list[DateMention]:
    """Full dates of one year and month; an impossible date (31 February) is still a date."""
    return [
        DateMention(written, "day", f"{year}-{month:02}-{int(day):02}")
        for day in days
        if day is not None
    ]


class _Ranges:
    """Merged, sorted ranges of ISO days; finds one overlapping a span by binary search."""

    def __init__(self, ranges: Iterable[tuple[str, str]]) -> None:
        merged: list[tuple[str, str]] = []
        for first, last in sorted(ranges):
            if merged and first <= merged[-1][1]:
                merged[-1] = (merged[-1][0], max(merged[-1][1], last))
            else:
                merged.append((first, last))
        self._starts = [first for first, _ in merged]
        self._ends = [last for _, last in merged]

    def overlaps(self, first: str, last: str) -> bool:
        index = bisect.bisect_right(self._starts, last) - 1
        return index >= 0 and self._ends[index] >= first


@dataclass(frozen=True)
class KnownDates:
    """The dates a turn's evidence holds, at every precision, and the ranges it states."""

    days: frozenset[str]
    months: frozenset[str]
    years: frozenset[str]
    #: Ranges every day, month and year of which counts: a record's day ranges and the window.
    day_ranges: _Ranges
    #: Ranges whose months and years count, but not their days: a record's start and end fields,
    #: its year ranges and its month ranges.
    month_ranges: _Ranges

    def holds(self, mention: DateMention) -> bool:
        known = {"day": self.days, "month": self.months, "year": self.years}[mention.precision]
        if mention.value in known:
            return True
        first, last = _span(mention)
        if self.day_ranges.overlaps(first, last):
            return True
        return mention.precision != "day" and self.month_ranges.overlaps(first, last)


def _span(mention: DateMention) -> tuple[str, str]:
    """The first and last ISO day a mention covers (a month's last as its 31st: only compared)."""
    if mention.precision == "day":
        return mention.value, mention.value
    if mention.precision == "month":
        return f"{mention.value}-01", f"{mention.value}-31"
    return f"{mention.value}-01-01", f"{mention.value}-12-31"


#: An ISO date at the start of an evidence string, alone or as an instant's date part.
_ISO_VALUE: Final = re.compile(r"\d{4}-\d{2}-\d{2}(?:[T ][\d:.]+(?:Z|[+-]\d{2}:?\d{2})?)?")

#: The pairs of a record's fields that start and end one period.
_PERIOD_FIELDS: Final = (("started_on", "ended_on"), ("starts_on", "ends_on"))

#: The longest day range whose days between its ends count: a year. A longer one is no window.
_LONGEST_DAY_RANGE: Final = 366
#: The longest period, year range or month range whose months and years between its ends count,
#: in years: a working life. A longer one (such as "1900-2099") is more likely a misread number
#: than a period, and would accept nearly every year.
_LONGEST_PERIOD_YEARS: Final = 60


@dataclass
class _Collected:
    days: set[str] = field(default_factory=set)
    months: set[str] = field(default_factory=set)
    years: set[str] = field(default_factory=set)
    day_ranges: list[tuple[str, str]] = field(default_factory=list)
    month_ranges: list[tuple[str, str]] = field(default_factory=list)


def known_dates(
    evidence: Iterable[Mapping[str, Any]], window: Iterable[str] = (), today: str | None = None
) -> KnownDates:
    """Every date of the evidence items (their record ids and data), the window and the clock.

    An ISO value counts at day precision (an instant by its Europe/Prague day and by its own date
    part); a `year` number counts as a year; the free text of a record counts by the dates it
    states. A range of two days a record's text states counts by every day from its first to its
    last; a record's start and end fields, a year range and a month range its text states count
    by every month and year between their ends, but not by their days. `window` names the bounds
    of a requested window: every day from the earliest to the latest counts. `today` is the
    clock's date the chat request gives. Each day also gives its month and year, each month its
    year.
    """
    collected = _Collected()
    bounds = tuple(window)
    collected.days.update(bounds)
    if bounds:
        _add_range(collected.day_ranges, min(bounds), max(bounds), longest_days=_LONGEST_DAY_RANGE)
    if today is not None:
        collected.days.add(today)
    for item in evidence:
        data = item.get("data")
        for key, value in _leaves(data, None):
            if isinstance(value, bool):
                continue
            if isinstance(value, int) and (key == "year" or str(key).endswith("_year")):
                collected.years.add(str(value))
            elif isinstance(value, str):
                _collect(value, collected)
        for record in _mappings(data):
            _collect_period(record, collected)
        record_id = item.get("record_id")
        if isinstance(record_id, str):
            _collect(record_id, collected)
    collected.months.update(day[:7] for day in collected.days)
    collected.years.update(month[:4] for month in collected.months)
    return KnownDates(
        frozenset(collected.days),
        frozenset(collected.months),
        frozenset(collected.years),
        _Ranges(collected.day_ranges),
        _Ranges(collected.month_ranges),
    )


def _collect(value: str, collected: _Collected) -> None:
    if _ISO_VALUE.fullmatch(value):
        collected.days.add(value[:10])
        if len(value) > 10:
            try:
                instant = datetime.datetime.fromisoformat(value.replace("Z", "+00:00"))
            except ValueError:
                # Not a real instant (month 13, hour 99): only its written date part counts.
                return
            if instant.tzinfo is not None:
                collected.days.add(instant.astimezone(PRAGUE).date().isoformat())
        return
    known = {"day": collected.days, "month": collected.months, "year": collected.years}
    for match in _PATTERN.finditer(value):
        stated = _match_mentions(match)
        for mention in stated:
            known[mention.precision].add(mention.value)
        first, last = stated[0].value, stated[-1].value
        if any(match.group(name) is not None for name in _DAY_RANGES):
            _add_range(collected.day_ranges, first, last, longest_days=_LONGEST_DAY_RANGE)
        elif match.group("yr1") is not None:
            _add_range(collected.month_ranges, f"{first}-01-01", f"{last}-12-31")
        elif match.group("nr1") is not None:
            _add_range(collected.month_ranges, f"{first}-01", f"{last}-01")


def _collect_period(record: Mapping[object, object], collected: _Collected) -> None:
    """A record's period between its start and end fields; an empty end gives no period."""
    for start_field, end_field in _PERIOD_FIELDS:
        start, end = record.get(start_field), record.get(end_field)
        if (
            isinstance(start, str)
            and isinstance(end, str)
            and _ISO_VALUE.fullmatch(start)
            and _ISO_VALUE.fullmatch(end)
        ):
            _add_range(collected.month_ranges, start[:10], end[:10])


def _add_range(ranges: list[tuple[str, str]], first: str, last: str, longest_days: int = 0) -> None:
    """Add the range from `first` to `last` (ISO days, or months for a month range) to `ranges`;
    none for an impossible or reversed range, or one longer than `longest_days` (when given) or
    than `_LONGEST_PERIOD_YEARS`."""
    try:
        if len(first) == 7:
            start = datetime.date.fromisoformat(f"{first}-01")
            month_end = datetime.date.fromisoformat(f"{last}-01")
            end = month_end.replace(day=calendar.monthrange(month_end.year, month_end.month)[1])
        else:
            start = datetime.date.fromisoformat(first)
            end = datetime.date.fromisoformat(last)
    except ValueError:
        return
    if end < start or end.year - start.year > _LONGEST_PERIOD_YEARS:
        return
    if longest_days and (end - start).days > longest_days:
        return
    ranges.append((start.isoformat(), end.isoformat()))


def _mappings(value: object) -> Iterable[Mapping[object, object]]:
    if isinstance(value, Mapping):
        yield value
        for item in value.values():
            yield from _mappings(item)
    elif isinstance(value, list):
        for item in value:
            yield from _mappings(item)


def _leaves(value: object, key: object) -> Iterable[tuple[object, object]]:
    if isinstance(value, Mapping):
        for name, item in value.items():
            yield from _leaves(item, name)
    elif isinstance(value, list):
        for item in value:
            yield from _leaves(item, key)
    else:
        yield key, value


def date_failures(
    text: str,
    evidence: Iterable[Mapping[str, Any]],
    window: Iterable[str] = (),
    today: str | None = None,
) -> list[str]:
    """One failure for each date of `text` that no evidence item, window day or `today` holds."""
    known = known_dates(evidence, window, today)
    failures: list[str] = []
    for mention in mentions(text):
        if not known.holds(mention):
            failure = f"the date {mention.written!r} ({mention.value}) is in no record of this turn"
            if failure not in failures:
                failures.append(failure)
    return failures


#: Weekday names in the English and Czech forms the agent writes, with English abbreviations, by
#: their `datetime.date.weekday()` number.
_WEEKDAY_WORDS: Final[dict[str, int]] = {}
for _number, _forms in enumerate(
    (
        ("monday", "mon", "pondělí", "pondělka", "pondělku"),
        ("tuesday", "tue", "tues", "úterý"),
        ("wednesday", "wed", "středa", "středu", "středy", "středě"),
        ("thursday", "thu", "thur", "thurs", "čtvrtek", "čtvrtka", "čtvrtku"),
        ("friday", "fri", "pátek", "pátku", "pátka"),
        ("saturday", "sat", "sobota", "sobotu", "soboty", "sobotě"),
        ("sunday", "sun", "neděle", "neděli"),
    )
):
    for _form in _forms:
        _WEEKDAY_WORDS[_form] = _number
_WEEKDAY_NAMES: Final = (
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
)

_WEEKDAY: Final = (
    r"(?<![^\W\d_])(?P<weekday>"
    + "|".join(re.escape(form) for form in sorted(_WEEKDAY_WORDS, key=len, reverse=True))
    + r")(?![^\W\d_])\.?"
)
#: A day with its month and an optional year, as next to a weekday: "9 March", "9. března 2026",
#: "11. 3.", "March 10th, 2026" and ISO "2026-03-10".
_WEEKDAY_DATE: Final = (
    r"(?P<date>"
    + rf"(?P<iy>{_YEAR})-(?P<im>1[0-2]|0[1-9])-(?P<id>3[01]|[12]\d|0[1-9])(?!\d)"
    + rf"|(?P<dd>{_DAY}){_ORDINAL}\.?\s*(?:of\s+)?(?P<dm>{_MONTH}|{_NUMERIC_MONTH}\.)"
    + rf"(?:{_COMMA}(?P<dy>{_YEAR})(?!\d))?"
    + rf"|(?P<md>{_MONTH})\s*(?P<mdd>{_DAY}){_ORDINAL}(?:,?\s*(?P<mdy>{_YEAR})(?!\d))?"
    + r")"
)
#: A weekday before its date: "Monday, 9 March", "ve čtvrtek 12. března", "Tuesday the 10th of
#: March".
_WEEKDAY_FIRST: Final = re.compile(
    _WEEKDAY + r",?\s*(?:the\s+)?" + _START + _WEEKDAY_DATE, re.IGNORECASE
)
#: A weekday after its date: "9 March (Monday)", "March 11, a Friday", "9. března byl čtvrtek".
#: A weekday that a date follows belongs to that next date ("9 March, Tuesday 10 March").
_DATE_FIRST: Final = re.compile(
    _START
    + _WEEKDAY_DATE
    + r"\s*(?:[(,\u2013\u2014-]\s*)?"
    + r"(?:(?:was|is|fell\s+on|byl[oa]?|je|připadl[oa]?\s+na)\s+)?(?:an?\s+)?"
    + _WEEKDAY
    + rf"(?!\s*,?\s*(?:the\s+)?(?:\d|{_MONTH}))",
    re.IGNORECASE,
)


def weekday_failures(text: str, today: str | None = None) -> list[str]:
    """One failure for each weekday `text` names next to a date that is not that date's weekday.

    A date without a year is read in the year of `today` (the clock's date the chat request gives)
    and is not checked without it; an impossible date is not checked (#597)."""
    failures: list[str] = []
    for pattern in (_WEEKDAY_FIRST, _DATE_FIRST):
        for match in pattern.finditer(text):
            failure = _weekday_failure(match, today)
            if failure is not None and failure not in failures:
                failures.append(failure)
    return failures


def _weekday_failure(match: re.Match[str], today: str | None) -> str | None:
    groups = match.groupdict()
    if groups["iy"] is not None:
        year, month, day = groups["iy"], int(groups["im"]), groups["id"]
    elif groups["dd"] is not None:
        year, month, day = groups["dy"], _month(groups["dm"]), groups["dd"]
    else:
        year, month, day = groups["mdy"], _month(groups["md"]), groups["mdd"]
    if year is None:
        if today is None:
            return None
        year = today[:4]
    try:
        date = datetime.date(int(year), month, int(day))
    except ValueError:
        return None
    named = _WEEKDAY_WORDS[groups["weekday"].casefold()]
    if named == date.weekday():
        return None
    return (
        f"the weekday {groups['weekday']!r} of {groups['date']} ({date.isoformat()}) is wrong:"
        f" that day is a {_WEEKDAY_NAMES[date.weekday()]}"
    )
