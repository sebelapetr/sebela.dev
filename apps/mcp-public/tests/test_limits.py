"""The bounds of the public endpoint: Host and Origin, per-client rates and requests in flight,
sessions and body size."""

from __future__ import annotations

import asyncio
import ipaddress
import logging
from collections.abc import AsyncIterator
from typing import Any

import pytest

from mcp_public.limits import ClientKeys
from tests.conftest import PEER, call, headers, initialize, modern, result_of, rpc, serve

INITIALIZE = rpc(
    "initialize",
    {
        "protocolVersion": "2025-11-25",
        "capabilities": {},
        "clientInfo": {"name": "t", "version": "1"},
    },
)


async def test_a_foreign_host_is_refused() -> None:
    async with serve() as server, server.client(base_url="http://rebound.example.test") as client:
        response = await client.post("/mcp", json=INITIALIZE, headers=headers())
    assert response.status_code == 403
    assert response.json()["error"]["data"] == {"code": "forbidden_host"}


async def test_an_allowed_origin_passes_and_any_other_is_refused() -> None:
    async with serve() as server, server.client() as client:
        allowed = await client.post(
            "/mcp", json=INITIALIZE, headers=headers(Origin="https://site.example.test")
        )
        foreign = await client.post(
            "/mcp", json=INITIALIZE, headers=headers(Origin="https://evil.example.test")
        )
        null = await client.post("/mcp", json=INITIALIZE, headers=headers(Origin="null"))
    assert allowed.status_code == 200
    assert foreign.status_code == 403
    assert foreign.json()["error"]["data"] == {"code": "forbidden_origin"}
    assert null.status_code == 403


async def test_an_allowed_origin_gets_no_cors_answer() -> None:
    origin = "https://site.example.test"
    async with serve() as server, server.client() as client:
        preflight = await client.options(
            "/mcp", headers={"Origin": origin, "Access-Control-Request-Method": "POST"}
        )
        allowed = await client.post("/mcp", json=INITIALIZE, headers=headers(Origin=origin))
    assert preflight.status_code == 405
    for response in (preflight, allowed):
        assert not [name for name in response.headers if name.lower().startswith("access-control-")]


async def test_with_no_allowed_origin_any_origin_is_refused_and_none_passes() -> None:
    async with serve(allowed_origins=frozenset()) as server, server.client() as client:
        browser = await client.post(
            "/mcp", json=INITIALIZE, headers=headers(Origin="https://site.example.test")
        )
        agent = await client.post("/mcp", json=INITIALIZE, headers=headers())
    assert browser.status_code == 403
    assert agent.status_code == 200


async def test_one_client_over_its_limit_is_refused_while_another_passes() -> None:
    async with serve(request_rate_limit=3, request_rate_window_s=60) as server:
        async with server.client(("203.0.113.7", 1)) as first:
            answers = [await first.post("/mcp", json=INITIALIZE, headers=headers()) for _ in "123"]
            limited = await first.post("/mcp", json=INITIALIZE, headers=headers())
        async with server.client(("203.0.113.8", 1)) as second:
            other = await second.post("/mcp", json=INITIALIZE, headers=headers())
    assert [answer.status_code for answer in answers] == [200, 200, 200]
    assert limited.status_code == 429
    assert limited.headers["retry-after"] == "60"
    assert limited.json()["error"]["data"] == {"code": "rate_limited", "retryAfter": 60}
    assert other.status_code == 200


async def test_only_tool_calls_count_against_the_read_limit() -> None:
    async with serve(rate_limit=2, rate_window_s=60, request_rate_limit=100) as server:
        async with server.client(("203.0.113.7", 1)) as first:
            session = await initialize(first)
            reads = [await call(first, session, id=n) for n in (2, 3)]
            listed = await first.post("/mcp", json=rpc("tools/list", {}), headers=headers(session))
            pinged = await first.post("/mcp", json=rpc("ping"), headers=headers(session))
            limited = await call(first, session, id=9)
        async with server.client(("203.0.113.8", 1)) as second:
            other = await call(second, await initialize(second))
    assert [result_of(read)["isError"] for read in reads] == [False, False]
    assert result_of(listed)["tools"]
    assert result_of(pinged) == {}
    assert limited.json()["id"] == 9
    refused = result_of(limited)
    assert refused["isError"] is True
    assert refused["structuredContent"] == {"error": {"code": "rate_limited", "retryAfter": 60}}
    assert result_of(other)["isError"] is False
    # Two reads reached the AI service; the refused one did not.
    assert len(server.upstream.requests) == 3


