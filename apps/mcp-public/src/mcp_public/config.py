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
from urllib.parse import urlsplit

from llm_agent import normalized_site_origin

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
    #: Tool calls (reads of the AI service) one client may make in one rate window.
    rate_limit: int = 30
    rate_window_s: float = 60.0
    #: Requests of any kind one client may make in one window, counted before the body is parsed.
    request_rate_limit: int = 120
    request_rate_window_s: float = 60.0
    #: `initialize` requests (each opens a legacy session) one client may make in one window.
    initialize_rate_limit: int = 10
    initialize_rate_window_s: float = 60.0
    #: Clients the rate limiter tracks at once; a new client beyond them is refused as busy.
    rate_max_tracked: int = 10_000
    #: Requests of one client being answered at once; one more is refused until one ends.
    max_in_flight_per_client: int = 10
    #: Open legacy sessions overall (the SDK's bound), and the idle time after which one closes.
    max_sessions: int = 1_000
    session_idle_s: float = 600.0
    #: What one whole request may take beyond `timeout_s` before it is given up. Together they stay
    #: below the 15 s the reverse proxy waits, so the client gets this server's own refusal.
    grace_s: float = 4.0

    @classmethod
    def from_env(cls, env: Mapping[str, str]) -> Self:
        """The settings the environment describes; raises ConfigError naming a wrong setting."""
        limit, window = _rate(env, "MCP_PUBLIC_RATE_LIMIT", "30/60")
        request_limit, request_window = _rate(env, "MCP_PUBLIC_REQUEST_RATE_LIMIT", "120/60")
        initialize_limit, initialize_window = _rate(
            env, "MCP_PUBLIC_INITIALIZE_RATE_LIMIT", "10/60"
        )
        return cls(
            host=_required(env, "MCP_PUBLIC_HOST"),
            port=_integer(env, "MCP_PUBLIC_PORT", None, 1, 65_535),
            ai_service_url=_service_url(_required(env, "MCP_PUBLIC_AI_SERVICE_URL")),
            base_url=_origin(env, "MCP_PUBLIC_BASE_URL", _required(env, "MCP_PUBLIC_BASE_URL")),
            site_origin=_origin(
                env, "MCP_PUBLIC_SITE_ORIGIN", _required(env, "MCP_PUBLIC_SITE_ORIGIN")
            ),
            allowed_origins=frozenset(
                _origin(env, "MCP_PUBLIC_ALLOWED_ORIGINS", value)
                for value in _list(env, "MCP_PUBLIC_ALLOWED_ORIGINS")
            ),
            trusted_proxies=tuple(
                _proxy(value) for value in _list(env, "MCP_PUBLIC_TRUSTED_PROXIES")
            ),
            body_limit_bytes=_integer(env, "MCP_PUBLIC_BODY_LIMIT_BYTES", 65_536, 256, 1_048_576),
            result_limit_bytes=_integer(
                env, "MCP_PUBLIC_RESULT_LIMIT_BYTES", 262_144, 1_024, 8_388_608
            ),
            timeout_s=_integer(env, "MCP_PUBLIC_TIMEOUT_MS", 8_000, 1, 600_000) / 1000,
            max_concurrent=_integer(env, "MCP_PUBLIC_MAX_CONCURRENT", 8, 1, 1_000),
            rate_limit=limit,
            rate_window_s=window,
            request_rate_limit=request_limit,
            request_rate_window_s=request_window,
            initialize_rate_limit=initialize_limit,
            initialize_rate_window_s=initialize_window,
            rate_max_tracked=_integer(
                env, "MCP_PUBLIC_RATE_LIMIT_MAX_TRACKED", 10_000, 1, 1_000_000
            ),
            max_in_flight_per_client=_integer(
                env, "MCP_PUBLIC_MAX_IN_FLIGHT_PER_CLIENT", 10, 1, 1_000
            ),
            max_sessions=_integer(env, "MCP_PUBLIC_MAX_SESSIONS", 1_000, 1, 100_000),
            session_idle_s=_integer(env, "MCP_PUBLIC_SESSION_IDLE_S", 600, 1, 86_400),
        )


def _required(env: Mapping[str, str], name: str) -> str:
    value = env.get(name, "").strip()
    if not value:
        raise ConfigError(f"{name} is required")
    return value


def _integer(env: Mapping[str, str], name: str, default: int | None, low: int, high: int) -> int:
    raw = env.get(name, "").strip()
    if not raw:
        if default is None:
            raise ConfigError(f"{name} is required")
        return default
    if not raw.isascii() or not raw.isdigit() or not low <= int(raw) <= high:
        raise ConfigError(f"{name} must be a whole number from {low} to {high}")
    return int(raw)


def _rate(env: Mapping[str, str], name: str, default: str) -> tuple[int, float]:
    raw = env.get(name, "").strip() or default
    count, slash, seconds = raw.partition("/")
    valid = (
        slash
        and count.isascii()
        and count.isdigit()
        and seconds.isascii()
        and seconds.isdigit()
        and 1 <= int(count) <= 100_000
        and 1 <= int(seconds) <= 86_400
    )
    if not valid:
        raise ConfigError(f"{name} must be <requests>/<seconds>, both at least 1")
    return int(count), float(seconds)


def _list(env: Mapping[str, str], name: str) -> list[str]:
    return [item.strip() for item in env.get(name, "").split(",") if item.strip()]


def _origin(env: Mapping[str, str], name: str, value: str) -> str:
    try:
        return normalized_site_origin(value)
    except ValueError:
        raise ConfigError(f"{name} must be http(s)://host[:port] without a path") from None


def _service_url(value: str) -> str:
    name = "MCP_PUBLIC_AI_SERVICE_URL"
    try:
        parts = urlsplit(value)
        parts.port  # noqa: B018 - validates the port
    except ValueError:
        raise ConfigError(f"{name} is not a valid URL") from None
    if parts.scheme not in {"http", "https"} or not parts.hostname or "@" in parts.netloc:
        raise ConfigError(f"{name} must be an http(s) URL with a host and no user information")
    if parts.query or parts.fragment:
        raise ConfigError(f"{name} must have no query or fragment")
    return value.rstrip("/")


def _proxy(value: str) -> Network:
    name = "MCP_PUBLIC_TRUSTED_PROXIES"
    try:
        network = ipaddress.ip_network(value, strict=False)
    except ValueError:
        raise ConfigError(f"{name} must list IP addresses or networks") from None
    if network.prefixlen == 0:
        raise ConfigError(f"{name} must not trust every address")
    return network
