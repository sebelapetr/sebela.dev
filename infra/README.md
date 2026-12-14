# infra

The production definition of sebela.dev (`docs/release-workflow.md`, `.plan/done/10-delivery/prd.md`). Development never uses these files; its stack is the root `compose.yaml` alone.

| Path                              | What it is                                                                                                                                                                                 |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `production/compose.yaml`         | Production overrides of the root `compose.yaml`: published images, ports, restarts and logs                                                                                                |
| `production/.env.example`         | Every production setting, as a documented placeholder; the real file lives only on the server                                                                                              |
| `nginx/sebela.dev.conf`           | Reference configuration of the nginx managed by the server's hosting panel site that proxies sebela.dev to the website                                                                     |
| `scripts/deploy.sh`               | The deployment and rollback, run only as the `deploy` user's forced SSH command or by the owner                                                                                            |
| `scripts/backup.sh`               | The encrypted backup of the production database to the `sebela-backups` zone, with retention                                                                                               |
| `scripts/restore.sh`              | Lists and fetches backups and restores a decrypted dump into a chosen database, comparing rows                                                                                             |
| `scripts/clear-demo.sh`           | Backs up, then clears the fictional demo content, leaving an empty, migrated database                                                                                                      |
| `scripts/bunny-edge-addresses.sh` | Writes the Bunny CDN edge addresses nginx trusts for the visitor's address, then tests and reloads nginx (root, daily)                                                                     |
| `scripts/watch.sh`                | The production checker: 5xx rates, exceptions, containers and free disk, reported to Better Stack heartbeats every 5 minutes                                                               |
| `scripts/backup-common.sh`        | The settings and storage helpers the three scripts above share (sourced, never run)                                                                                                        |
| `crons.txt`                       | The server's scheduled jobs, entered once in the hosting panel: the nightly backup, the production checker and, once the chat is on, the daily chat deletion and the hourly trace deletion |
| `pnpm/`                           | pnpm for the API, website and MCP Admin images: a manifest and npm lockfile installed with `npm ci` (below)                                                                                |

## The production stack

Phase 10 runs Postgres, the one-off migration, the API, the website and MCP Admin:

```sh
docker compose --file compose.yaml --file infra/production/compose.yaml \
  --env-file <production environment file> up --detach --wait
```