async def test_every_request_counts_against_its_own_wider_window() -> None:
    async with serve(rate_limit=30, request_rate_limit=4) as server, server.client() as client:
        session = await initialize(client)  # initialize and notifications/initialized: two
        await client.post("/mcp", json=rpc("ping"), headers=headers(session))
        read = await call(client, session)
        limited = await client.post("/mcp", json=rpc("ping"), headers=headers(session))
    assert result_of(read)["isError"] is False
    assert limited.status_code == 429
    assert limited.json()["error"]["data"]["code"] == "rate_limited"


async def test_initialize_counts_against_its_own_window_per_client() -> None:
    async with serve(initialize_rate_limit=2, initialize_rate_window_s=60) as server:
        async with server.client(("203.0.113.7", 1)) as first:
            sessions = [await initialize(first) for _ in "12"]
            limited = await first.post("/mcp", json=INITIALIZE, headers=headers())
            # Requests in an open session do not count against the initialize window.
            reads = [await call(first, sessions[0], id=n) for n in (2, 3, 4)]
            pinged = await first.post("/mcp", json=rpc("ping"), headers=headers(sessions[1]))
            current = await first.post("/mcp", **modern("tools/list"))
        async with server.client(("203.0.113.8", 1)) as second:
            other = await second.post("/mcp", json=INITIALIZE, headers=headers())
        server.clock.advance(60)
        async with server.client(("203.0.113.7", 1)) as first:
            later = await first.post("/mcp", json=INITIALIZE, headers=headers())
    assert limited.status_code == 429
    assert limited.headers["retry-after"] == "60"
    assert limited.json()["error"]["data"] == {"code": "rate_limited", "retryAfter": 60}
    assert "mcp-session-id" not in limited.headers
    assert [result_of(read)["isError"] for read in reads] == [False, False, False]
    assert result_of(pinged) == {}
    assert result_of(current)["tools"]
    assert other.status_code == 200
    assert later.status_code == 200


async def test_one_client_cannot_take_every_session() -> None:
    async with serve(max_sessions=4, initialize_rate_limit=2) as server:
        async with server.client(("203.0.113.7", 1)) as first:
            for _ in "12":
                await initialize(first)
            hoarding = await first.post("/mcp", json=INITIALIZE, headers=headers())
        async with server.client(("203.0.113.8", 1)) as second:
            other = await initialize(second)
    assert hoarding.status_code == 429
    assert other


async def test_the_window_slides() -> None:
    async with (
        serve(request_rate_limit=2, request_rate_window_s=60) as server,
        server.client() as client,
    ):
        await client.post("/mcp", json=INITIALIZE, headers=headers())
        server.clock.advance(30)
        await client.post("/mcp", json=INITIALIZE, headers=headers())
        server.clock.advance(20)
        limited = await client.post("/mcp", json=INITIALIZE, headers=headers())
        server.clock.advance(10)
        passed = await client.post("/mcp", json=INITIALIZE, headers=headers())
    assert limited.status_code == 429
    assert limited.headers["retry-after"] == "10"
    assert passed.status_code == 200


async def test_a_forwarding_header_from_an_untrusted_peer_is_ignored() -> None:
    async with serve(request_rate_limit=1) as server, server.client() as client:
        first = await client.post(
            "/mcp", json=INITIALIZE, headers=headers(**{"X-Forwarded-For": "198.51.100.1"})
        )
        spoofed = await client.post(
            "/mcp", json=INITIALIZE, headers=headers(**{"X-Forwarded-For": "198.51.100.2"})
        )
    assert first.status_code == 200
    assert spoofed.status_code == 429


