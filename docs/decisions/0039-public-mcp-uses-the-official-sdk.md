# 0039 — Public MCP speaks both protocol eras through the official SDK

Status: accepted
Date: 2026-12-18

## Decision

Decided by the orchestrator during [#694](https://github.com/sebelapetr/sebela.dev/issues/694), after review:

- **`apps/mcp-public` uses the official Python MCP SDK**, `mcp`, pinned exactly (`2.3.0` at the time of writing; the current pin is in `apps/mcp-public/AGENTS.md`). Its low-level server answers the tools; its Streamable HTTP session manager runs the transport with JSON responses only, so no event stream is opened.
- **Both eras on one endpoint.** `/mcp` serves the current, sessionless revision `2026-07-28` and the session-based legacy revisions `2025-11-25` and `2025-06-18`. An unsupported version gets the SDK's answers, `-32022` in the current era and `2025-11-25` from `initialize`. The SDK's handshake would also agree to `2025-03-26` and `2024-11-05`, which require JSON-RPC batches; the guard refuses every batch (the SDK's batch validation errors quote the input), so it does not offer those revisions: an `initialize` naming one is answered `2025-11-25`, and a version header naming one is refused. The server lists no revision whose batches it refuses.
- **A thin guard of our own runs before the SDK** and keeps every bound the server promises (below). An SDK upgrade is a deliberate change of the pin, judged against the black-box HTTP tests.

## Why

- **The SDK serves both revisions on one endpoint.** A hand-written server would have to follow every revision by hand; the review of the first, hand-written version showed how easily that drifts (it called a superseded revision the latest and listed a revision without its batches).
- **No blocker.** The SDK's licence and its dependencies pass the repository's licence check, and it type-checks under mypy strict.
- **Clients.** Claude Code and OpenCode probe the current revision and fall back to `initialize`; Gemini CLI is listed as speaking `2025-06-18`; other clients do not publish what they speak. A server that speaks both eras works with all of them; one that speaks only one era does not.

## What stays ours

The guard in `app.py`, in front of the SDK: the `Host` and `Origin` checks from configuration (the SDK's own check compares exact strings and is off); per-client sliding windows over every request and over tool calls; a configurable per-client cap on requests in flight; a per-client sliding window on `initialize` (10 a minute by default), so with the 600-second idle close one client holds at most about 100 of the 1000 legacy sessions; the SDK's overall session cap and idle timeout, set from our settings; IPv6 grouped by /64; `X-Forwarded-For` believed only from configured proxies; client addresses known only by a keyed hash and never logged; the body cap before parsing; 429 `rate_limited` with `Retry-After`; the AI service's read rate as a shared backstop; no credentials; one fixed upstream path per tool without any client header; an unknown tool refused without a read; `GET /mcp` answered 405.

The guard also works around SDK behaviour that would break those promises: it checks `Accept` and `Content-Type` before the SDK, which would otherwise open a session before refusing them; and it admits only one well-formed JSON-RPC message with an identifier-shaped method and a date-shaped version header, and an id of at most 64 characters or a 64-bit integer, so no SDK validation error quotes a request; it refuses a legacy request without a session other than `initialize`, because the SDK would open a session for it before refusing it; and the SDK's `mcp` logger runs at WARNING, because its INFO lines carry session ids. The details are in `apps/mcp-public/AGENTS.md`.

**Sessions per client, approved by the owner.** The owner had asked for a per-client session cap. The SDK binds sessions to no client, so the owner approved on #694 replacing it with the per-client in-flight cap, the per-client `initialize` window and the per-client request rate, keeping the overall session cap and the idle close. The residual risk: about ten clients, or one client rotating IPv6 /64 networks or using many addresses, can still fill the overall cap until the idle close frees sessions; the current revision needs no session and is unaffected (`docs/threat-model.md`, row 13).

## Rejected

- **Keeping the hand-written protocol.** It worked, but every revision would have to be read and implemented here, and it already drifted once.
- **Legacy revisions only.** Clients that probe the current revision fall back today, but the current revision is where clients are going, and a legacy-only server has to answer it with a non-standard error to keep that fallback working.
- **The current revision only.** Clients that speak only a legacy revision, such as Gemini CLI as listed, could not connect.

## Relationship to earlier decisions

None amended. A hand-written, legacy-only design was drafted on the same pull request and replaced by this record before it was merged. `apps/mcp-admin` keeps the official TypeScript SDK ([architecture](../architecture.md), Module responsibilities and composition).
