"""Who a client is and how much it may do: per-client sliding-window rates and session bounds.

A client is its address: an IPv4 address, or the /64 network of an IPv6 address (one subscriber
usually holds a whole /64). `X-Forwarded-For` names the client only when the connecting peer is one
of the configured trusted proxies; then the header is read from the right and the first entry that
is not itself a trusted proxy is the client. An unreadable header falls back to the peer.

No table holds an address: a client is known by a keyed hash of its address (`ClientKeys`), whose
key is drawn per process and never leaves memory. A hash stays in memory while its client has
requests inside a window or open sessions; nothing here writes it anywhere. Every table is bounded:
a full rate table refuses a new client as busy (fail closed) until entries expire.
"""

from __future__ import annotations

import hashlib
import hmac
import ipaddress
import math
import secrets
from collections import OrderedDict, deque
from collections.abc import Callable, Iterable
from dataclasses import dataclass, field
from typing import Literal

from mcp_public.config import Network

#: The address of a client whose address cannot be read; all such clients share one budget.
_UNKNOWN_CLIENT = "unknown"


class ClientKeys:
    """The rate and session key of each request: a keyed hash of its client's address.

    The hash key is drawn once per instance (one per process), so a key cannot be traced back to
    an address without the process's memory and cannot be matched against another run.
    """

    def __init__(self, trusted: tuple[Network, ...]) -> None:
        self._trusted = trusted
        self._secret = secrets.token_bytes(32)

    def key(self, peer: str | None, forwarded: Iterable[str]) -> str:
        """The key of a request from `peer` with its `X-Forwarded-For` values."""
        client = _client_address(peer, forwarded, self._trusted)
        return hmac.new(self._secret, client.encode(), hashlib.sha256).hexdigest()[:32]


def _client_address(
    peer: str | None, forwarded: Iterable[str], trusted: tuple[Network, ...]
) -> str:
    address = _address(peer)
    if address is None:
        return _UNKNOWN_CLIENT
    if trusted and _is_trusted(address, trusted):
        entries = [entry.strip() for value in forwarded for entry in value.split(",")]
        chosen = _forwarded_client(entries, trusted)
        if chosen is not None:
            address = chosen
    if isinstance(address, ipaddress.IPv6Address):
        return str(ipaddress.IPv6Network((address, 64), strict=False))
    return str(address)


type _Address = ipaddress.IPv4Address | ipaddress.IPv6Address


def _address(value: str | None) -> _Address | None:
    if not value:
        return None
    try:
        address = ipaddress.ip_address(value.strip())
    except ValueError:
        return None
    if isinstance(address, ipaddress.IPv6Address) and address.ipv4_mapped is not None:
        return address.ipv4_mapped
    return address


def _is_trusted(address: _Address, trusted: tuple[Network, ...]) -> bool:
    return any(address.version == network.version and address in network for network in trusted)


def _forwarded_client(entries: list[str], trusted: tuple[Network, ...]) -> _Address | None:
    if not entries or len(entries) > 64:
        return None
    for entry in reversed(entries):
        address = _address(entry)
        if address is None:
            return None
        if not _is_trusted(address, trusted):
            return address
    return None


@dataclass(frozen=True)
class Refusal:
    """Why a request is refused: a stable code, its HTTP status and, for a rate, the wait."""

    code: Literal["rate_limited", "busy", "too_many_sessions"]
    status: int
    retry_after: int | None = None


class RateLimiter:
    """At most `limit` requests per client in any `window` seconds, for at most `max_tracked`."""

    def __init__(
        self, *, limit: int, window: float, max_tracked: int, clock: Callable[[], float]
    ) -> None:
        self._limit = limit
        self._window = window
        self._max_tracked = max_tracked
        self._clock = clock
        # Ordered by the latest request, so the clients that can expire first come first.
        self._hits: OrderedDict[str, deque[float]] = OrderedDict()

    def admit(self, key: str) -> Refusal | None:
        """Counts one request of `key`, or says why it is refused (a refused one is not counted)."""
        now = self._clock()
        self._forget_expired(now)
        hits = self._hits.get(key)
        if hits is None:
            if len(self._hits) >= self._max_tracked:
                return Refusal("busy", 503)
            hits = self._hits[key] = deque()
        while hits and hits[0] <= now - self._window:
            hits.popleft()
        if len(hits) >= self._limit:
            wait = max(1, math.ceil(hits[0] + self._window - now))
            return Refusal("rate_limited", 429, wait)
        hits.append(now)
        self._hits.move_to_end(key)
        return None

    def _forget_expired(self, now: float) -> None:
        while self._hits:
            key, hits = next(iter(self._hits.items()))
            if hits and hits[-1] > now - self._window:
                return
            del self._hits[key]


@dataclass
class _Session:
    owner: str
    last_used: float = field(default=0.0)


class Sessions:
    """Open sessions, bounded overall and per client, each closed after `idle` seconds unused.

    A client at its own bound is told how long until its first session closes for being idle.
    """

    def __init__(
        self, *, limit: int, per_client: int, idle: float, clock: Callable[[], float]
    ) -> None:
        self._limit = limit
        self._per_client = per_client
        self._idle = idle
        self._clock = clock
        self._open: OrderedDict[str, _Session] = OrderedDict()
        self._per_owner: dict[str, int] = {}

    def open(self, owner: str) -> str | Refusal:
        """A new session identifier for `owner`, or why none can be opened now."""
        now = self._clock()
        self._close_idle(now)
        if self._per_owner.get(owner, 0) >= self._per_client:
            return Refusal("too_many_sessions", 429, self._first_close(owner, now))
        if len(self._open) >= self._limit:
            return Refusal("busy", 503)
        session = secrets.token_urlsafe(32)
        self._open[session] = _Session(owner=owner, last_used=now)
        self._per_owner[owner] = self._per_owner.get(owner, 0) + 1
        return session

    def use(self, session: str, owner: str) -> bool:
        """Whether `session` is open and belongs to `owner`; a use keeps it open longer."""
        now = self._clock()
        self._close_idle(now)
        found = self._open.get(session)
        if found is None or not secrets.compare_digest(found.owner, owner):
            return False
        found.last_used = now
        self._open.move_to_end(session)
        return True

    def close(self, session: str, owner: str) -> bool:
        """Closes `session` of `owner`; false when there is no such session."""
        if not self.use(session, owner):
            return False
        self._drop(session)
        return True

    def _first_close(self, owner: str, now: float) -> int:
        """Whole seconds until the first of `owner`'s sessions closes for being idle."""
        last_used = min(found.last_used for found in self._open.values() if found.owner == owner)
        return max(1, math.ceil(last_used + self._idle - now))

    def _close_idle(self, now: float) -> None:
        while self._open:
            session, found = next(iter(self._open.items()))
            if now - found.last_used < self._idle:
                return
            self._drop(session)

    def _drop(self, session: str) -> None:
        found = self._open.pop(session)
        remaining = self._per_owner[found.owner] - 1
        if remaining:
            self._per_owner[found.owner] = remaining
        else:
            del self._per_owner[found.owner]
