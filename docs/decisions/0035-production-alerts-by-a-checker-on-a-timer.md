# 0035 — Production alerts come from a checker on a timer that reports to Better Stack heartbeats

Status: accepted
Date: 2026-12-14

## Decision

By the owner's approval of 2026-12-13 on [#410](https://github.com/sebelapetr/sebela.dev/issues/410), production failures that leave the site up are alerted by `infra/scripts/watch.sh`, a shell checker run every 5 minutes from `infra/crons.txt` as `deploy`, which reports to Better Stack heartbeats (`infra/README.md`, Watching production).

- **What it watches.** The API's and the website's 5xx rates and unhandled exceptions (`app`); the containers' health and restarts and the last deployment's outcome (`stack`); free disk (`disk`); the chat's model spend and its failed and refused turns (`chat`). The nightly backup keeps its own heartbeat and pings `/fail` at once when it fails. The thresholds are in the script's header and the README.
- **Where it reads.** Only what is already on the server: `docker inspect`, `docker logs --since`, the site's nginx access log, `df`, and the API's `chat-maintenance report`, which prints counts only, so the chat's SQL stays behind the API (decision 0001).
- **What leaves the server.** A healthy ping, or `<heartbeat>/fail` with fixed condition codes and counts such as `api_5xx=7/5m`: never a log line, path, address, ID, key or visitor text. Log lines and stack traces stay on the server.
- **De-duplication.** A condition opens only after 2 runs in a row (critical disk and a deployment's outcome at once); while it lasts the checker sends nothing but a reminder every 6 hours (every hour for critical disk). In Better Stack each heartbeat has one open incident at a time, resolved by the next healthy ping, notifying once.
- **Four heartbeats** (`app`, `stack`, `disk`, `chat`) next to the backup's heartbeat and the two uptime monitors: 7 monitors of the free plan's 10 (from Better Stack's pricing page; the owner checks it on the account). If the checker stops, its heartbeats go missing and alert.
- **Rehearsal.** `watch.sh rehearse <group>` sends one `/fail` with the body `rehearsal=1` and then a healthy ping to a group's heartbeat, the backup's included, without touching the checker's state, so the owner can see each alert arrive. It refuses a group the checker's state shows failing, whose real incident the healthy ping would resolve.
- **Each alert has a runbook entry** in `infra/README.md` (What to do when an alert arrives): the logs and commands to read over SSH, and when to roll back.

## Why

- Better Stack is already the owner's channel (e-mail and the mobile app) for the uptime monitors and the backup. Heartbeats add no account and no new processor, and the payload is codes and counts, which carry no personal data.
- One script covers every condition, including those an error tracker does not see: disk, the backup, the containers, the deployment's outcome and the chat's spend.
- The spend and turn outcomes come from the API's own accounting (`chat.spend_windows`, `chat.operations`), the same numbers admission enforces, read locally. Anthropic's Admin usage API would need an admin key on the server for the same numbers.
- A cron line keeps the server's single-crontab pattern; a systemd timer would need root-owned unit files.
- The script is tested like the other release scripts, with fake `docker`, `df`, `curl` and `date` (`scripts/release/watch.test.mjs`).

## Rejected

- **Hosted Sentry.** Its SDKs capture messages, breadcrumbs and request data, so it would need scrubbing in three runtimes (Node.js for the API and website, Python for the AI service), a new processor in the privacy information, and it would still risk a visitor's text inside an exception. It covers exceptions and some 5xx only: no disk, backup, containers or spend.
- **Self-hosted GlitchTip.** The data would stay on the server, but it adds Postgres, Valkey, a web process and a worker (roughly 0.5 to 1 GB of memory) to a shared server, and another application to patch and back up, for the same SDK work and the same gaps as Sentry. To be revisited only if the local logs prove not enough to diagnose exceptions.
- **Shipping logs to a hosted log service** (Better Stack Logs or similar). It would export log lines with paths and error messages off the server, add a processor and a shipper agent, and still not cover spend or the backup.
- **The traces for alerting.** LangSmith ([0034](0034-langsmith-trace-store.md); Langfuse before it) receives the chat's metadata-only traces best-effort: the export drops a trace under load or on any failure, so a missing trace is not a signal, and alerting on them would make it depend on an outside service. The traces stay the tool for looking into an alert, not for raising one.
