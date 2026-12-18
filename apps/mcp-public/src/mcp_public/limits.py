"""Who a client is and how much it may do: per-client sliding-window rates and requests in flight.

A client is its address: an IPv4 address, or the /64 network of an IPv6 address (one subscriber
usually holds a whole /64). `X-Forwarded-For` names the client only when the connecting peer is one
of the configured trusted proxies; then the header is read from the right and the first entry that
is not itself a trusted proxy is the client. An unreadable header falls back to the peer.

No table holds an address: a client is known by a keyed hash of its address (`ClientKeys`), whose
key is drawn per process and never leaves memory. A hash stays in memory while its client has
requests inside a window or in flight; nothing here writes it anywhere. Every table is bounded:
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
from dataclasses import dataclass
from typing import Literal

from mcp_public.config import Network

#: The address of a client whose address cannot be read; all such clients share one budget.
_UNKNOWN_CLIENT = "unknown"


class ClientKeys:
    """The rate and in-flight key of each request: a keyed hash of its client's address.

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

    code: Literal["rate_limited", "busy", "too_many_in_flight"]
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


class InFlight:
    """At most `per_client` requests of one client being answered at once.

    A request is admitted before the SDK sees it and released when its answer is sent, when it
    fails and when its client goes away (`release` belongs in a `finally`). A refused client is
    told to retry after a second: a request in flight ends within the read timeout.
    """

    #: The wait a client at its bound is told, in whole seconds.
    RETRY_AFTER = 1

    def __init__(self, *, per_client: int) -> None:
        self._per_client = per_client
        self._held: dict[str, int] = {}

    def admit(self, key: str) -> Refusal | None:
        """Holds one place for `key`, or says why none is free (a refused one holds nothing)."""
        held = self._held.get(key, 0)
        if held >= self._per_client:
            return Refusal("too_many_in_flight", 429, self.RETRY_AFTER)
        self._held[key] = held + 1
        return None

    def release(self, key: str) -> None:
        """Frees the place `admit` held for `key`."""
        remaining = self._held[key] - 1
        if remaining:
            self._held[key] = remaining
        else:
            del self._held[key]
