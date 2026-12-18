# 0038 — Public MCP speaks the session-based protocol revisions, written by hand

Status: accepted
Date: 2026-12-18

## Decision

Decided by the orchestrator during [#694](https://github.com/sebelapetr/sebela.dev/issues/694), after review:

- **No MCP SDK in `apps/mcp-public`.** The server implements the small part of MCP Streamable HTTP it needs by hand: `initialize`, `ping`, `tools/list` and `tools/call`, JSON responses only, no event stream, no server-to-client requests, one JSON-RPC message per request. `apps/mcp-admin` keeps the official TypeScript SDK ([architecture](../architecture.md), Module responsibilities and composition).
- **Only the session-based revisions.** The server offers `2025-11-25` (preferred) and `2025-06-18`. `2025-03-26` is left out because it requires JSON-RPC batches, which the server refuses. The current revision, `2026-07-28`, is not implemented yet.
- **How a `2026-07-28` request is answered.** A request whose `MCP-Protocol-Version` header names a version the server does not speak is HTTP 400 with the JSON-RPC error `-32600` (`Unsupported protocol version`), the request's id when it had one, and `data` `{"code": "unsupported_protocol_version", "supported": [...]}`. An `initialize` that asks for an unknown version, `2026-07-28` included, is answered with `2025-11-25`.
- **Follow-up for the owner to schedule:** support for `2026-07-28` (no `initialize` and no sessions; the version in `_meta` and the header; the mandatory `server/discover`; `-32022` for an unsupported version).

## Why

- **Sessions are in scope.** The owner's scope for phase 8 caps open sessions overall and per client and closes idle ones. Only the session-based revisions have sessions; `2026-07-28` has none. Supporting both eras in #694 would have doubled the protocol surface of the first issue of the phase.
- **Not `-32022`.** In `2026-07-28`, `-32022` tells a client that the server speaks the modern era but not the requested version. A client that speaks both eras falls back to `initialize` when a 400 answer is not a recognised modern error. A legacy-only server that answered `-32022` would stop that fallback. `-32600` with the supported versions lets the client fall back.
- **Why by hand.** The server answers in JSON only, never opens an event stream and never sends requests to the client. Every error has a fixed shape that copies no input. Hand-written, the server does exactly this and nothing more. The Host, Origin, rate and body-size checks could also run in front of an SDK, in a thin ASGI layer; they are not the reason.
- **The cost.** The protocol is followed by hand across revisions: a new revision is read from the specification and implemented here, with tests, rather than arriving with an SDK update. The review of #694 showed it: the server first called `2025-11-25` the latest revision after `2026-07-28` had replaced it, and listed `2025-03-26` without its batches.

## Rejected

- **The official Python MCP SDK.** Its HTTP app brings event streams, server-to-client requests and its own error shapes that this read-only server does not use. Its size and rate bounds would still have to sit in front of it.
- **`2026-07-28` only.** It has no sessions, so it cannot meet the session caps of the phase's scope.
- **Keeping `2025-03-26` and accepting batches for it.** One message per request keeps each request's bounds and its single tool call simple, and current clients speak a later revision.
- **Answering an unsupported version with `-32022`.** It would stop the fallback to `initialize` described above.

## Relationship to earlier decisions

None amended. The protocol details and the request order are in `apps/mcp-public/AGENTS.md`.
