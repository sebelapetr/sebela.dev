"""The server's settings, read once from the environment and validated before anything starts.

Nothing about the environment is hard-coded: the host, the port, the AI service's address, the
public base URL and the site origin always come from the environment. The bounds have defaults and
may be tightened or loosened by the environment; none of them may be switched off. The server holds
no credential of any kind: there is no setting for a key, a token or a password.
"""

from __future__ import annotations

import ipaddress
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Self

type Network = ipaddress.IPv4Network | ipaddress.IPv6Network


class ConfigError(Exception):
    """The environment does not describe a valid server; the message names the setting."""


@dataclass(frozen=True, kw_only=True)
class Settings:
    """Where the server listens, what it calls and the bounds it enforces."""

    host: str
    port: int
    #: The AI service's base URL; only its fixed read capability routes are ever called.
    ai_service_url: str
    #: The public origin of this server (`scheme://host[:port]`); the endpoint is `<base>/mcp`.
    base_url: str
    #: The website's origin; a record's canonical URL is this origin and its site path.
    site_origin: str
    #: Browser origins allowed to call the endpoint; a request with any other Origin is refused.
    allowed_origins: frozenset[str] = frozenset()
    #: Reverse proxies whose `X-Forwarded-For` is honoured; any other peer's header is ignored.
    trusted_proxies: tuple[Network, ...] = ()
    #: The largest request body read; a longer one is refused before it is parsed.
    body_limit_bytes: int = 65_536
    #: The largest AI service answer read; a longer one is refused, never truncated.
    result_limit_bytes: int = 262_144
    #: The longest one tool call may wait for the AI service.
    timeout_s: float = 8.0
    #: Tool calls in flight at once across all clients.
    max_concurrent: int = 8
    #: Requests one client may make in one rate window.
    rate_limit: int = 30
    rate_window_s: float = 60.0
    #: Clients the rate limiter tracks at once; a new client beyond them is refused as busy.
    rate_max_tracked: int = 10_000
    #: Open sessions overall and per client, and the idle time after which a session closes.
    max_sessions: int = 1_000
    max_sessions_per_client: int = 8
    session_idle_s: float = 600.0

    @classmethod
    def from_env(cls, env: Mapping[str, str]) -> Self:
        raise NotImplementedError