- **Images.** `ghcr.io/sebelapetr/sebela-api`, `sebela-web`, `sebela-mcp-admin` and `sebela-ai-service`, each by its own tag (`API_IMAGE_TAG`, `WEB_IMAGE_TAG`, `MCP_ADMIN_IMAGE_TAG`, `AI_SERVICE_IMAGE_TAG`; a deployment exports them, the environment file's copies are placeholders), so a release changes only what it rebuilt. The migration runs the API image and finishes before the API starts. Nothing is built on the server.
- **Images run unprivileged** (`USER node`) with a `HEALTHCHECK`, the same check `compose.yaml` declares. The build context admits only the fictional demo seed and no environment file; `scripts/checks/image-content.mjs` refuses an image that contains an environment file other than the example, a `.context/` file or a seed other than the demo.
- **pnpm in the images.** The images install pnpm with `npm ci --prefix /opt/pnpm` from `pnpm/package.json` and `pnpm/package-lock.json`, not with `npm install --global`, so npm verifies pnpm and its platform-specific native executables against the lockfile's integrity hashes on every architecture, as the base image is pinned by digest. `scripts/checks/image-pnpm.test.mjs` keeps the version equal to `packageManager` in the root `package.json` and refuses an `npm install` in a Dockerfile. The runtime stage of each image removes the npm the Node.js base image bundles, which is only needed to install pnpm, so its packages are not scanned or shipped; the API and MCP Admin images also remove pnpm itself (`/opt/pnpm`, with the dependencies it bundles) in the layer of their production install, the last use of pnpm (both checked by the same test; `docs/release-workflow.md`, Image scan). To upgrade pnpm, change `packageManager` and the version in `pnpm/package.json`, then run `npm install --package-lock-only --ignore-scripts` in `pnpm/`. Dependabot proposes a newer pnpm here once a month (`.github/dependabot.yml`); that pull request fails the check until `packageManager` is moved to the same version in it.
- **Debian packages in the images.** The Dockerfiles upgrade a few Debian packages (`libzstd1`, `libc6`, `libc-bin`, `libssl3t64`, `openssl-provider-legacy` and, where the base image has it, `openssl`) to a fixed minimum version past the base image in the `base` stage, where the base lacks a fix; the step is removed when the base image carries the fix, and fails the build by itself when it does (`docs/release-workflow.md`, Image scan).
- **Addresses.** The website is published on `WEB_HOST:WEB_PORT` and MCP Admin on `MCP_ADMIN_HOST:MCP_ADMIN_PORT`, both on the host's loopback interface: nginx proxies only to the website, and MCP Admin is reached only through the owner's SSH tunnel (`ssh -N -L <local port>:127.0.0.1:<MCP_ADMIN_PORT> <server>`), with its API key still required. Postgres and the API have no host port; the website and MCP Admin reach the API by service name inside the Compose networks. The public edge therefore cannot reach the API's private content-write routes or MCP Admin, with or without a key.
- **Project.** The composition is the Compose project `sebela-production` (its own `name`), so its containers, networks and volume never mix with the development stack `sebela` of the root file, also on a host that runs both.
- **Operation.** Long-running services restart unless stopped; every container logs to `json-file` logs rotated at 10 MB, five files.
- **Website switches.** `WEB_INDEXING=on` lets search engines index the site; empty (the default) sends `noindex, nofollow` on every page. Analytics use the website's existing Umami integration (`apps/web/AGENTS.md`, Configuration): `WEB_ANALYTICS_SCRIPT_URL` and `WEB_ANALYTICS_WEBSITE_ID` pass through unchanged, and both empty (the default) means no analytics.
- **Health.** The website's `/health` answers 200 only when the API and, through the API's `/health/ready`, Postgres answer; otherwise 503 with the failing part.
- **The AI service and the visitor chat.** The release pipeline builds, verifies and publishes `ghcr.io/sebelapetr/sebela-ai-service` like the other images, and every release's tag set names it (`AI_SERVICE_IMAGE_TAG`). The AI service itself runs only when the chat is switched on: it stays behind its Compose profile `ai-service`, and a deployment pulls and starts it only when the production environment file activates that profile (`COMPOSE_PROFILES=ai-service`). Then it is started with the other services, waited for like them and rolled back with them when a check fails. Every chat setting is empty in production until the owner switches the chat on, so the API's chat routes answer 503, the website shows the chat-off state and no AI service runs. It runs on the `chat` network it shares with the API only, with no host port and no database, storage or API key setting (`apps/ai-service/AGENTS.md`, Container), so the website cannot reach it. It refuses the fictional model when `STORAGE_ENVIRONMENT` is `production` (`AI_SERVICE_ENVIRONMENT` in the Compose files), so a missing provider key never looks like a working chat: it starts only with the paid model's settings. The daily deletion of conversations past their retention, the `chat-maintenance delete-expired` line of `crons.txt`, is scheduled from the start like the nightly backup (a cron job in the hosting panel for `deploy`, the server's paths in place of the placeholders); with the chat off it reports that the chat is not configured and deletes nothing. It runs in the API container in bounded batches, and its output goes to the system log under the tag `sebela-chat-maintenance`; a run that stops at its batch limit leaves the rest to the next day. The hourly `delete-telemetry` line stays commented out until the trace export is configured (below).

  **Switching the chat on (owner, on the server).** Do this only after the privacy information is published and phase 7 is accepted. Edit the production environment file as `deploy`; the names are in `infra/production/.env.example`, the values are never written down outside it.

  1. Set the chat's settings together, since the API refuses to start with only some of them: `API_CHAT_ALLOWED_ORIGINS`, `API_CHAT_COOKIE_SECURE=true`, `API_CHAT_FINGERPRINT_KEY`, `API_CHAT_MODEL`, `API_CHAT_EFFORT` and `API_CHAT_PRICING_VERSION` (equal to the versions of the agent in the release that runs), `API_CHAT_RELAY_TOKEN`, `API_TURNSTILE_SECRET_KEY` (the real one, never a test key), `API_TURNSTILE_EXPECTED_HOSTNAME`, `API_AI_SERVICE_TOKEN` and `API_AI_CONTROL_TOKEN` (random, at least 32 characters, different). `API_CHAT_RETENTION_DAYS` and `API_TURNSTILE_VERIFY_URL` stay empty for their defaults.
  2. Set the website's: `WEB_CHAT_RELAY_TOKEN` (the same value as `API_CHAT_RELAY_TOKEN`), `WEB_TURNSTILE_SITE_KEY` (the public site key) and `WEB_TRUSTED_PROXY_HOPS=1`.
  3. Set the AI service's paid model, the only one it runs in production: `AI_SERVICE_MODEL=anthropic`, `AI_SERVICE_ALLOW_PAID=true`, `AI_SERVICE_DAILY_CEILING_USD` (at most 0.25) and `ANTHROPIC_API_KEY`. The optional trace export (`AI_SERVICE_LANGSMITH_*`, `API_LANGSMITH_*`) is a later step.
  4. Last, set `COMPOSE_PROFILES=ai-service`.
  5. Start it with the running release's own tags. The record's last line names them; the release commit is not needed, because the checkout is already at the running release. As `deploy`, in the checkout (`<state folder>` and the other placeholders as in the forced command line):

     ```text
     last="$(tail -n 1 <state folder>/releases)"      # api=<sha> web=<sha> mcp-admin=<sha> ai-service=<sha>
     export COMPOSE_FILE=compose.yaml:infra/production/compose.yaml
     export API_IMAGE_TAG=<api sha> WEB_IMAGE_TAG=<web sha> MCP_ADMIN_IMAGE_TAG=<mcp-admin sha> AI_SERVICE_IMAGE_TAG=<ai-service sha>
     docker compose --env-file <production environment file> pull ai-service
     docker compose --env-file <production environment file> up --detach --wait --no-deps api web ai-service
     ```

     The tags must come from the record, never from the environment file: releases never update the tags in it, so `up` without them would recreate the website and the API from whatever tags it still names. The record's last line must name `ai-service=` (Transition, below); without it there is no AI service image to start.

  6. Check: `docker compose ps` shows the API, the website and the AI service healthy, `https://<site>/api/chat/conversation` answers 200 and the Ask page accepts a question that gets an answer. The first questions cost money: ask one yourself and look at the usage the API reports.

  Before step 1 take a copy of the environment file (`cp -p <production environment file> <production environment file>.before-chat`, mode 600, same owner). **If anything in steps 5 or 6 fails** (a partial or wrong setting makes the API refuse to start, an AI service setting makes the service refuse to start), put that copy back and repeat step 5's `up` without `ai-service` for `api web`, and `docker compose stop ai-service`: the chat is off again. A deployment's rollback cannot do this for you, because its previous release reads the same, edited environment file: a settings mistake fails the release and its fallback alike. Until the file is restored, the next release's deployment fails the same way.

  **Switching it off.** At once: empty `WEB_CHAT_RELAY_TOKEN` and `COMPOSE_PROFILES` in the environment file, then recreate the website with the record's tags as in step 5 (`up --detach --wait --no-deps web`) and stop the AI service (`docker compose stop ai-service`): the website's relay answers 503 and the Ask page shows the chat-off state. The API's chat settings stay, which keeps the daily deletion of expired conversations working (`delete-expired` needs them and exits with an error when they are empty): conversations stored while the chat was on are still deleted past their retention. Empty the API's chat settings and recreate the API the same way only when no conversation is stored any more or the retention has passed since the chat was switched off; with them empty the deletion stops, and the API refuses a partial set.

  **Keys.** The provider key `ANTHROPIC_API_KEY` is a secret that lives only in the production environment file on the server (mode 600, owner `deploy`), never in a development checkout, a worktree or any file of the repository; `apps/ai-service/AGENTS.md` and `compose.yaml` forbid it in development files and the secret wrapper's environment, not here.

  **Transition (once).** The deployment script on the server validates its input before it checks the release out, so the release that first carries the new script is deployed by the previous script, which refuses an input with the AI service in it (over 200 characters, an unknown service). The release job therefore sends the input without the AI service's tag until the variable `DEPLOY_AI_SERVICE_INPUT` of the GitHub Environment `production` is `true`. The owner sets it once, after the first release with the new script has been deployed (the server's checkout is then at that release); then the next deployment, or a rerun of the last release's deploy job, records the AI service's tag with the release. Setting it earlier makes every deployment fail at the input check.

  The trace export to LangSmith is optional: when it is switched on, the AI service needs `AI_SERVICE_LANGSMITH_API_URL`, `AI_SERVICE_LANGSMITH_API_KEY`, `AI_SERVICE_LANGSMITH_PROJECT` and optionally `AI_SERVICE_LANGSMITH_ENVIRONMENT`, and the API, which owns the deletion, needs `API_LANGSMITH_API_URL`, `API_LANGSMITH_API_KEY` and `API_LANGSMITH_PROJECT` of the same tracing project. `LANGSMITH_TRACING` and its aliases stay unset: the AI service refuses to start with them, because LangChain's own tracing would send visitor text. The same step then enters the hourly `delete-telemetry` line of `crons.txt`, which deletes the exported traces 30 days after their registration and those a visitor's deletion scheduled at once, in bounded requests; a failed deletion is retried in a later run, and without the API's LangSmith settings the run only reports the pending deletions.

