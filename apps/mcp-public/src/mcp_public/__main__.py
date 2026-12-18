"""Runs the public MCP server with uvicorn on the host and port the environment names.

Access logging is off, so client addresses are never written; uvicorn does not rewrite the client
address from proxy headers, because `limits` reads `X-Forwarded-For` only from trusted proxies.
"""

from __future__ import annotations

import logging
import os
import sys

import uvicorn

from mcp_public.app import create_app
from mcp_public.config import ConfigError, Settings


def configure_logging() -> None:
    """Logs this server's refusals by kind."""
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")


def main() -> None:
    try:
        settings = Settings.from_env(os.environ)
    except ConfigError as error:
        sys.exit(f"mcp-public: {error}")
    configure_logging()
    uvicorn.run(
        create_app(settings),
        host=settings.host,
        port=settings.port,
        access_log=False,
        proxy_headers=False,
        server_header=False,
        date_header=False,
        timeout_graceful_shutdown=int(settings.timeout_s) + 2,
    )


if __name__ == "__main__":
    main()