async def test_the_trusted_proxy_forwards_each_client_address() -> None:
    proxy = ("192.0.2.10", 1)
    trusted = (ipaddress.ip_network("192.0.2.0/24"),)
    async with (
        serve(request_rate_limit=1, trusted_proxies=trusted) as server,
        server.client(proxy) as client,
    ):
        one = await client.post(
            "/mcp", json=INITIALIZE, headers=headers(**{"X-Forwarded-For": "198.51.100.1"})
        )
        # A client-supplied entry before the proxy's own does not choose the address.
        two = await client.post(
            "/mcp",
            json=INITIALIZE,
            headers=headers(**{"X-Forwarded-For": "198.51.100.1, 198.51.100.2"}),
        )
        again = await client.post(
            "/mcp",
            json=INITIALIZE,
            headers=headers(**{"X-Forwarded-For": "198.51.100.9, 198.51.100.2, 192.0.2.11"}),
        )
        unreadable = await client.post(
            "/mcp", json=INITIALIZE, headers=headers(**{"X-Forwarded-For": "not an address"})
        )
        proxy_itself = await client.post("/mcp", json=INITIALIZE, headers=headers())
    assert one.status_code == 200
    assert two.status_code == 200
    assert again.status_code == 429
    assert unreadable.status_code == 200
    assert proxy_itself.status_code == 429


async def test_ipv6_clients_are_grouped_by_their_64_network() -> None:
    async with serve(request_rate_limit=1) as server:
        async with server.client(("2001:db8:0:1::1", 1)) as client:
            first = await client.post("/mcp", json=INITIALIZE, headers=headers())
        async with server.client(("2001:db8:0:1:ffff::2", 1)) as client:
            same_network = await client.post("/mcp", json=INITIALIZE, headers=headers())
        async with server.client(("2001:db8:0:2::1", 1)) as client:
            other_network = await client.post("/mcp", json=INITIALIZE, headers=headers())
        async with server.client(("::ffff:203.0.113.20", 1)) as client:
            mapped = await client.post("/mcp", json=INITIALIZE, headers=headers())
        async with server.client(("203.0.113.20", 1)) as client:
            plain = await client.post("/mcp", json=INITIALIZE, headers=headers())
    assert first.status_code == 200
    assert same_network.status_code == 429
    assert other_network.status_code == 200
    assert mapped.status_code == 200
    assert plain.status_code == 429


async def test_a_new_client_beyond_the_tracked_ones_is_busy() -> None:
    async with serve(rate_max_tracked=1) as server:
        async with server.client(("203.0.113.1", 1)) as client:
            tracked = await client.post("/mcp", json=INITIALIZE, headers=headers())
        async with server.client(("203.0.113.2", 1)) as client:
            refused = await client.post("/mcp", json=INITIALIZE, headers=headers())
        server.clock.advance(61)
        async with server.client(("203.0.113.2", 1)) as client:
            later = await client.post("/mcp", json=INITIALIZE, headers=headers())
    assert tracked.status_code == 200
    assert refused.status_code == 503
    assert refused.json()["error"]["data"] == {"code": "busy"}
    assert later.status_code == 200


async def test_open_sessions_are_capped_overall() -> None:
    async with serve(max_sessions=2) as server:
        async with server.client(("203.0.113.1", 1)) as client:
            await initialize(client)
        async with server.client(("203.0.113.2", 1)) as client:
            await initialize(client)
            overall = await client.post("/mcp", json=INITIALIZE, headers=headers())
            # The current revision has no session, so it is not refused by the session cap.
            current = await client.post("/mcp", **modern("tools/list"))
    assert overall.status_code == 503
    assert "mcp-session-id" not in overall.headers
    assert result_of(current)["tools"]


