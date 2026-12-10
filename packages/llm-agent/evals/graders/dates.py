"""Every date an answer states comes from the records read in its turn (#356). Not implemented yet."""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any, Literal

Precision = Literal["day", "month", "year"]


@dataclass(frozen=True)
class DateMention:
    """One date of a text: as written, and its ISO value at its own precision."""

    written: str
    precision: Precision
    value: str


@dataclass(frozen=True)
class KnownDates:
    """The dates a turn's evidence holds, at every precision."""

    days: frozenset[str]
    months: frozenset[str]
    years: frozenset[str]

    def holds(self, mention: DateMention) -> bool:
        return mention.value in self.days


def mentions(text: str) -> list[DateMention]:
    """Not implemented yet."""
    del text
    return []


def known_dates(evidence: Iterable[Mapping[str, Any]], window: Iterable[str] = ()) -> KnownDates:
    """Not implemented yet."""
    del evidence, window
    return KnownDates(frozenset(), frozenset(), frozenset())


def date_failures(
    text: str, evidence: Iterable[Mapping[str, Any]], window: Iterable[str] = ()
) -> list[str]:
    """Not implemented yet."""
    del text, evidence, window
    return []
