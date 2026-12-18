# 0036 — All crawlers may read the site; visits are counted from the access log

Status: accepted
Date: 2026-12-18

## Decision

By the owner's decision of 2026-12-18 on [#689](https://github.com/sebelapetr/sebela.dev/issues/689), search crawlers, AI training crawlers and AI agents acting for a person may all read every public page.

- **Classes.** The crawlers the policy names are listed in `infra/crawlers.tsv`, each with its class:
  - **search**: Googlebot, Bingbot, Applebot, DuckDuckBot, YandexBot and the AI search crawlers (OAI-SearchBot, Claude-SearchBot, PerplexityBot);
  - **training**: GPTBot, ClaudeBot, Google-Extended, CCBot, Applebot-Extended, meta-externalagent and Bytespider;
  - **agent** (fetches a page because a person asked an assistant to): ChatGPT-User, Claude-User, Perplexity-User and MistralAI-User.
- **robots.txt** has one group for every crawler, `User-agent: *` with `Allow: /`, a `Content-Signal: search=yes, ai-input=yes, ai-train=yes` line that states the same for crawlers that read content signals, and the sitemap's address. It blocks nothing: the pages not meant for search say `noindex` themselves, and a crawler can only read that when it may fetch the page (`apps/web/AGENTS.md`, Metadata and indexing).
- **Access check.** `node scripts/release/crawler-access.mjs <origin>` asks a sample of public addresses with each listed crawler's user agent and with a browser's, GET only and one request at a time, and fails when a crawler is refused, rate limited, challenged, answered differently from the browser or blocked by robots.txt (`infra/README.md`, Crawler access). Its first run against production, on 2026-12-18, found no block at any layer, so the edge and the reverse proxy were left unchanged.
- **Observability.** `infra/scripts/crawler-visits.sh` counts crawler visits by class, crawler and route from the site's nginx access log, the log the production checker already reads (`WATCH_NGINX_ACCESS_LOG`). It runs on demand in the owner's `deploy` session, writes nothing and prints counts, crawler names, routes and the time span only (`infra/README.md`, Crawler visits).

## Why

- The site exists to be found and read: by people through search, by assistants answering a question about the owner's work, and by the models those assistants are built on. Its content is public professional information with no paywall, and the repository is open source. Blocking training crawlers would keep the profile out of the models people ask, for no protection the owner needs.
- One `*` group keeps robots.txt small and right for crawlers the list does not name yet. A crawler-specific group would replace the `*` group for that crawler, so naming crawlers only adds ways to diverge.
- The access log already exists, is already covered by the privacy information (access logs: address, time, page, user agent and referrer, kept for a short period) and is already readable by `deploy` for the production checker. Counting from it needs no new service, no new store and no new processor, and the report keeps no copy and prints no address.

## Rejected

- **Blocking training crawlers** (a `Disallow: /` group for GPTBot, ClaudeBot, Google-Extended, CCBot and the like). The owner allows them; it would also be a request only well-behaved crawlers honour.
- **An application-level counter** in the website. It would need a store (a table behind the API or a file in the container), a write path on every request and a decision about retention, to count what the access log already records.
- **The CDN's own logs or analytics.** Another account and export to read, and the CDN's log retention and fields are its own. Requests the CDN answers from its cache do not reach the access log, so the report undercounts; for crawl patterns a lower bound is enough.
- **Verifying crawlers by reverse DNS or published address ranges.** It would mean handling visitors' addresses in the report. Counting by user agent alone may count an impostor, which is acceptable for a rough picture of who comes.