async def test_one_client_at_its_in_flight_cap_is_refused_while_another_passes() -> None:
    async with serve(max_in_flight_per_client=1) as server:
        server.upstream.mode = "block"
        async with (
            server.client(("203.0.113.1", 1)) as first,
            server.client(("203.0.113.2", 1)) as second,
        ):
            blocked = asyncio.create_task(
                first.post("/mcp", **modern("tools/call", {"name": "get_profile"}))
            )
            await server.upstream.started.wait()
            refused = await first.post("/mcp", **modern("tools/list", id=2))
            other = await second.post("/mcp", **modern("tools/list", id=3))
            server.upstream.release.set()
            done = await blocked
            after = await first.post("/mcp", **modern("tools/list", id=4))
    assert refused.status_code == 429
    assert refused.headers["retry-after"] == "1"
    assert refused.json()["error"]["data"] == {"code": "too_many_in_flight", "retryAfter": 1}
    assert result_of(other)["tools"]
    assert result_of(done)["isError"] is False
    assert result_of(after)["tools"]
    assert len(server.upstream.requests) == 1


async def test_the_in_flight_place_is_released_when_a_request_fails() -> None:
    async with serve(max_in_flight_per_client=1, timeout_s=0.05) as server:
        server.upstream.mode = "slow"
        async with server.client() as client:
            parse_error = await client.post("/mcp", content=b"{not json", headers=headers())
            timed_out = await client.post("/mcp", **modern("tools/call", {"name": "get_profile"}))
            unknown = await client.post("/mcp", **modern("tools/call", {"name": "nope"}, id=2))
            after = await client.post("/mcp", **modern("tools/list", id=3))
    assert parse_error.status_code == 400
    assert result_of(timed_out)["structuredContent"] == {"error": {"code": "timeout"}}
    assert unknown.json()["error"]["code"] == -32602
    assert result_of(after)["tools"]


async def test_the_in_flight_place_is_released_when_the_client_goes_away() -> None:
    async with serve(max_in_flight_per_client=1) as server:
        server.upstream.mode = "block"
        async with server.client() as client:
            abandoned = asyncio.create_task(
                client.post("/mcp", **modern("tools/call", {"name": "get_profile"}))
            )
            await server.upstream.started.wait()
            abandoned.cancel()
            with pytest.raises(asyncio.CancelledError):
                await abandoned
            server.upstream.mode = "ok"
            after = await client.post("/mcp", **modern("tools/list", id=2))
    assert result_of(after)["tools"]


@pytest.mark.parametrize("repeated", [2, "2"])
async def test_an_id_already_in_flight_in_its_session_is_refused(repeated: int | str) -> None:
    # The SDK keys a session's requests by the id's text, so a repeated one would replace the first,
    # which would then wait for ever and keep its place.
    async with serve(max_in_flight_per_client=2) as server:
        server.upstream.mode = "block"
        async with server.client() as client:
            session, other = await initialize(client), await initialize(client)
            first = asyncio.create_task(call(client, session, id=2))
            await server.upstream.started.wait()
            refused = await asyncio.wait_for(call(client, session, id=repeated), 2)
            elsewhere = await client.post("/mcp", json=rpc("ping", id=2), headers=headers(other))
            server.upstream.release.set()
            done = await asyncio.wait_for(first, 2)
            reused = await call(client, session, id=repeated)
    assert refused.status_code == 400
    assert refused.json() == {
        "jsonrpc": "2.0",
        "id": None,
        "error": {
            "code": -32600,
            "message": "Duplicate request id",
            "data": {"code": "duplicate_request_id"},
        },
    }
    assert result_of(elsewhere) == {}
    assert result_of(done)["isError"] is False
    assert result_of(reused)["isError"] is False
    assert len(server.upstream.requests) == 2


async def test_a_request_past_its_time_bound_is_refused_and_frees_its_place() -> None:
    async def endless() -> AsyncIterator[bytes]:
        yield b"{"
        await asyncio.Event().wait()

    async with (
        serve(max_in_flight_per_client=1, timeout_s=0.05, grace_s=0.1) as server,
        server.client() as client,
    ):
        stuck = await asyncio.wait_for(client.post("/mcp", content=endless(), headers=headers()), 2)
        after = await client.post("/mcp", **modern("tools/list", id=2))
    assert stuck.status_code == 504
    assert stuck.json()["error"]["data"] == {"code": "timeout"}
    assert result_of(after)["tools"]


