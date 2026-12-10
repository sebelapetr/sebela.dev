r"""Every date an answer states comes from the records read in its turn (#356).

`date_failures` finds the dates of an answer's text, in the English and Czech forms the agent
writes and in ISO form, and checks each against the dates of the turn's evidence (the tool results
the approved answer could use) at its own precision: a full date against the full dates, a month
and year against their months, a year alone against their years. Owner decisions:
today's clock date (`FIXED_TODAY`, the `<today>` of the chat request) is accepted in every case;
every day of a requested window (Q10's last seven days before `FIXED_TODAY`, whose bounds the
agent computes rather than reads) is accepted where the case names its bounds
(`Expectation.window_dates`); and every day inside a range of two days a record's text states.
The evidence's own free text counts too: a year or a month a record's summary names is a date of
that record.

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
always accepted, a wrong claim that something happened today is not caught; a record's separate
start and end fields, a year range and a month range give only their ends, not the dates between;
two numbers joined by a dash or "to" before a date are read as a day range ("Version 2 - 28
February 2025 release", "Items 1-30 June 2024 report"); a number from 1900 to 2099 that is no
year (such as a count) is read as a year; a date in another form (`10/01/2022`, a weekday
without a date, "last spring") is not seen.
"""

from __future__ import annotations

import datetime
import re
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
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


@dataclass(frozen=True)
class KnownDates:
    """The dates a turn's evidence holds, at every precision."""

    days: frozenset[str]
    months: frozenset[str]
    years: frozenset[str]

    def holds(self, mention: DateMention) -> bool:
        known = {"day": self.days, "month": self.months, "year": self.years}[mention.precision]
        return mention.value in known


#: An ISO date at the start of an evidence string, alone or as an instant's date part.
_ISO_VALUE: Final = re.compile(r"\d{4}-\d{2}-\d{2}(?:[T ][\d:.]+(?:Z|[+-]\d{2}:?\d{2})?)?")


def known_dates(
    evidence: Iterable[Mapping[str, Any]], window: Iterable[str] = (), today: str | None = None
) -> KnownDates:
    """Every date of the evidence items (their record ids and data), the window and the clock.

    An ISO value counts at day precision (an instant by its Europe/Prague day and by its own date
    part); a `year` number counts as a year; the free text of a record counts by the dates it
    states, a range of two days by every day from its first to its last. `window` names the
    bounds of a requested window: every day from the earliest to the latest counts. `today` is
    the clock's date the chat request gives. Each day also gives its month and year, each month
    its year.
    """
    bounds = tuple(window)
    days: set[str] = set(bounds)
    if bounds:
        days.update(_between(min(bounds), max(bounds)))
    if today is not None:
        days.add(today)
    months: set[str] = set()
    years: set[str] = set()
    for item in evidence:
        for key, value in _leaves(item.get("data"), None):
            if isinstance(value, bool):
                continue
            if isinstance(value, int) and (key == "year" or str(key).endswith("_year")):
                years.add(str(value))
            elif isinstance(value, str):
                _collect(value, days, months, years)
        record_id = item.get("record_id")
        if isinstance(record_id, str):
            _collect(record_id, days, months, years)
    months.update(day[:7] for day in days)
    years.update(month[:4] for month in months)
    return KnownDates(frozenset(days), frozenset(months), frozenset(years))


def _collect(value: str, days: set[str], months: set[str], years: set[str]) -> None:
    if _ISO_VALUE.fullmatch(value):
        days.add(value[:10])
        if len(value) > 10:
            try:
                instant = datetime.datetime.fromisoformat(value.replace("Z", "+00:00"))
            except ValueError:
                # Not a real instant (month 13, hour 99): only its written date part counts.
                return
            if instant.tzinfo is not None:
                days.add(instant.astimezone(PRAGUE).date().isoformat())
        return
    for match in _PATTERN.finditer(value):
        stated = _match_mentions(match)
        for mention in stated:
            {"day": days, "month": months, "year": years}[mention.precision].add(mention.value)
        if any(match.group(name) is not None for name in _DAY_RANGES):
            days.update(_between(stated[0].value, stated[-1].value))


#: The longest range whose days between its ends count: a year. A longer one is no window.
_LONGEST_RANGE: Final = 366


def _between(first: str, last: str) -> list[str]:
    """Every day from `first` to `last`; none for an impossible or reversed range or one
    longer than a year (366 days)."""
    try:
        start = datetime.date.fromisoformat(first)
        end = datetime.date.fromisoformat(last)
    except ValueError:
        return []
    length = (end - start).days
    if not 0 <= length <= _LONGEST_RANGE:
        return []
    return [(start + datetime.timedelta(days=offset)).isoformat() for offset in range(length + 1)]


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
