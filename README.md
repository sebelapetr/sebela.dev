<div align="center">

# sebela.dev

**One profile. A website, a CV, an AI Roadmap — and the tools to ask about all of it.**

The open-source engineering behind Petr Šebela's professional website.

[![Latest release](https://img.shields.io/github/v/release/sebelapetr/sebela.dev?style=flat-square&label=release)](https://github.com/sebelapetr/sebela.dev/releases)
[![Live: sebela.dev](https://img.shields.io/badge/live-sebela.dev-525252?style=flat-square)](https://sebela.dev)
[![CI](https://img.shields.io/github/actions/workflow/status/sebelapetr/sebela.dev/ci.yml?branch=master&style=flat-square&label=CI)](https://github.com/sebelapetr/sebela.dev/actions/workflows/ci.yml)
[![Coverage](https://img.shields.io/endpoint?url=https%3A%2F%2Fsebelapetr.github.io%2Fsebela.dev%2Fcoverage.json&style=flat-square)](docs/testing.md#coverage)
[![Deploy](https://img.shields.io/github/actions/workflow/status/sebelapetr/sebela.dev/release.yml?branch=master&style=flat-square&label=deploy)](https://github.com/sebelapetr/sebela.dev/actions/workflows/release.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/sebelapetr/sebela.dev/badge)](https://scorecard.dev/viewer/?uri=github.com/sebelapetr/sebela.dev)
[![Images: GHCR](https://img.shields.io/badge/images-GHCR-525252?style=flat-square)](https://github.com/sebelapetr/sebela.dev/packages)
[![Code: MIT](https://img.shields.io/badge/code-MIT-525252?style=flat-square)](LICENSE)

[The idea](#the-idea) · [Architecture](#architecture) · [AI & MCP](#ai--mcp) · [Roadmap](#roadmap) · [Getting started](#working-on-the-project) · [Documentation](#documentation)

<sub>A professional profile for people. Structured public knowledge for agents.</sub>

</div>

> [!NOTE]
> **Live at [sebela.dev](https://sebela.dev) with the owner's real content.** A merge into `master` that changes a service deploys automatically, and each healthy deployment is published as a GitHub release. The website serves the profile, CV, case studies and AI Engineering Roadmap from the content API; the owner maintains that content through MCP Admin, and it never enters this repository, which holds only the fictional demo seed. A private knowledge base indexes portfolio content and approved documents behind an authenticated search route. Visitors can ask the assistant from the homepage and the Ask page: a paid model answers from the public profile data behind a security gateway, a deterministic output guard, spend budgets and a Turnstile person check, and AI traces go to LangSmith (EU) as metadata only. A production checker runs every 5 minutes and alerts the owner when production fails while still up, with a runbook entry for each alert ([decision 0035](docs/decisions/0035-production-alerts-by-a-checker-on-a-timer.md)). Search engines may index the public pages (`WEB_INDEXING` is on); the Ask page stays `noindex`. [Phase 07 specification](.plan/done/07-ai-service/prd.md)

## The idea

A professional website has several readers: clients looking for help, employers evaluating experience, and increasingly AI agents looking for reliable facts. This project gives them different ways into the same structured content.

**Store a fact once. Reuse it everywhere.** PostgreSQL is the canonical source for the website, the CV page, the AI Engineering Roadmap, the assistant and both Model Context Protocol (MCP) servers. Content updates go through the API and appear without a redeploy.

| Surface                    | What it is designed to offer                                                                                                      |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| **Professional website**   | Selected work, experience, services and clear paths for clients and employers.                                                    |
| **CV**                     | A print-friendly page built from the same profile data, alongside a separately prepared and uploaded PDF.                         |
| **AI Engineering Roadmap** | Learning areas, modules, resources, a diary with time tracking, books and events.                                                 |
| **Grounded assistant**     | Questions answered from public profile data, with sources, rich content blocks and an explicit fallback when evidence is missing. |
| **Two MCP servers**        | A public read-only interface for external agents and a secured interface for the owner's content-management agents.               |

The repository is part of the portfolio too: architecture decisions, testing policy and the development workflow are open for inspection.

## Architecture

**The API is the trust boundary.** The website reads public HTTP routes. MCP Admin sends content changes to private routes using the caller's API key. Only the API accesses PostgreSQL. The AI service, the retrieval layer and the public MCP server run today. The public MCP server gives read-only structured reads of the profile and portfolio through the AI service, each record with its source reference; it has no search yet (phase 9.1).

```mermaid
flowchart TB
    visitor["Website visitors"] --> web["web · Next.js"]
    agents["External AI agents"] -.-> public["mcp-public · Python"]
    public -.->|Read capabilities| ai["ai-service · FastAPI<br/>llm-agent package"]
    owner["Owner's agents"] --> admin["mcp-admin · TypeScript"]

    web -->|Public HTTP routes| api["api · Hono<br/>Authentication + validation + OpenAPI"]
    ai -->|Public HTTP routes| api
    admin -->|Internal/tunnel HTTP + authentication| api
    api -->|Chat generation| ai

    api --> services["services · Domain logic"]
    services --> db["db · Drizzle repositories"]
    services --> memory["memory · Knowledge + retrieval"]
    db --> postgres[("PostgreSQL + pgvector")]
    memory -->|Backend persistence operations| db
```

- **One contract across languages.** OpenAPI drives generated clients; Zod provides API validation and shared TypeScript schemas. The TypeScript client and the Python client (`packages/api-client-python`) are generated from the same committed `openapi.json` and drift-checked in CI ([`packages/api-client`](packages/api-client/AGENTS.md#python-client-packagesapi-client-python)).
- **Authenticated content writes.** Admin MCP and private content writes are internal/SSH-tunnel only. Private API routes still verify API keys. Keys stay server-side; the public assistant has no content-write credentials or tools.
- **A bounded chat exception.** Public chat routes may create, continue and delete the caller's own conversation. The API checks ownership, limits and budget.
- **Rebuildable retrieval.** The index is derived from authoritative API content and approved supplemental documents whose originals stay in private storage.
- **Content outside git.** Development uses a fictional demo seed. Real profile content is loaded privately and maintained through the API; media lives in object storage.

Read the [architecture](docs/architecture.md), [package boundaries](docs/repository-structure.md) and [decision records](docs/decisions/README.md) for the reasoning and tradeoffs.

### Stack

| Area             | Technology                                                                     | Status                                                                                                                                                                                                                                                                                                                                                        |
| ---------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Workspace        | TypeScript, pnpm workspaces, Turborepo, ESLint, Prettier                       | Delivered                                                                                                                                                                                                                                                                                                                                                     |
| Website          | Next.js, Tailwind CSS v4, shadcn/ui on Base UI, Geist, Lucide                  | Delivered, including the live chat on the Ask page and content pages                                                                                                                                                                                                                                                                                          |
| API & contracts  | Hono, Zod, OpenAPI, generated clients                                          | Delivered; the TypeScript and Python clients are generated                                                                                                                                                                                                                                                                                                    |
| Data & retrieval | PostgreSQL, Drizzle, pgvector, Voyage AI embeddings, vector + full-text search | Delivered, with private retrieval behind an authenticated route (phase 9); public search follows in phase 9.1                                                                                                                                                                                                                                                 |
| AI service       | Python, FastAPI, LangGraph, LangChain model integrations, Pydantic             | Delivered (phase 7): the guarded chat behind the API, with the paid model                                                                                                                                                                                                                                                                                     |
| Verification     | Node's test runner, Vitest with fast-check, pytest, Playwright, Promptfoo      | Delivered: deterministic checks, pytest and Python agent evals (phases 6–7), MCP Admin Promptfoo evals.                                                                                                                                                                                                                                                       |
| Observability    | LangSmith for metadata-only AI traces and cost; Better Stack heartbeats        | Delivered: metadata-only traces ([decision 0034](docs/decisions/0034-langsmith-trace-store.md)); a checker every 5 minutes alerts on errors, containers, deployments and disk; chat-spend alerts start once their heartbeat is configured; a command rehearses each alert ([decision 0035](docs/decisions/0035-production-alerts-by-a-checker-on-a-timer.md)) |
| Delivery         | Docker Compose, GitHub Actions, deployment to a VPS                            | Delivered: merges into `master` deploy automatically, with rollback and backups, then a release (phase 10).                                                                                                                                                                                                                                                   |

The visual direction is editorial and monochrome: strong typography, generous whitespace, light and dark themes. See [design](docs/design.md).

## AI & MCP

> [!NOTE]
> **The visitor assistant, MCP Admin and the private knowledge base are available.** Visitors ask the assistant from the homepage or the Ask page; the owner's agents update profile content, upload media and log learning sessions; portfolio content and approved documents are indexed for authenticated search. External AI agents read public content through the public MCP server. Retrieval in the assistant and public search (phase 9.1) are next.

### The visitor assistant

The browser reaches the assistant through the website and API. The API owns conversations and access controls; the Python service produces answers. The [threat model](docs/threat-model.md) lists what a visitor may try, which layer stops it and what remains a residual risk.

1. **Check access and cost.** The API verifies conversation ownership, applies rate limits and bot checks, and checks the available budget before a model call.
2. **Guard the input.** A small model checks for off-topic requests, manipulation and abuse.
3. **Find evidence.** Structured tools answer exact questions from the API first. Phase 9.1 adds measured retrieval for open questions and approved extra documents; API facts retain priority.
4. **Validate and deliver.** Progress may be sent immediately; the draft is buffered until deterministic structure, source and link checks pass, then approved content is delivered through the API to the website; cards are built in code from the cited records. These checks are code, so a failed check is reproducible, but no code checks a stated fact: whether the prose is true is measured by the evals and their judge ([threat model](docs/threat-model.md), rows 5 and 6).

Answers include typed blocks such as experience, services, roadmap items and sources. When evidence is missing, the agent is instructed to say “I don't know” and offer a contact option, and built, tested and designed work must keep its recorded status; critical eval cases check both.

The design has three stages (Security Gateway, Main Agent and deterministic Output Guard), with set models, spending limits and evaluation thresholds. The Python library is `packages/llm-agent`; `apps/ai-service` runs it behind the API. Runtime traces go to LangSmith as metadata only, never visitor text ([decision 0034](docs/decisions/0034-langsmith-trace-store.md)). [LLM agent specification](.plan/done/06-llm-agent/prd.md) · [AI service specification](.plan/done/07-ai-service/prd.md)

What the evals measured, what failed on the way and what they do not test: [phase 06 report](docs/evals/06-llm-agent.md) · [phase 07 report](docs/evals/07-ai-service.md).

The phase 06 report is the accepted baseline of 2026-11-21: 80 cases in English and Czech, 120/120 critical case-runs and every gate met. The catalogue has grown since (148 cases, 58 of them critical). The latest joint full run, on 2026-12-11 with 144 cases × 3 repeats, passed 174/174 critical case-runs, 571/576 supported citations and 0/258 false blocks, but missed the 90 % useful-answer floor (EN 89.9 %, CS 85.3 %); the owner merged that batch as a recorded exception ([#589](https://github.com/sebelapetr/sebela.dev/issues/589)), as for the run reported on 2026-12-10 (EN 88.4 %, CS 86.0 %, [#586](https://github.com/sebelapetr/sebela.dev/issues/586)). The floor itself is unchanged. The paid runs and their recorded spend are in the agent's [eval records](packages/llm-agent/AGENTS.md#evals).

### Two servers, two responsibilities

|                    | Public MCP                                                                 | Content-management MCP                                    |
| ------------------ | -------------------------------------------------------------------------- | --------------------------------------------------------- |
| **App**            | `apps/mcp-public`                                                          | `apps/mcp-admin`                                          |
| **Audience**       | External AI agents                                                         | The owner's agents                                        |
| **Access**         | Public, read-only, rate limited                                            | Internal/SSH tunnel; authenticated API operations         |
| **Purpose**        | Read profile, experience, services and learning activity (no search yet)   | Add and update content through private API routes         |
| **Implementation** | Python; calls FastAPI read capabilities backed by the shared agent package | TypeScript; reuses contracts and the generated API client |

The public MCP server needs no key. It runs as its own service on its own subdomain, whose address comes from configuration ([infrastructure](infra/README.md#the-public-mcp-server)), and every record it returns carries a source reference and the record's site URL. [sebela.dev/mcp](https://sebela.dev/mcp) gives its endpoint and copyable setup for Claude, Codex, Gemini CLI, Antigravity CLI and OpenCode.

MCP Admin supports Streamable HTTP with a bearer key. The owner's content skills cover profile and CV updates, diary entries and events. [Client setup](apps/mcp-admin/AGENTS.md#connecting-a-client) · [Tool reference](apps/mcp-admin/AGENTS.md#tools)

[![MCP Observatory risk grade](https://mcpobservatory.com/servers/github:sebelapetr/sebela.dev/badge.svg)](https://mcpobservatory.com/servers/github:sebelapetr/sebela.dev/security) [![MCP Observatory: MCP tools](https://mcpobservatory.com/servers/github:sebelapetr/sebela.dev/badge/tools.svg)](https://mcpobservatory.com/servers/github:sebelapetr/sebela.dev) [![MCP Observatory: known vulnerabilities](https://mcpobservatory.com/servers/github:sebelapetr/sebela.dev/badge/vulns.svg)](https://mcpobservatory.com/servers/github:sebelapetr/sebela.dev/security)

An outside static scan of MCP Admin's source by [MCP Observatory](https://mcpobservatory.com/servers/github:sebelapetr/sebela.dev): it reads the repository and does not connect to the server, which is private (internal or through an SSH tunnel, every write behind an API key).

### Retrieval

Portfolio API content and owner-approved extra documents are chunked, embedded and indexed in a separate schema of the existing PostgreSQL/pgvector. Terminal ingest accepts Markdown, TXT and text-layer PDF, with local sensitivity checks and owner approval before external embedding calls/public indexing. Originals stay in private Bunny Storage or a private local root through the existing drivers. Measure full-text/vector/hybrid variants with known-source questions; rebuild from API data and retained approved originals. Phase 9.1 connects it to the assistant and public MCP. Graph and ontology extend this knowledge base in phases 11–12; visitor history stays a separate API responsibility.

## Roadmap

Phases 00–07, 09, 10 and 15 have merged into `master`, and the site is deployed at [sebela.dev](https://sebela.dev) with the owner's real content. Phases 07.1, 08 and 09.2 are open and may start, 09.1 follows phase 08, and phases 11–14 come after them.

| Phase                       | Deliverable                                                                        | Specification                                                                      |
| --------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| **00 · Overview & harness** | Project design, documentation, agent rules and the unattended development harness  | [Overview](.plan/00-overview/prd.md) · [Harness](.plan/00-overview/harness-prd.md) |
| **00 · Trial**              | A disposable dry run of the orchestration and review workflow                      | [Trial](.plan/done/00-trial/prd.md)                                                |
| **01 · Foundation**         | Monorepo tooling, isolation, guardrails, Docker skeleton and CI                    | [Foundation](.plan/done/01-foundation/prd.md)                                      |
| **02 · API & database**     | Profile domain, OpenAPI, authentication and fictional demo data                    | [API & database](.plan/done/02-api-db/prd.md)                                      |
| **03 · Website**            | Presentation pages, CV, design system and a chat UI backed by prepared answers     | [Website](.plan/done/03-web/prd.md)                                                |
| **04 · AI Roadmap**         | Learning domain, diary, books, events and roadmap pages                            | [AI Roadmap](.plan/done/04-ai-roadmap/prd.md)                                      |
| **05 · Admin MCP**          | Secured content-management tools and content skills                                | [Admin MCP](.plan/done/05-mcp-admin/prd.md)                                        |
| **06 · LLM agent**          | Three-stage Python library, structured API tools and evals                         | [LLM agent](.plan/done/06-llm-agent/prd.md)                                        |
| **07 · AI service**         | FastAPI and real web chat with conversation/spend controls                         | [AI service](.plan/done/07-ai-service/prd.md)                                      |
| **07.1 · Jev gateway**      | A measured Jev classifier for the Security Gateway behind a switchable adapter     | [Jev gateway](.plan/07.1-jev-gateway/prd.md)                                       |
| **08 · Public MCP**         | Read-only Python adapter, structured results and setup page                        | [Public MCP](.plan/08-mcp-public/prd.md)                                           |
| **09 · RAG**                | Approved-source ingest, private originals, embeddings and private retrieval        | [RAG](.plan/done/09-rag/prd.md)                                                    |
| **09.1 · RAG integration**  | Public search, agent tool and skill, public MCP search, cited supplemental sources | [RAG integration](.plan/09.1-rag-integration/prd.md)                               |
| **09.2 · RAG upgrades**     | BM25 ranking and parent-child retrieval, measured                                  | [RAG upgrades](.plan/09.2-rag-upgrades/prd.md)                                     |
| **10 · Delivery**           | Affected-image builds, VPS deployment with rollback, backups, monitoring           | [Delivery](.plan/done/10-delivery/prd.md)                                          |
| **15 · Pages**              | Simple content pages written through Admin MCP and rendered by the website         | [Pages](.plan/done/15-pages/prd.md)                                                |
| **11 · Knowledge graph**    | Source-backed relationships and measured graph-assisted retrieval                  | [Knowledge graph](.plan/11-knowledge-graph/prd.md)                                 |
| **12 · Ontology**           | Semantic constraints and a bounded Auto Ontology experiment                        | [Ontology](.plan/12-ontology/prd.md)                                               |
| **13 · External MCP UI**    | Verified interactive views with structured/text fallbacks                          | [MCP Apps](.plan/13-mcp-apps/prd.md)                                               |
| **14 · Floorplan**          | A public, interactive map of the architecture                                      | [Floorplan](.plan/14-floorplan/prd.md)                                             |

## Working on the project

The local demo runs the website and content API against PostgreSQL with fictional data. Start MCP Admin as an optional service to manage that content from an MCP client.

### Prerequisites

| Tool                                | Version                                                                                                                                      |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Git                                 | Any current version with `git worktree`                                                                                                      |
| [Node.js](https://nodejs.org/)      | 26, the current LTS line (`.nvmrc`). Installation fails on another version.                                                                  |
| [pnpm](https://pnpm.io/)            | 12.29.0 (`packageManager` in `package.json`). Install it directly, for example `npm install --global pnpm@12.29.0`; see the note below.      |
| Docker with the Compose plugin (v2) | A version that supports `docker compose up --wait`                                                                                           |
| [uv](https://docs.astral.sh/uv/)    | Only for the Python members; version in [toolchain and workspace](docs/repository-structure.md#toolchain-and-workspace). uv provides Python. |

An older global pnpm, such as pnpm 10, cannot switch itself to the native pnpm 12 executable and fails instead, so install pnpm 12.29.0 itself. Corepack is not needed.

### 1. Install

```sh
git clone https://github.com/sebelapetr/sebela.dev.git
cd sebela.dev
pnpm install --frozen-lockfile
uv sync --locked --all-packages   # only for the Python members
```

Installation needs no configuration. It installs exactly what `pnpm-lock.yaml` records and enables the Git hooks that format and lint staged files and check commit messages ([local hooks](docs/git-workflow.md#local-hooks)). In a checkout installed before, `pnpm run prepare` enables the hooks.

### 2. Prepare local configuration

```sh
cp .env.example .env
cp .env.secrets.example .env.secrets && chmod 600 .env.secrets   # only when you run the paid model evals
```

There are two files because agents may see one and never the other. `.env` holds the **settings**: ports, addresses, limits and the local database passwords; worktrees get their own generated `.env.local` from the same example, which their agents read and change. `.env.secrets` holds the **owner's keys for paid outside services**, today `ANTHROPIC_API_KEY` for the model evals and `VOYAGE_API_KEY` for the retrieval embeddings (use separate keys with low spend limits), and the private infrastructure terms the public-text checks read. It exists only in the main checkout: no worktree gets a copy, agents may not read it, and the commands that need a key load it themselves through `node harness/with-secrets.mjs -- <command>` ([environment files](docs/permissions.md#environment-files)). Never export `ANTHROPIC_API_KEY` in the shell that runs Claude Code or the phase loop: it would bill the agent sessions to it.

Then replace the placeholder `POSTGRES_PASSWORD` in `.env` with a local password of your own, and set `DATABASE_USER` and `DATABASE_PASSWORD` to the role the main checkout's code connects as: no script creates one for it, so it uses `POSTGRES_USER` and that password. `.env.example` documents every setting; its other values are the main checkout's ports, the Postgres address and port and the user and database names. Compose reads `.env` next to `compose.yaml`; a variable set in your shell takes precedence. Environment files are ignored by Git — never commit them.

### 3. Start the infrastructure

```sh
docker compose up --detach --wait
```

This one command starts PostgreSQL 18 with pgvector and returns when the service is healthy. Run it in the main checkout: the stack has a fixed project name, so the main checkout and every worktree share this one container, each with its own database. `docker compose down` stops it and keeps the data; `docker compose down --volumes` deletes the data as well.

To run the API and the website in containers as well, from the main checkout:

```sh
pnpm stack:up                                  # build the images, migrate, then start the API and the website
pnpm stack:seed                                # load the fictional demo seed (explicit, never automatic)
pnpm --silent stack:api-keys create my-laptop  # print the first API key once; store it yourself
pnpm stack:logs                                # print the containers' logs and exit
pnpm stack:down                                # stop and remove the API, website and AI service containers; Postgres keeps running
```

`stack:up` starts a one-off migration service once Postgres is healthy, the API only after the migrations succeeded and the website once the API is healthy; a failed migration keeps the API down. The website is published on `WEB_HOST` and `WEB_PORT` and the API on `API_HOST` and `API_PORT`; inside the Compose network the website reads the API by its service name, and pages name stored images only by the website's own `/media/<file>`. Running `stack:up` again applies only new migrations; neither a start nor a restart seeds or resets content. Uploaded media live in the volume `api-media` and survive restarts. To stop everything, Postgres included, run `docker compose --profile api --profile web --profile ai-service down` (a plain `docker compose down` leaves the API, the website and the AI service running); add `--volumes` only to delete the data and the media. The API and the website run in containers or on the host (`pnpm --filter @sebela/api start`, `pnpm --filter @sebela/web start`), not both: they publish the same ports. Worktrees always use the host. The images hold code only, and the API's also the demo seed; personal content is loaded from a folder outside the repository at run time. Details: [`apps/api/AGENTS.md`](apps/api/AGENTS.md#container-stack) and [`apps/web/AGENTS.md`](apps/web/AGENTS.md#container).

To add MCP Admin to the local stack, run this from the main checkout:

```sh
docker compose --profile api --profile mcp-admin up --detach --wait
```

Connect a client to the host's loopback endpoint, or use an SSH tunnel for remote access. Each client supplies its own API key. [Client configuration](apps/mcp-admin/AGENTS.md#connecting-a-client)

### 4. Run the quality checks

```sh
pnpm lint       # ESLint, import boundaries, the hard-coded configuration check and the format check
pnpm typecheck
pnpm test       # package tests, harness tests and check tests
pnpm build
```

CI runs root checks and checks the packages affected by each change. It also runs the Python members' checks, exercises worktree provisioning and the containerised API, and starts the production composition from built images with the demo seed. When the website is affected, CI runs its Playwright suite and tests two complete stacks side by side. [Testing policy](docs/testing.md)

### 5. Work in an isolated worktree

Code changes happen in a worktree per branch, never in the main checkout. With the infrastructure running, from the main checkout:

```sh
node harness/worktree.mjs create feat/12-profile-api --base master   # prints the worktree path
node harness/worktree.mjs list                                       # slots in use
```

- **Isolation.** The worktree takes the lowest free slot (1 to 9) and gets its own database in the shared Postgres, named after its folder (`wt_feat_12_profile_api_<hash>`), and its own database role of the same name. The role owns that database, may create temporary databases for tests and cannot connect to another worktree's database. Its ports are the main checkout's ports plus ten times the slot, so its ports, its database and its credentials are its own; the Postgres container is shared. A worktree separates checkouts, ports and data, not permissions: it is not a security sandbox ([how the rules are enforced](docs/permissions.md#how-it-is-enforced)).
- **Generated configuration.** `create` writes the worktree's `.env.local` itself: `WORKTREE_SLOT`, the ports of its slot, `DATABASE_NAME`, `DATABASE_USER` and `DATABASE_PASSWORD` with a random password it never prints, `STORAGE_WORKTREE` (its own storage folder) and `STORAGE_PUBLIC_BASE_URL` (its own API's file route). The base ports come from your process environment and otherwise from `.env.example`. Running `create` again reuses the slot, the database and the password and never overwrites an existing `.env.local`; delete the file and run `create` again to regenerate it, with a new password for the role. The Postgres superuser password stays in the main checkout's `.env`.
- **Ready to work.** `create` then installs the worktree's dependencies, applies its migrations, prepares its storage folder and loads the fictional demo seed into its empty profile, so its API serves content right away. A failing stage stops `create` with the stage's name and keeps the worktree; run `create` again to retry. An older `.env.local` without `STORAGE_WORKTREE` is never changed: delete it and run `create` again.
- **Running setup again.** `create` on an existing worktree applies pending migrations and reuses its storage folder, but does not seed a profile that already holds content, so edits are kept. To refresh the content from the seed on purpose, run `pnpm --silent --filter @sebela/api seed` in the worktree; it overwrites the records the seed names. Details: [worktree backend setup](docs/repository-structure.md#worktree-backend-setup).
- **Reading configuration.** Code reads ports, hosts and database names from the process environment and fails when one is missing. Load `.env.local` into the process (for example `node --env-file=.env.local …`) instead of copying values out of it. Coding agents never open or print real environment files; they may edit only the `.env.local` of the worktree they work in ([permissions](docs/permissions.md)).

Remove the worktree when its branch is done:

```sh
node harness/worktree.mjs remove feat/12-profile-api --delete-branch
```

Removal first removes the worktree's storage folder, then drops its database, every temporary database its role still owns and the role, then removes the worktree and frees its slot. When the storage folder cannot be removed, nothing else is removed. It refuses uncommitted work unless you pass `--force`, needs the running Postgres, and only ever drops a database or role it created for that worktree. Slots, ports and databases in detail: [ports and worktree isolation](docs/repository-structure.md#ports-and-worktree-isolation).

### 6. Use the API on the host

In a worktree (or the main checkout with its `.env`), the backend commands read the process environment, then `.env.local`, `.env` and `.env.example`; each builds what it runs first. A worktree created by `create` is already migrated and seeded: `db:migrate` then only applies new migrations, and `seed` is optional and resets the records the seed names.

```sh
pnpm --filter @sebela/db db:migrate                          # migrations are separate; the API never migrates
pnpm --silent --filter @sebela/api seed                      # load the fictional demo seed again (overwrites what it names)
pnpm --silent --filter @sebela/api api-keys create my-agent  # prints the key once; only its hash is stored
pnpm --filter @sebela/api start                              # or `dev` to watch the sources
```

Public reads need no key; every write is a private route and needs the key as a bearer token, never in the URL. In these examples `API_HOST` and `API_PORT` stand for the checkout's own values and `API_KEY` for the printed key:

```sh
curl "http://$API_HOST:$API_PORT/v1/experiences"
curl -X POST "http://$API_HOST:$API_PORT/v1/topics" -H "Authorization: Bearer $API_KEY" \
     -H 'Content-Type: application/json' -d '{"slug":"evals","name":"Evals","position":9}'
curl -X POST "http://$API_HOST:$API_PORT/v1/media" -H "Authorization: Bearer $API_KEY" -F 'file=@cv.pdf;type=application/pdf'
curl -X PATCH "http://$API_HOST:$API_PORT/v1/person" -H "Authorization: Bearer $API_KEY" \
     -H 'Content-Type: application/json' -d '{"cvPdfId":"<media id>"}'
curl "http://$API_HOST:$API_PORT/v1/cv"
pnpm --silent --filter @sebela/api api-keys list             # metadata only; `revoke <id>` takes effect on the next request
```

The interactive reference is served at `/reference`, the document at `/openapi.json`; every route, its access and its errors are listed in [`apps/api/AGENTS.md`](apps/api/AGENTS.md#http-behaviour).

- **Two kinds of CV.** `GET /v1/cv` is CV _data_, assembled from the stored profile on every request; the website renders the CV page from it. The CV _PDF_ is a separate file you prepare yourself, upload with `POST /v1/media` and attach as the person's `cvPdfId`. The API never generates or updates the PDF, so it can differ from the data until you upload a new one.
- **Generated clients.** `pnpm generate:api-client` exports the OpenAPI document into `packages/api-client/src/generated/` and regenerates the typed TypeScript client and the Python client of `packages/api-client-python`; `pnpm check:api-client`, run by CI on every change, fails when the committed files differ. The Python client is generated from the same committed `openapi.json` without the TypeScript toolchain ([`packages/api-client`](packages/api-client/AGENTS.md#python-client-packagesapi-client-python)).
- **Storage without cloud credentials.** The default `STORAGE_DRIVER=local` keeps uploads on local disk and is served by the API itself; tests, CI and every command above need no Bunny credentials. The `STORAGE_BUNNY_*` settings are optional and only needed with `STORAGE_DRIVER=bunny-s3` ([Bunny Storage](docs/architecture.md#bunny-storage)).
- **Cleanup is for development only.** `node harness/worktree.mjs remove` drops one worktree's databases, role and storage folder, and `pnpm --silent --filter @sebela/api storage remove <worktree>` removes only that storage folder. `pnpm stack:down` removes the API, website and AI service containers and keeps every database, while `docker compose --profile api down --volumes` deletes the shared Postgres volume, with every checkout's and worktree's database, and the media volume. `storage` refuses `STORAGE_ENVIRONMENT=production` and folders it does not own, and no command resets or deletes production content; production safety comes from backups ([release workflow](docs/release-workflow.md)).

### 7. Run the website on the host

With the API of the same checkout running (step 6), in a second terminal:

```sh
pnpm --filter @sebela/web dev        # development server on WEB_HOST and WEB_PORT
pnpm --filter @sebela/web build      # needs neither the API nor any setting
pnpm --filter @sebela/web start      # serve the build
pnpm --filter @sebela/web test       # unit tests (Vitest)
pnpm test:e2e                        # browser tests with every build they need, as in CI
```

The website reads content only through the public API routes and never holds an API key. A page whose content is missing shows a calm fallback instead of failing, and content changed through the API appears without a rebuild. Commands, configuration and caching in detail: [`apps/web/AGENTS.md`](apps/web/AGENTS.md).

### Website features and limits

- **The chat is real.** Ask talks to the guarded chat through the API, with conversation storage, rate limits and a budget; while the chat is switched off it shows a calm chat-off state ([extension points](apps/web/AGENTS.md#extension-points)).
- **AI Engineering Roadmap.** Browse learning areas, modules and resources at `/ai-roadmap`. Follow logged sessions in the diary and statistics, explore the bookshelf and reading guide, or find events at `/ai-roadmap/events`. The Ask page can show current learning activity from the API.
- **Analytics are optional.** Without the analytics settings the website sends nothing.
- **Content pages and discovery.** Simple pages written through MCP Admin are served at `/<slug>` and listed in the footer when marked for it; the site serves `/sitemap.xml`, `/llms.txt`, `/robots.txt`, `/.well-known/security.txt` and an Agentic Resource Discovery (ARD) manifest at `/.well-known/ard.json` and `/.well-known/ai-catalog.json` ([`apps/web/AGENTS.md`](apps/web/AGENTS.md)).
- **Deployed with real content.** [sebela.dev](https://sebela.dev) runs the owner's real profile, loaded through the API from outside the repository; search-engine indexing is on for the public pages ([release workflow](docs/release-workflow.md)).

The visual direction is binding in [design](docs/design.md). The HTML prototype under [`.plan/done/03-web/prototype/`](.plan/done/03-web/prototype/) and other wireframes or mock-ups are illustrative only; where they differ from `docs/design.md` or the implementation, they are not authoritative.

Versions and command details: [repository structure](docs/repository-structure.md#toolchain-and-workspace).

Start with [AGENTS.md](AGENTS.md) and the relevant phase specification. Documentation in `docs/` is binding; behaviour and its documentation change together.

### Development with coding agents

The workflow is in place: each implementation is isolated in its own worktree and review is explicit.

```text
Issue → branch + worktree → implementation → checks → reviewer
      → issue PR → squash merge into phase branch

Completed phase → phase PR → owner review → merge into master
```

| Role                   | Responsibility                                                                                          |
| ---------------------- | ------------------------------------------------------------------------------------------------------- |
| **Orchestrator**       | Pick ready issues, manage worktrees, dispatch agents and integrate reviewed work into the phase branch. |
| **Backend developer**  | Implement the API, data layer, services and contracts.                                                  |
| **Frontend developer** | Implement the website and shared UI; capture visual evidence.                                           |
| **AI developer**       | Implement MCP, retrieval and the Python service, evals-first.                                           |
| **Reviewer**           | Check acceptance criteria, boundaries, security and verification evidence without editing code.         |
| **Docs keeper**        | Keep documentation and agent instructions aligned with implementation.                                  |
| **Steward**            | Watch an unattended run for health and spend; may stop the loop. Has no tools.                          |
| **Retrospective**      | Suggest from a finished phase's report what to promote into docs or fix. Has no tools.                  |

The owner runs a phase unattended with `harness/run-phase.sh <phase-folder>`. The loop is sequential: one issue per iteration, each with a fresh agent context, and its state held in GitHub. It skips issues that need a human decision and bounds retries on failing work. Hooks back the rules: a guard refuses the forbidden actions it recognises, such as editing code in the main checkout, reading other environment files or publishing GitHub or commit text that holds a session link, a home path, a public address or a private term ([public text](docs/permissions.md#public-text)), edited files are formatted, a developer's handoff is refused while lint or typecheck fail, and creating or removing a worktree sets up or drops its database. The guard is a safety net against an agent's mistakes, not a sandbox; branch protection and CI stand behind it ([permissions](docs/permissions.md#how-it-is-enforced)). The orchestrator squash-merges reviewed issue pull requests into the phase branch; **only the owner merges into `master`.**

See [agent orchestration](docs/agents.md), [permissions](docs/permissions.md) and [git workflow](docs/git-workflow.md).

### Verification policy

- **Test-first:** security, API contracts, services, domain logic and bug fixes. The test must fail before the implementation exists.
- **Visual evidence:** Playwright checks and screenshots at **360, 768 and 1280 px**, in both light and dark mode.
- **Evals-first:** MCP and AI behaviour, including grounding, unknown answers, source correctness and direct and indirect prompt injection. Safety suites must pass completely; other thresholds are set from the baseline and never lowered to pass a run.
- **Merge gate:** lint, typecheck, tests and build, enforced by CI on every pull request. API integration tests use real PostgreSQL and fictional fixtures.

The Python agent and AI service have paid model evals with fictional fixtures and pinned judges. MCP Admin has deterministic integration tests against the real API and a Promptfoo suite with fictional fixtures. Across three repeats, every safety case-run and at least 90% of noncritical case-runs must pass. [MCP Admin tests and evals](apps/mcp-admin/AGENTS.md#tests-and-evals)

## Documentation

| Read this                                                                                                                      | For                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| [Overview PRD](.plan/00-overview/prd.md)                                                                                       | Product scope, audiences and phase boundaries                                |
| [Architecture](docs/architecture.md) · [Decisions](docs/decisions/README.md)                                                   | Data flow, trust boundary and engineering tradeoffs                          |
| [Threat model](docs/threat-model.md)                                                                                           | What a visitor may try against the chatbot and public MCP, and what stops it |
| [Repository structure](docs/repository-structure.md)                                                                           | Target layout, allowed imports and worktree isolation                        |
| [Glossary](GLOSSARY.md) · [Domain context](docs/domain-context.md)                                                             | Canonical terms, entity relationships and access rules                       |
| [Design](docs/design.md)                                                                                                       | Visual direction, themes and responsive requirements                         |
| [Evaluation reports](docs/evals/06-llm-agent.md) ([phase 07](docs/evals/07-ai-service.md)) · [Infrastructure](infra/README.md) | What the model evals measured, and how production is run and watched         |
| [Code standards](docs/code-standards.md) · [Testing](docs/testing.md)                                                          | Implementation and verification expectations                                 |
| [Git workflow](docs/git-workflow.md) · [Agents](docs/agents.md) · [Permissions](docs/permissions.md)                           | Branches, reviews, roles and automation boundaries                           |
| [Release workflow](docs/release-workflow.md)                                                                                   | Deployment, releases, backups and rollback                                   |
| [Contributing](CONTRIBUTING.md) · [Security policy](SECURITY.md)                                                               | How to help, and how to report a vulnerability privately                     |
| [Changelog](CHANGELOG.md)                                                                                                      | What each released version brought                                           |

## License

**Source code and the fictional demo seed:** [MIT](LICENSE).

**Personal content, photographs, CV data, project descriptions and branding:** © Petr Šebela. These are not covered by the MIT license. They never live in this repository: the website renders whatever the API serves, and the repository holds only the fictional demo seed and fictional test fixtures. Forking the code does not grant permission to reuse personal content or identity.
