# The API image, built from the repository root (context `.`, allowlist in `.dockerignore`):
#
#   docker build --file apps/api/Dockerfile .
#
# One image runs the server (default command), the migration service of compose.yaml
# (`node /app/packages/db/dist/cli/migrate.js`) and the maintenance commands `dist/cli/seed.js` and
# `dist/cli/api-keys.js`. It contains code and the fictional demo seed only: no environment file,
# no credentials and no personal content. Every setting comes from the environment at run time
# (apps/api/AGENTS.md, "Container stack"). The server never migrates on start.

# Node.js 26 (`.nvmrc`) on Debian trixie, pinned by tag and by the digest of its multi-architecture
# index, so a re-pushed tag cannot change what is built. Upgrade both together.
FROM node:26.15.0-trixie-slim@sha256:d1bc497dd8ceb2b022365a924f667bca16d1cfe64079911ede70f426a8346818 AS base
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
# pnpm exactly as `packageManager` in package.json, installed with `npm ci` from infra/pnpm, whose
# lockfile pins it and its native executables by integrity hash (infra/README.md, pnpm in the images).
COPY infra/pnpm/package.json infra/pnpm/package-lock.json /opt/pnpm/
RUN npm ci --prefix /opt/pnpm --omit=dev --no-audit --no-fund && npm cache clean --force \
  && ln -s /opt/pnpm/node_modules/.bin/pnpm /usr/local/bin/pnpm
WORKDIR /app

# Build stage: the locked installation with development tools, then the API and the workspace
# packages it depends on. Lifecycle scripts are skipped: the root `prepare` installs Git hooks.
FROM base AS build
COPY . .
RUN pnpm install --frozen-lockfile --ignore-scripts --filter "@sebela/api..." \
  && pnpm --filter "@sebela/api..." build

# Runtime stage: production dependencies only, the built output, the committed migrations and the
# demo seed, in the workspace layout the packages resolve them in.
FROM base AS runtime
# npm installed pnpm in the base stage and is not needed to run: remove the npm the Node.js base image
# bundles, so its packages are not part of the image (docs/release-workflow.md, "Image scan").
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
ENV NODE_ENV=production
COPY --from=build /app/package.json /app/pnpm-lock.yaml /app/pnpm-workspace.yaml ./
COPY --from=build /app/apps/api/package.json apps/api/
COPY --from=build /app/packages/api-client/package.json packages/api-client/
COPY --from=build /app/packages/config/package.json packages/config/
COPY --from=build /app/packages/contracts/package.json packages/contracts/
COPY --from=build /app/packages/db/package.json packages/db/
COPY --from=build /app/packages/memory/package.json packages/memory/
COPY --from=build /app/packages/services/package.json packages/services/
# pnpm is not needed to run either, and it bundles its own dependencies (such as `tar`) under
# /opt/pnpm: it is removed in the layer of the install, so its packages are not part of the image.
RUN pnpm install --frozen-lockfile --ignore-scripts --prod --filter "@sebela/api..." \
  && pnpm store prune \
  && rm -rf /opt/pnpm /usr/local/bin/pnpm
COPY --from=build /app/packages/contracts/dist packages/contracts/dist
COPY --from=build /app/packages/db/dist packages/db/dist
COPY --from=build /app/packages/db/migrations packages/db/migrations
COPY --from=build /app/packages/db/seed packages/db/seed
COPY --from=build /app/packages/memory/dist packages/memory/dist
COPY --from=build /app/packages/services/dist packages/services/dist
COPY --from=build /app/apps/api/dist apps/api/dist

# Local media storage: the folder compose.yaml mounts its media volume on. Created here and owned by
# the unprivileged user, so a new named volume inherits the ownership and the API can write to it.
RUN mkdir -p /var/lib/sebela/media && chown node:node /var/lib/sebela/media
USER node
WORKDIR /app/apps/api
# Healthy once the server answers its health route (which does not touch the database); the same
# check as compose.yaml, which overrides it.
HEALTHCHECK --interval=10s --timeout=5s --retries=5 --start-period=30s --start-interval=1s \
  CMD ["node", "--eval", "fetch(\"http://127.0.0.1:\" + process.env.API_PORT + \"/health\").then((response) => process.exit(response.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "dist/server.js"]
