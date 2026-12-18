"""How the server is started: logging that never writes a session identifier or a client."""

from __future__ import annotations

import logging

from mcp_public.__main__ import configure_logging


def test_the_sdk_logs_only_warnings_and_errors() -> None:
    sdk = logging.getLogger("mcp")
    before = sdk.level
    try:
        configure_logging()
        assert sdk.level == logging.WARNING
        assert not logging.getLogger("mcp.server.streamable_http_manager").isEnabledFor(
            logging.INFO
        )
    finally:
        sdk.setLevel(before)
