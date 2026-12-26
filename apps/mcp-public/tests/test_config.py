"""The settings come from the environment and are validated before the server starts."""

from __future__ import annotations

import ipaddress
from typing import Final

import pytest

from mcp_public.config import ConfigError, Settings

REQUIRED: Final = {
    "MCP_PUBLIC_HOST": "mcp.example.test",
    "MCP_PUBLIC_PORT": "1",
    "MCP_PUBLIC_AI_SERVICE_URL": "http://ai.example.test",
    "MCP_PUBLIC_BASE_URL": "https://MCP.example.test/",
    "MCP_PUBLIC_SITE_ORIGIN": "https://SITE.example.test.",
}


def test_the_required_settings_and_the_default_bounds() -> None:
    settings = Settings.from_env(REQUIRED)
    assert settings.host == "mcp.example.test"
    assert settings.port == 1
    assert settings.ai_service_url == "http://ai.example.test"
    assert settings.base_url == "https://mcp.example.test"
    assert settings.site_origin == "https://site.example.test"
    assert settings.allowed_origins == frozenset()
    assert settings.trusted_proxies == ()
    assert settings.rate_limit == 30
    assert settings.rate_window_s == 60
    assert settings.request_rate_limit == 120
    assert settings.request_rate_window_s == 60
    assert settings.initialize_rate_limit == 10
    assert settings.initialize_rate_window_s == 60
    assert settings.max_in_flight_per_client == 10


def test_the_bounds_and_lists_are_read_from_the_environment() -> None:
    settings = Settings.from_env(
        {
            **REQUIRED,
            "MCP_PUBLIC_ALLOWED_ORIGINS": "https://site.example.test, https://Other.example.test/",
            "MCP_PUBLIC_TRUSTED_PROXIES": "192.0.2.1, 2001:db8::/48",
            "MCP_PUBLIC_BODY_LIMIT_BYTES": "4096",
            "MCP_PUBLIC_RESULT_LIMIT_BYTES": "100000",
            "MCP_PUBLIC_TIMEOUT_MS": "2500",
            "MCP_PUBLIC_MAX_CONCURRENT": "4",
            "MCP_PUBLIC_RATE_LIMIT": "10/30",
            "MCP_PUBLIC_REQUEST_RATE_LIMIT": "40/20",
            "MCP_PUBLIC_INITIALIZE_RATE_LIMIT": "5/120",
            "MCP_PUBLIC_RATE_LIMIT_MAX_TRACKED": "500",
            "MCP_PUBLIC_MAX_SESSIONS": "50",
            "MCP_PUBLIC_MAX_IN_FLIGHT_PER_CLIENT": "2",
            "MCP_PUBLIC_SESSION_IDLE_S": "120",
        }
    )
    assert settings.allowed_origins == frozenset(
        {"https://site.example.test", "https://other.example.test"}
    )
    assert settings.trusted_proxies == (
        ipaddress.ip_network("192.0.2.1/32"),
        ipaddress.ip_network("2001:db8::/48"),
    )
    assert settings.body_limit_bytes == 4096
    assert settings.result_limit_bytes == 100_000
    assert settings.timeout_s == 2.5
    assert settings.max_concurrent == 4
    assert (settings.rate_limit, settings.rate_window_s) == (10, 30)
    assert (settings.request_rate_limit, settings.request_rate_window_s) == (40, 20)
    assert (settings.initialize_rate_limit, settings.initialize_rate_window_s) == (5, 120)
    assert settings.rate_max_tracked == 500
    assert settings.max_sessions == 50
    assert settings.max_in_flight_per_client == 2
    assert settings.session_idle_s == 120


@pytest.mark.parametrize("missing", sorted(REQUIRED))
def test_a_missing_required_setting_is_named(missing: str) -> None:
    env = {key: value for key, value in REQUIRED.items() if key != missing}
    with pytest.raises(ConfigError, match=missing):
        Settings.from_env(env)


@pytest.mark.parametrize(
    ("name", "value"),
    [
        ("MCP_PUBLIC_PORT", "0"),
        ("MCP_PUBLIC_PORT", "70000"),
        ("MCP_PUBLIC_PORT", "http"),
        ("MCP_PUBLIC_AI_SERVICE_URL", "ftp://ai.example.test"),
        ("MCP_PUBLIC_AI_SERVICE_URL", "http://user:pass@ai.example.test"),
        ("MCP_PUBLIC_BASE_URL", "https://mcp.example.test/mcp"),
        ("MCP_PUBLIC_BASE_URL", "mcp.example.test"),
        ("MCP_PUBLIC_SITE_ORIGIN", "https://site.example.test/path"),
        ("MCP_PUBLIC_ALLOWED_ORIGINS", "*"),
        ("MCP_PUBLIC_ALLOWED_ORIGINS", "null"),
        ("MCP_PUBLIC_TRUSTED_PROXIES", "proxy.example.test"),
        ("MCP_PUBLIC_TRUSTED_PROXIES", "192.0.2.0/0"),
        ("MCP_PUBLIC_TRUSTED_PROXIES", "::/0"),
        ("MCP_PUBLIC_BODY_LIMIT_BYTES", "0"),
        ("MCP_PUBLIC_BODY_LIMIT_BYTES", "99999999"),
        ("MCP_PUBLIC_RESULT_LIMIT_BYTES", "-1"),
        ("MCP_PUBLIC_TIMEOUT_MS", "0"),
        ("MCP_PUBLIC_TIMEOUT_MS", "600001"),
        ("MCP_PUBLIC_MAX_CONCURRENT", "0"),
        ("MCP_PUBLIC_RATE_LIMIT", "30"),
        ("MCP_PUBLIC_RATE_LIMIT", "0/60"),
        ("MCP_PUBLIC_RATE_LIMIT", "30/0"),
        ("MCP_PUBLIC_REQUEST_RATE_LIMIT", "120"),
        ("MCP_PUBLIC_REQUEST_RATE_LIMIT", "0/60"),
        ("MCP_PUBLIC_INITIALIZE_RATE_LIMIT", "10"),
        ("MCP_PUBLIC_INITIALIZE_RATE_LIMIT", "10/0"),
        ("MCP_PUBLIC_RATE_LIMIT_MAX_TRACKED", "0"),
        ("MCP_PUBLIC_MAX_SESSIONS", "0"),
        ("MCP_PUBLIC_MAX_IN_FLIGHT_PER_CLIENT", "0"),
        ("MCP_PUBLIC_MAX_IN_FLIGHT_PER_CLIENT", "1001"),
        ("MCP_PUBLIC_SESSION_IDLE_S", "0"),
    ],
)
def test_an_invalid_value_is_refused_by_name(name: str, value: str) -> None:
    with pytest.raises(ConfigError, match=name):
        Settings.from_env({**REQUIRED, name: value})
