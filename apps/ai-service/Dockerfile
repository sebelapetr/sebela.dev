# The AI service image: the FastAPI app and the Python workspace members it is built from, run
# unprivileged. Built from the repository root: `docker build --file apps/ai-service/Dockerfile .`
# The build context is the allowlist in .dockerignore; no environment file and no key enters it.
# Every setting, the provider key included, comes from the container's environment at run time
# (apps/ai-service/AGENTS.md, Settings).

# Python exactly as .python-version, pinned by tag and by the digest of its multi-platform index.
FROM python:3.13.18-slim-trixie@sha256:168d3a5d10f2152f8e8d77b6843ac82c22a846cfefeef7afdf9aa630404e82a7 AS base
# BEGIN debian-package-fixes (identical in every Dockerfile; scripts/checks/image-debian-packages.test.mjs)
# Debian packages upgraded past the base image to at least the version that fixes a finding, from
# the suites the base already lists: libzstd1, libc6, libc-bin, login.defs, passwd, libssl3t64,
# openssl-provider-legacy and openssl from trixie-security. A listed package the base image does not have is skipped, never installed (only
# the Python base has the openssl command). The floors are minimums, not pins: apt installs the
# newest version those suites offer, so a Debian point release cannot break the build, and the build
# fails if the newest version the suites offer for a package is below its floor. Dependabot does not see these floors. The bases differ
# (Node.js and Python), so one can reach a floor before another: the build then only names that
# package. Remove a package from the list, and its entry in scripts/release/image-scan-exceptions.json,
# once every base image has its floor; remove the whole block when none is left. The build fails
# here when a base image already has the floor of every listed package it contains, so the step
# cannot rot (docs/release-workflow.md, "Image scan"). Only the listed packages change; the apt
# lists are removed in the same layer.
RUN set -eu; export DEBIAN_FRONTEND=noninteractive; \
  floors="libzstd1=1.5.7+dfsg-1+deb13u1 libc6=2.41-12+deb13u6 libc-bin=2.41-12+deb13u6 login.defs=1:4.17.5-0+deb13u1 passwd=1:4.17.5-0+deb13u1 libssl3t64=3.5.10-1~deb13u1 openssl-provider-legacy=3.5.10-1~deb13u1 openssl=3.5.10-1~deb13u1"; \
  covered=""; needed=""; \
  for floor in $floors; do \
    package="${floor%%=*}"; \
    if ! installed="$(dpkg-query --show --showformat='${Version}' "$package" 2>/dev/null)" || [ -z "$installed" ]; then \
      continue; \
    fi; \
    if dpkg --compare-versions "$installed" ge "${floor#*=}"; then \
      covered="$covered $package"; \
    else \
      needed="$needed $package"; \
    fi; \
  done; \
  if [ -n "$covered" ] && [ -z "$needed" ]; then \
    echo "The base image already has a fixed version of every listed package it has:$covered. Remove from the floors the packages every base image has the floor of, and their entries in scripts/release/image-scan-exceptions.json; remove the whole debian-package-fixes block once no package is left." >&2; \
    exit 1; \
  fi; \
  if [ -n "$covered" ]; then \
    echo "The base image already has the floor of:$covered. Keep it while another image's base is below it; remove it from the floors once every base image has it." >&2; \
  fi; \
  apt-get update; \
  for floor in $floors; do \
    package="${floor%%=*}"; \
    candidate="$(apt-cache policy "$package" | sed -n 's/^  Candidate: //p')"; \
    if ! dpkg --compare-versions "$candidate" ge "${floor#*=}"; then \
      echo "No suite the base lists offers $package ${floor#*=} or newer (candidate: $candidate): move the floor or remove the debian-package-fixes block." >&2; \
      exit 1; \
    fi; \
  done; \
  apt-get install --yes --no-install-recommends --only-upgrade $needed; \
  rm -rf /var/lib/apt/lists/*
# END debian-package-fixes
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app

# uv at the lower bound of `required-version` in the root pyproject.toml, pinned by digest.
FROM ghcr.io/astral-sh/uv:0.7.22@sha256:629240833dd25d03949509fc01ceff56ae74f5e5f0fd264da634dd2f70e9cc70 AS uv

# Build stage: the locked runtime dependencies of ai-service, with the workspace members installed
# as packages (not editable), so the runtime stage needs only the virtual environment.
FROM base AS build
COPY --from=uv /uv /usr/local/bin/uv
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never UV_NO_CACHE=1
COPY pyproject.toml uv.lock .python-version ./
COPY packages/api-client-python packages/api-client-python
COPY packages/llm-agent packages/llm-agent
COPY apps/ai-service apps/ai-service
RUN uv sync --locked --no-dev --no-editable --package ai-service

# Runtime stage: the virtual environment only, owned by root and run by an unprivileged user.
FROM base AS runtime
# uv builds the virtual environment, which has no pip of its own, so nothing here runs pip: remove the
# pip the Python base image bundles, so its vendored packages are not part of the image, and fail if
# pip is still importable (docs/release-workflow.md, "Image scan").
RUN rm -rf /usr/local/bin/pip /usr/local/bin/pip3 /usr/local/bin/pip3.* /usr/local/lib/python3.*/site-packages/pip /usr/local/lib/python3.*/site-packages/pip-*.dist-info && ! python -c "import pip" 2>/dev/null
RUN groupadd --system --gid 10001 app && useradd --system --uid 10001 --gid app --no-create-home app
COPY --from=build /app/.venv /app/.venv
ENV PATH="/app/.venv/bin:$PATH"
USER app
# The port is the container's LLM_AGENT_PORT; nothing here fixes it.
HEALTHCHECK --interval=10s --timeout=5s --retries=5 --start-period=30s --start-interval=1s \
  CMD ["python", "-c", "import os, sys, urllib.request; sys.exit(0 if urllib.request.urlopen(\"http://127.0.0.1:\" + os.environ[\"LLM_AGENT_PORT\"] + \"/health\", timeout=4).status == 200 else 1)"]
CMD ["python", "-m", "ai_service"]