What CI proves before an image is published: `scripts/checks/production-stack.test.mjs` (the composition's policy, rendered from the example settings) and `scripts/checks/production-stack.e2e.mjs` (`pnpm test:production-stack`: the four images built or given, checked for forbidden files and started as this composition with the demo seed, all healthy, only the website and MCP Admin published, on loopback; the AI service unpublished, unreachable from the website, reaching the API but not Postgres and refusing the fictional model when it runs as production; one question asked through the website's relay, the API and the AI service with the fictional model and a person-check stand-in on the project's own network, and answered; then the stack with every chat setting empty, whose chat routes answer 503 and whose Ask page shows the chat-off state; no provider is called and no key exists). The release workflow runs that smoke check on the very images it then publishes, with the complete-stack browser tests, before it pushes anything (`docs/release-workflow.md`, Images).

## Deployment

`scripts/deploy.sh` deploys a verified tag set or rolls back to the previous verified release (`docs/release-workflow.md`, Deployment). It runs from the server's checkout of this repository, as the `deploy` user, and accepts exactly one of:

```text
deploy release=<commit SHA> api=<commit SHA> web=<commit SHA> mcp-admin=<commit SHA> [ai-service=<commit SHA>]
rollback
```

`release` is the release commit (the commit the release workflow ran for); the services name their image tags; the AI service's tag is optional and the release job sends it only once `DEPLOY_AI_SERVICE_INPUT` is `true` (The AI service and the visitor chat, Transition). A line of the record written before the AI service was deployed names three; rolling back to it leaves the AI service out. Anything else (an unknown service, a short or upper-case SHA, a release commit or service named twice or missing, any shell syntax, path or option) is refused before anything runs.

- **The forced command.** The release workflow's key is restricted to the script in the `deploy` user's `~/.ssh/authorized_keys`, so the key cannot open a shell, forward ports or run anything else. The script reads its input from `SSH_ORIGINAL_COMMAND` and ignores arguments. One line, with the server's paths in place of the placeholders:

  ```text
  command="DEPLOY_ENV_FILE=<production environment file> DEPLOY_STATE_DIR=<state folder> <checkout>/infra/scripts/deploy.sh",restrict ssh-ed25519 <public key> deploy@github-actions
  ```

  The script also reads `DEPLOY_BACKUP`, `DEPLOY_REGISTRY`, `DEPLOY_WAIT_TIMEOUT` and `COMPOSE_FILE` from its environment, so an SSH client must not be able to set them: the server's `sshd` keeps `PermitUserEnvironment no` (the default) and accepts no `AcceptEnv` pattern that matches `DEPLOY_*` or `COMPOSE_*`, and the key line has no `environment=` option.

- **The `deploy` user** may run `docker` (member of the `docker` group), owns the production environment file (mode 600), the state folder and the checkout (a deployment fetches and checks out in it). Its forced-command key is used only by the workflow; the owner signs in with their own key.
- **State.** `DEPLOY_STATE_DIR` holds `releases`, the record of verified releases (one tag set per line, newest last), and the `lock` that keeps two deployments from running at once. Both the folder and the files in it belong to `deploy`: a file created there by another user (the owner editing the record as themselves or as root, say) is one `deploy` cannot write. The script checks this before a deployment or a rollback changes anything and stops with "nothing changed" when the folder is not writable, the record is not a readable and writable file or the lock cannot be opened.
- **An unwritable record.** Give the state folder and everything in it back to the `deploy` user (`chown -R deploy: <state folder>`, as root; the folder keeps mode 700), then:
  - after a refusal with "nothing changed": rerun the failed deploy job, or the rollback;
  - after "the release is healthy and is running but is NOT recorded" (the record stopped being writable during the deployment): rerun the failed deploy job, which finds the services already on the release and records it, or append the printed line to `releases` as `deploy`. Until then a rollback, and the fallback of a failed deployment, would start the wrong release, which is why the job fails and no version is published;
  - after a rollback that says the record still names the newer release: do not roll back again (it would go one more release back); remove the printed last line from `releases` as `deploy`.
- **Settings** besides the two above, all optional: `DEPLOY_BACKUP` (the backup script, default `infra/scripts/backup.sh` of the checkout, which reads the same `DEPLOY_ENV_FILE`; without an executable script a release that adds a migration is refused), `DEPLOY_REGISTRY` (default the registry of `production/compose.yaml`), `DEPLOY_WAIT_TIMEOUT` (seconds, default 300) and `COMPOSE_FILE`.
- **The checkout.** A deployment runs with the repository files of the release it deploys. Before anything else it runs `git fetch origin` in the checkout (its only network access besides the image pulls), refuses a release commit that is not on `origin/master` and a checkout with local modifications to tracked files (nothing changed either way), checks the release commit out detached and runs that commit's `infra/scripts/deploy.sh` again, exactly once, with `DEPLOY_RELEASE_CHECKED_OUT` set to the commit; the second run only checks that the checkout is at that commit (it refuses otherwise) and deploys with the release's script, Compose files and backup script. A change to `infra/` or `compose.yaml` therefore reaches the server with the next deployment, which is the next push to `master` that builds an image (a push that builds none deploys nothing); nobody updates the checkout by hand, and no file in it is edited on the server (settings belong in the environment file). The input can only name a commit already on `origin/master`, so the key cannot bring code of its own.
- **Rollback and the checkout.** A rollback leaves the checkout as it is, at the commit of the release being rolled back from: the record of verified releases holds image tags only, and the newer Compose files and script stay compatible with the previous release's images by the same rule that keeps a migration compatible with it (`docs/release-workflow.md`, Migration compatibility rule). A rollback across a change that breaks that rule is the owner's manual step: check out the older commit as `deploy`, then roll back.
- **Images** are public GHCR packages (Server preparation), so the server pulls without a registry login.
- **Rollback**, by the owner: signed in to the server with their own key, as the `deploy` user, `DEPLOY_ENV_FILE=<production environment file> DEPLOY_STATE_DIR=<state folder> <checkout>/infra/scripts/deploy.sh rollback` (the same settings as the forced-command line). It starts the previous verified release without running the migration, waits for health and drops the newest release from the record. A second rollback goes one more release back; images already removed from the server are pulled again from GHCR.
- **GitHub Environment `production`.** Deployment branches limited to `master`; secrets `DEPLOY_SSH_KEY` (the private key of the forced-command line), `DEPLOY_HOST` (the server's host name) and `DEPLOY_KNOWN_HOSTS` (the server's `known_hosts` line, from `ssh-keyscan` checked against the server's own fingerprint). No application secret is stored there.
- **Production smoke check.** After each deployment the workflow runs `scripts/release/production-smoke.mjs` against `https://sebela.dev`. The owner can run it at any time, with a real API key if wanted: `SMOKE_BASE_URL=https://sebela.dev [SMOKE_API_KEY=<key>] node scripts/release/production-smoke.mjs`.

## Backups

`scripts/backup.sh` backs up the production database off the server (`docs/release-workflow.md`, Backups). It takes no arguments and reads the production environment file named by `BACKUP_ENV_FILE`, otherwise `DEPLOY_ENV_FILE` (so `deploy.sh` calls it unchanged before a release that adds a migration).

- **What.** `pg_dump` of `DATABASE_NAME` in the custom format, run in the `postgres` container as `POSTGRES_USER`, without owners, privileges or extensions (restore creates pgvector itself). Uploaded media are not in it: they live in their own Bunny Storage zone, off the server already.
- **Encrypted on the way.** The dump is piped straight into `age --encrypt` to `BACKUP_AGE_RECIPIENT`, the owner's public key. No unencrypted dump touches the disk, and the private key is never needed on the server: it stays offline with the owner.
- **Stored** in the Bunny Storage zone `BACKUP_STORAGE_ZONE` (`sebela-backups`) as `postgres/<UTC time>.dump.age`, through the zone's HTTP storage API (`BACKUP_STORAGE_ENDPOINT`, `BACKUP_STORAGE_PASSWORD`).
- **Retention.** Every backup younger than 14 days stays; of the older ones up to three months (92 days) the newest of each ISO week stays; the rest are removed. Files outside `postgres/` are never touched.
- **Heartbeat.** Only after the upload and the retention succeeded is the Better Stack heartbeat `BACKUP_HEARTBEAT_URL` requested, so a failed or missing backup alerts by its missing ping. Any earlier failure exits non-zero without the ping; a refused ping is reported, and the backup still counts.
- **Nightly** from `crons.txt` at 02:30 UTC, entered once in the hosting panel's cron jobs for the `deploy` user; the output goes to the system log under the tag `sebela-backup`.
- **No secret is printed**: curl reads the addresses and the zone's password from its standard input, and a failed request reports only its HTTP status. Every setting is checked before anything runs.

## Watching production

`scripts/watch.sh` alerts the owner when production fails while it is still up (issue #410). It runs every 5 minutes from `crons.txt` as `deploy`, takes no arguments, and reports each group of conditions to its own Better Stack heartbeat. Its output goes to the system log under the tag `sebela-watch`.

| Group   | Condition                                                                                                                                                                  | Alert when                                                                                                                                |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `app`   | API 5xx, from the API container's request log, without the 503 answers of `/v1/chat/` and the container's health checks                                                    | at least 5 in 5 minutes, or at least 2 % of at least 50 requests in 15 minutes                                                            |
| `app`   | Website 5xx, from the site's nginx access log (`WATCH_NGINX_ACCESS_LOG`, nginx's `combined` format), without `/internal/` and the chat relay's 503 answers of `/api/chat/` | the same                                                                                                                                  |
| `app`   | Unhandled exceptions: the API's `error ...` lines, errors on the website's standard error, the AI service's `ERROR` lines and tracebacks                                   | at least 3 in 15 minutes across the services, or 1 of an error name not seen in the 24 hours before                                       |
| `stack` | Containers: postgres, api, web, mcp-admin, and ai-service when its profile is on                                                                                           | missing, not running or not healthy; or any `RestartCount` increase of the same container ID (a deployment's new containers do not count) |
| `disk`  | Free space on the filesystems of Docker's data and of the state folder                                                                                                     | below 15 % or 5 GiB free (warning); below 5 % (critical); no answer from `df` (unknown)                                                   |

- **De-duplication.** A condition opens a failure only when it holds in 2 runs in a row; critical disk opens at once. The run then requests `<heartbeat>/fail` with fixed condition codes and counts, such as `api_5xx=7/5m` or `disk_low=12%/40G`, and nothing else: never a log line, path, address, key or visitor text. While the failure lasts nothing is sent but a reminder every 6 hours (every hour for critical disk), and a new failure when another condition of the group opens. A run without an open condition pings the heartbeat healthy, which resolves the failure. A new error name and a restart keep their condition for 15 minutes. The chat's own 503 answers (chat off, budget spent, no visitor token) are left to the chat check (#622): the API's request log carries no refusal code, so every 503 of `/v1/chat/` is left out, and the website's of `/api/chat/`.
- **GiB, not GB.** The disk threshold is 5 GiB (5 × 1024³ bytes, about 5.4 GB), because `df -k` counts in KiB; the body reports whole GiB as `G`.
- **State.** `watch-state` in `DEPLOY_STATE_DIR` holds the conditions' runs, the containers' IDs and restart counts, when each error name was last seen, the last deployment's start and end, and the time of the last run; `watch.lock` keeps runs from overlapping. No log text is kept. A line that is not of its form (a name, a hexadecimal ID, numbers) is dropped when the file is read.
- **During a deployment.** While `deploy.sh` holds its lock, the container and 5xx checks are skipped: their conditions keep their state, and the skipped run does not count toward the 2-run rule. The checker reads the lock from `/proc/locks` by the lock file's device and inode and never takes it, so it cannot get in a deployment's way. A deployment's own 503 answers are expected: the start of the last deployment is the lock file's modification time (`deploy.sh` opens it with truncation), its end is the first run that finds the lock free again, and afterwards 5xx lines from its start to 2 minutes after its end are left out. Restarts get no such window: the containers a deployment recreates have new IDs and never count, while a restart of a container it kept, or a crash of the new release after the lock is free, opens a failure. The match in `/proc/locks` assumes the state folder is on a plain local filesystem such as ext4, whose device number `stat` and `/proc/locks` report alike (not, for example, an overlay or network filesystem).
- **Settings.** `DEPLOY_ENV_FILE` and `DEPLOY_STATE_DIR` from the cron line; `WATCH_APP_HEARTBEAT_URL`, `WATCH_STACK_HEARTBEAT_URL`, `WATCH_DISK_HEARTBEAT_URL` and `WATCH_NGINX_ACCESS_LOG` from the production environment file. All are checked before anything runs, and a missing one stops the run with its name. No heartbeat address is printed. If the checker stops running, its heartbeats go missing and alert.
- **Owner's setup.** In Better Stack, the heartbeats `app`, `stack` and `disk` with a 5-minute period and a 10-minute grace period, notifying once. Their addresses and the location of the site's access log go into the production environment file; `deploy` must be able to read that log. Then the checker's line of `crons.txt` as a cron job for `deploy`.
  - **The site's own access log.** The server block the hosting panel generates has a server-level `access_log off;`, so requests reach only the server-wide shared log, in another format and mixed with other sites. An `access_log` line elsewhere in the same block has no effect while that `access_log off;` stays. Replace it with `access_log <site access log> combined;`, check `nginx -t`, reload, and confirm the file grows after a request.
  - **Read access.** Prefer a narrow ACL to adding `deploy` to the `adm` group. An administrator with sudo (`deploy` has none) runs `setfacl -m u:deploy:rx` on the log folder, `setfacl -d -m u:deploy:r` on it so rotated files stay readable, and `setfacl -m u:deploy:r` on the current file.
  - **Cron lines.** Every `<...>` placeholder of a `crons.txt` line must be replaced with its real value. A line pasted with `<checkout>` left in fails silently: the shell reads `<checkout>` as an input redirection, and the job never runs.

## Restore

`scripts/restore.sh` never decrypts. The owner fetches a backup, decrypts it on their own machine with the offline key and brings the decrypted dump back to the server only for the restore: copied to a file only `deploy` can read and deleted right after (Owner's commands over SSH). Every command runs in the owner's `sudo -iu deploy` session with `BACKUP_ENV_FILE=<production environment file>`; below, `restore` stands for `<checkout>/infra/scripts/restore.sh` run there, and `fetch` writes the encrypted backup to standard output so it can be copied to the owner's machine.

```sh
restore list                                         # the backups, oldest first
restore fetch <backup> > <backup>                    # one encrypted backup, to the owner's machine
# on the owner's machine: age --decrypt --identity <owner key> <backup> > <dump>, copy <dump> to the server
restore into <database> --confirm <database> < <dump>  # restore and compare row counts; then delete <dump>
restore drop <database> --confirm <database>         # remove a rehearsal database
```

- **`into`** creates `<database>` for `DATABASE_USER` (an existing one only with `--replace`, which drops it first), creates the `vector` extension, restores the dump in one transaction as that role and prints the row count of every table beside the source's: `--compare <database>`, otherwise `DATABASE_NAME`. Any difference exits non-zero. If a restore with `--replace` fails after the drop, the error says the database is now empty or missing; restore a backup into it again. It refuses `POSTGRES_DB`.
- **Rehearsal** (before the launch and after a change to the scripts): restore the latest backup into a temporary database such as `sebela_restore`, check that the counts are equal, then `drop` it. A restore is rehearsed this way before the launch.
- **Restoring production** means restoring into `DATABASE_NAME` itself with `--replace` after the API, the website and MCP Admin are stopped (`docker compose ... stop api web mcp-admin`), naming a rehearsal database restored from the same backup with `--compare`; then start the release that matches the backup's schema again.
- **`drop`** removes only a rehearsal database: it refuses `DATABASE_NAME` and `POSTGRES_DB`.
- Both `into` and `drop` need the database's name twice, the second time after `--confirm`.

## Clearing the demo content

The production database starts with the fictional demo seed. Before the real content is entered, the owner clears it, as `deploy`:

```sh
BACKUP_ENV_FILE=<production environment file> <checkout>/infra/scripts/clear-demo.sh --confirm <DATABASE_NAME>
```

It refuses a confirmation other than `DATABASE_NAME`, runs `backup.sh` first and stops when the backup fails. Then the API image's `clear-content` command empties every table of the profile, the AI roadmap and the content pages and deletes their stored media files. The migrations, API keys and the audit stay, so the database is empty, migrated and ready for the content; the backup just taken holds the demo content. The website's content cache can still show the demo content for up to `WEB_CONTENT_REVALIDATE_SECONDS` (60 seconds by default), since the clear sends no invalidation notification.

## Server preparation

The owner's one-time steps (issue #236), in order. Each names the setting it fills; the details follow below.

1. **The `deploy` user.** Create it, add it to the `docker` group, give it the production environment file and the state folder (below), and the checkout (step 2). In its `~/.ssh/authorized_keys` put only the forced-command line of Deployment, for a new ed25519 key pair made for the workflow; the private key goes into the GitHub Environment and nowhere else. Check that `sshd` keeps `PermitUserEnvironment no` and accepts no `AcceptEnv` pattern that matches `DEPLOY_*`, `BACKUP_*` or `COMPOSE_*`. The owner signs in with their own key and runs the owner's commands (rollback, restore, clear) as `deploy` with `sudo --user=deploy`.
2. **The checkout and the state folder.** Clone the repository's `master` on the server as `deploy` over HTTPS (the repository is public, so `git fetch` needs no credential), so `deploy` owns the checkout; create `DEPLOY_STATE_DIR`, owned by `deploy`, mode 700. The first deployment moves the checkout to its release commit.
3. **The production environment file**, from `production/.env.example` (below), including the `BACKUP_*` values of steps 6 to 8.
4. **The hosting panel's site and nginx** for `sebela.dev` (below).
5. **Postgres and pgvector.** Start Postgres alone, then as the superuser `CREATE EXTENSION vector` in `DATABASE_NAME` and create the application role (below); then start the stack (First start).
6. **The `sebela-backups` zone.** In Bunny, a Storage Zone `sebela-backups`, separate from the media zone, without a pull zone, so nothing in it is ever served. Its storage endpoint (the https address of its region) goes into `BACKUP_STORAGE_ENDPOINT`, its password into `BACKUP_STORAGE_PASSWORD`.
7. **The `age` key pair**, made by the owner on their own machine with `age-keygen --output <owner key>`. The public key (`age1...`, also printed by `age-keygen -y <owner key>`) goes into `BACKUP_AGE_RECIPIENT`; the private key stays offline with the owner, with a second copy kept offline elsewhere, and is never put on the server. Without it no backup can be restored. The server needs `age` installed (`apt install age`) to encrypt.
8. **Better Stack.** An uptime monitor for `https://sebela.dev` and one for `https://sebela.dev/health`; a heartbeat with a period of one day and a grace period of a few hours, whose address goes into `BACKUP_HEARTBEAT_URL`; and the production checker's three heartbeats `app`, `stack` and `disk`, each with a 5-minute period and a 10-minute grace period, notifying once, whose addresses go into `WATCH_APP_HEARTBEAT_URL`, `WATCH_STACK_HEARTBEAT_URL` and `WATCH_DISK_HEARTBEAT_URL` (Watching production), with the site's access log in `WATCH_NGINX_ACCESS_LOG`. Alerts go by e-mail and to the mobile app.
9. **The nightly backup, the production checker and the daily deletion of expired conversations.** The three active lines of `crons.txt`, with the server's paths in place of the placeholders, as cron jobs in the hosting panel for `deploy`. Run `backup.sh` once by hand and check that the backup appears in the zone and the heartbeat turns green; then rehearse a restore (Restore). Check that the checker's three heartbeats turn green within 5 minutes; its line was added with the checker, so on a server prepared before, enter it as a new job. The deletion line (`chat-maintenance delete-expired`) was added with the AI service's delivery: on a server prepared before, enter it as a new job, and expect it to say "The chat is not configured; nothing was deleted." in the system log (tag `sebela-chat-maintenance`) until the chat is on.
10. **Umami** (Analytics, below).
11. **GHCR packages** (`sebela-api`, `sebela-web`, `sebela-mcp-admin` and `sebela-ai-service`) made public after the first release that publishes each (below). On a server prepared before, `sebela-ai-service` is new: it is created private by the first release that carries it and must be made public before the chat is switched on.
12. **The GitHub Environment `production`** with its three secrets (Deployment) and, once the first release with the new deployment script is deployed, its variable `DEPLOY_AI_SERVICE_INPUT=true` (The AI service and the visitor chat, Transition).

Facts this composition relies on:

- **First start, in order.** (1) The production environment file is in place. (2) `docker compose ... up --detach --wait postgres` initialises the volume. (3) The superuser creates the `vector` extension and the application role (below). (4) `docker compose ... up --detach --wait` runs the migration, which must finish successfully before the API starts, then the API, the website and MCP Admin.
- **Production environment file.** Created from `production/.env.example`, mode 600, owner `deploy`; every `replace-with-...` value replaced. It never enters Git, an image or a log.
- **Database role and pgvector.** `POSTGRES_USER` is the cluster's superuser and only initialises the volume. Once, after the first start of Postgres, the superuser creates the `vector` extension in `DATABASE_NAME` and the application role `DATABASE_USER` that owns that database; the migration and the API connect only as that role.
- **nginx.** The hosting panel's site for `sebela.dev` with its Let's Encrypt certificate takes `nginx/sebela.dev.conf`, with the website's `WEB_PORT` and the certificate paths in place of its placeholders, and includes the CDN edge address file of `scripts/bunny-edge-addresses.sh` (Open points).
- **GHCR packages.** The release workflow creates `sebela-api`, `sebela-web`, `sebela-mcp-admin` and `sebela-ai-service` on their first publish, linked to the repository by their source label. Once for each, the owner sets the package's visibility to public in its package settings, so the server pulls without a registry login and the weekly image scan, which reads the packages without a login too, can read it. A private `sebela-ai-service` makes the pull of step 5 above fail.
- **Analytics.** On the Umami Cloud account, the website is created for `sebela.dev`; its tracker script address (`https://cloud.umami.is/script.js`) goes into `WEB_ANALYTICS_SCRIPT_URL` and its website ID into `WEB_ANALYTICS_WEBSITE_ID`, both public values. They stay empty until the owner turns analytics on.

## CDN caching

The CDN in front of the site keeps public answers briefly and never private or personalised ones. One public rule, `public, max-age=0, s-maxage=60, stale-while-revalidate=60, stale-if-error=86400`: browsers always revalidate, the CDN keeps an answer for a minute, serves it for another minute while it fetches a fresh one, and keeps serving it for a day while the server cannot be reached.

| Answer                                                                                                                                           | `Cache-Control` at the CDN                                                             | Set by                                                        | A content change shows within                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- | ------------------------------------------------------------- | --------------------------------------------------- |
| A page: GET or HEAD, status 200, HTML, no cookie set, not a client navigation (`RSC`, `Next-Router-*` headers, `_rsc` argument), not `/ask`      | the public rule                                                                        | nginx (`nginx/sebela.dev.conf`); the website sends `no-store` | about 2 minutes (about 3 if a notification is lost) |
| `/robots.txt`, `/sitemap.xml`, `/llms.txt` with status 200                                                                                       | the public rule                                                                        | the website                                                   | about 2 minutes                                     |
| The preview cards `/og/...` with status 200                                                                                                      | the public rule                                                                        | the website                                                   | about 2 minutes                                     |
| `/media/<file>`, `/_next/image`                                                                                                                  | `public, max-age=300`; the optimizer `public, max-age=<at least 300>, must-revalidate` | the website                                                   | a new image is a new address                        |
| `/_next/static/...`                                                                                                                              | `public, max-age=31536000, immutable`                                                  | the website                                                   | a new deployment's new file names                   |
| `/ask`, every 404 and 5xx, redirects, the fallback preview card, `/health`, `/cv/pdf`                                                            | `no-store` (the website's own header, passed through)                                  | the website                                                   | at once                                             |
| A client navigation (`RSC`, `Next-Router-*` headers or an `_rsc` argument), whatever its status, also Next's 307 to the `_rsc` address           | `no-store`                                                                             | nginx, over the website's value                               | at once                                             |
| An answer nginx makes itself (`/internal/*` 404, 429, 502 or 504 while the website is down), and any answer without a `Cache-Control` of its own | `no-store`, so the CDN serves its stale copy instead                                   | nginx                                                         | at once                                             |

Why nginx and not the website sets the page rule, and the details of each row: `apps/web/AGENTS.md`, Caching and invalidation. nginx fails closed: a navigation is `no-store` whatever its status, because Next answers one without a matching `_rsc` value with a 307 that has no `Cache-Control` under the page's own cache key, so the query string in the key is not enough; and any answer without a `Cache-Control` of its own is `no-store`. The production stack smoke check (`pnpm test:production-stack`) runs this nginx configuration in front of the built website and checks the page, navigation, 404, Ask, POST, internal-route and 502 rows.

**Pages that render something per visitor.** nginx shares every 200 HTML page outside `/ask`, even when the website marks it `private`. A page that will render anything per visitor (a per-request CSP nonce, the homepage chat of phase 07) must be excluded in `nginx/sebela.dev.conf`, next to `/ask`, before it ships.

**How fast a change shows, and invalidation today.** A content write clears the website's in-process content cache through the API's signed notification within ten seconds, or after `WEB_CONTENT_REVALIDATE_SECONDS` (60 by default) if the notification is lost. The CDN's copy then expires within its minute and is replaced within at most one more: about 2 minutes, about 3 without a notification. There is no CDN purge and no Next revalidation; the CDN's copies simply expire. **Urgent takedown:** with `stale-if-error=86400` the CDN may serve a removed page for up to a day while the server cannot be reached, and nothing purges it automatically; to remove content fast, change it through the API and then purge its address (or the whole site) at the CDN by hand.

**robots.txt and llms.txt.** Before this rule the website sent them without `Cache-Control`, so the CDN kept them for its default of 30 days. The rule, and one purge of the two files at the CDN, must be live before indexing is switched on (`WEB_INDEXING`), or crawlers keep reading the robots.txt of the closed site.

Owner checklist, once after the release that brings the rule. **The order matters:** the CDN settings come first and are verified before nginx changes. While the CDN ignores the query string, a client navigation (`/experience?_rsc=...`) falls onto the page's cache key, and once nginx marks pages public the CDN would serve that page's cached HTML to client navigations, which breaks them.

1. **The CDN settings**, in the CDN settings of the site:
   - honour the origin's `Cache-Control` (no forced cache time that overrides it, no "cache everything"), so an answer without the public rule is not kept;
   - pass the origin's `Cache-Control` to browsers unchanged (no browser cache time set at the CDN that replaces it);
   - serve stale content on an origin error or timeout (`stale-if-error`), and keep `stale-while-revalidate` if it is offered;
   - keep the query string in the cache key for every path: `/_next/image` needs `url`, `w` and `q`, and a navigation's `_rsc` argument must never fall onto the page's cached copy; do not strip or sort away the query;
   - honour `Vary` for `Accept-Encoding`;
   - do not cache answers with `Set-Cookie` (none of the cached answers sets one);
   - purge `/robots.txt` and `/llms.txt` once.
2. **Verify the CDN settings** before going on. The query string must be in the key: two different unique values are each a miss, and a repeat of one is a hit (the CDN's own cache-status header shows hit or miss):

   ```sh
   probe=$(date +%s)
   curl -sI "https://sebela.dev/llms.txt?probe=$probe-a" | grep -i cache  # a miss
   curl -sI "https://sebela.dev/llms.txt?probe=$probe-b" | grep -i cache  # a miss
   curl -sI "https://sebela.dev/llms.txt?probe=$probe-b" | grep -i cache  # a hit
   ```

   Browsers must see the origin's `Cache-Control`: `curl -sI https://sebela.dev/llms.txt` shows exactly the public rule above. Another value (such as a bare `public, max-age=...` with a different time, or one without `s-maxage`) is the CDN's rewritten value, and the browser-facing setting still overrides the origin.

3. **nginx.** Check first that the live `location /` of the site, which the hosting panel manages outside this repository, has no `add_header` of its own: nginx drops every inherited server-level `add_header` in a location that has one, and with `proxy_hide_header Cache-Control` every proxied answer would then leave without `Cache-Control` and without the security headers. `nginx -T` prints the live configuration; read the site's `location /` block in it, and move any `add_header` there into the server block. Then copy the http-context part (the four `map` blocks) and the server block's `add_header Cache-Control` and the location's `proxy_hide_header Cache-Control` of `nginx/sebela.dev.conf` into the live site, run `nginx -t` and reload nginx.
4. **Checks after the deployment.** Each command shows the row's `cache-control`; the CDN's own cache-status header shows a hit on the second request of a public row and never on a `no-store` one. The two navigation lines carry a unique query value because the CDN varies its key only on `Accept-Encoding`: without it, it could answer the `RSC` request from its cached `/experience` page with the public rule, and a correct setup would look broken.

   ```sh
   curl -sI https://sebela.dev/ | grep -i cache-control                       # the public rule
   curl -sI https://sebela.dev/experience | grep -i cache-control             # the public rule
   curl -sI -H 'RSC: 1' "https://sebela.dev/experience?probe=$(date +%s)" | grep -iE '^HTTP|cache-control' # 307, no-store
   curl -sI "https://sebela.dev/experience?_rsc=$(date +%s)" | grep -i cache-control # no-store
   curl -sI https://sebela.dev/no-such-page | grep -i cache-control           # no-store (404)
   curl -sI https://sebela.dev/ask | grep -i cache-control                    # no-store
   curl -sI https://sebela.dev/robots.txt | grep -i cache-control             # the public rule
   curl -sI https://sebela.dev/llms.txt | grep -i cache-control               # the public rule
   curl -sI https://sebela.dev/sitemap.xml | grep -i cache-control            # the public rule
   curl -sI https://sebela.dev/og/home | grep -i cache-control                # the public rule
   curl -sI https://sebela.dev/health | grep -i cache-control                 # no-store
   curl -sI https://sebela.dev/cv/pdf | grep -i cache-control                 # no-store (the file or a redirect)
   curl -sI https://sebela.dev/internal/invalidation | grep -iE '^HTTP|cache-control' # 404, no-store
   ```

   For `/media/<file>` and `/_next/image`, take an image address from a page's source; both answer `public, max-age=...`.

## Open points for the server preparation

### The visitor's address behind Bunny CDN

Decided: Bunny sends the visitor's address in `X-Real-IP`, and the site's server block trusts it only from Bunny's edge addresses (`real_ip_header X-Real-IP` and the included `set_real_ip_from` list, `nginx/sebela.dev.conf`), so the request budget counts per visitor. `scripts/bunny-edge-addresses.sh` writes that list from Bunny's published IPv4 and IPv6 edge lists to `/etc/nginx/bunny-edge-addresses.conf`, keeps only bare addresses, refuses a short or failed answer and restores the previous file when `nginx -t` rejects the new one; it reloads nginx only after the test passes. The owner installs it once as root and runs it daily from root's crontab:

```sh
install -m 755 <checkout>/infra/scripts/bunny-edge-addresses.sh /usr/local/sbin/bunny-edge-addresses
15 4 * * * /usr/local/sbin/bunny-edge-addresses 2>&1 | logger --tag bunny-edge
```

### Owner's commands over SSH

Decided: no passwordless sudo rule. Agents run as the same account the owner signs in with, so a rule that let it run `restore.sh` as `deploy` without a password would let agents do so too. The owner runs the owner's commands (rollback, restore, clear) interactively with `sudo -iu deploy` and their own password. For a restore, the owner copies the encrypted backup to their machine with `restore fetch`, decrypts it there, copies the decrypted dump to a file only `deploy` can read on the server, restores it with `restore into … < <dump>` in that session and deletes the file at once.

### MCP Admin over the SSH tunnel

Decided: MCP Admin is published on the host's loopback interface only (`MCP_ADMIN_HOST`, `MCP_ADMIN_PORT`, Addresses above) and reached through an SSH tunnel to that port; nginx never proxies to it.