async def test_a_client_that_never_reads_its_refusal_frees_its_place() -> None:
    async def never(*_: object) -> Any:
        await asyncio.Event().wait()

    async with (
        serve(max_in_flight_per_client=1, timeout_s=0.05, grace_s=0.1) as server,
        server.client() as client,
    ):
        scope = {
            "type": "http",
            "method": "POST",
            "path": "/mcp",
            "raw_path": b"/mcp",
            "query_string": b"",
            "client": PEER,
            "headers": [
                (b"host", b"mcp.example.test"),
                *((k.lower().encode(), v.encode()) for k, v in headers().items()),
            ],
        }
        await asyncio.wait_for(server.app(scope, never, never), 2)
        after = await client.post("/mcp", **modern("tools/list"))
    assert result_of(after)["tools"]


async def test_the_current_revision_has_no_session_whose_ids_could_collide() -> None:
    async with serve() as server, server.client() as client:
        server.upstream.mode = "block"
        request = modern("tools/call", {"name": "get_profile"})
        request["headers"]["Mcp-Session-Id"] = "ignored"
        first = asyncio.create_task(client.post("/mcp", **request))
        await server.upstream.started.wait()
        second = asyncio.create_task(client.post("/mcp", **request))
        await asyncio.sleep(0.05)
        server.upstream.release.set()
        both = await asyncio.wait_for(asyncio.gather(first, second), 2)
    assert [result_of(response)["isError"] for response in both] == [False, False]


def test_client_keys_are_keyed_hashes_that_never_hold_the_address() -> None:
    keys = ClientKeys(())
    key = keys.key("203.0.113.7", [])
    assert key == keys.key("::ffff:203.0.113.7", [])
    assert key != keys.key("203.0.113.8", [])
    assert keys.key("2001:db8:0:1::1", []) == keys.key("2001:db8:0:1:ffff::2", [])
    for text in ("203.0.113.7", "2001:db8"):
        assert text not in key
        assert text not in keys.key("2001:db8:0:1::1", [])
    # Each process draws its own key, so a key cannot be matched against another run.
    assert ClientKeys(()).key("203.0.113.7", []) != key


async def test_an_idle_session_closes_and_frees_its_place() -> None:
    # The SDK closes idle sessions on its own (real) clock.
    async with serve(max_sessions=1, session_idle_s=0.5) as server, server.client() as client:
        session = await initialize(client)
        kept = await client.post("/mcp", json=rpc("ping"), headers=headers(session))
        await asyncio.sleep(1.0)
        closed = await client.post("/mcp", json=rpc("ping"), headers=headers(session))
        reopened = await client.post("/mcp", json=INITIALIZE, headers=headers())
    assert result_of(kept) == {}
    assert closed.status_code == 404
    assert reopened.status_code == 200


async def _chunks(*parts: bytes) -> AsyncIterator[bytes]:
    for part in parts:
        yield part


async def test_an_oversized_body_is_refused_before_it_is_parsed() -> None:
    async with serve(body_limit_bytes=1024) as server, server.client() as client:
        declared = await client.post("/mcp", content=b"{" + b" " * 2000 + b"}", headers=headers())
        streamed = await client.post(
            "/mcp",
            content=_chunks(b"{", b" " * 2000, b"}"),
            headers=headers(),
        )
        exact = await client.post("/mcp", content=b"[" + b" " * 1022 + b"]", headers=headers())
    assert declared.status_code == 413
    assert declared.json()["error"]["data"] == {"code": "payload_too_large"}
    assert streamed.status_code == 413
    # A body at the limit is read and parsed (here: an empty batch, an invalid request).
    assert exact.status_code == 400
    assert server.upstream.requests == []


async def test_refusals_are_logged_by_kind_without_the_address(
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level(logging.INFO)
    async with serve(request_rate_limit=1) as server, server.client() as client:
        await client.post("/mcp", json=INITIALIZE, headers=headers())
        await client.post("/mcp", json=INITIALIZE, headers=headers())
    assert "rate_limited" in caplog.text
    assert PEER[0] not in caplog.text
