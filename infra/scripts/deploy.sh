#!/usr/bin/env bash
# Deployment of a verified release on the production server (docs/release-workflow.md,
# "Deployment"; infra/README.md, "Deployment"). Run only as the forced command of the `deploy`
# user's SSH key, or by the owner on the server. The only input is one of:
#
#   deploy release=<commit> api=<commit> web=<commit> mcp-admin=<commit> [ai-service=<commit>]
#             [mcp-public=<commit>]
#             the release commit and the verified tag set of the release job; the AI service's and
#             the public MCP server's tags are left out by the release job until the owner enables
#             them (docs/release-workflow.md, "Repository files"), because a server whose script
#             predates one refuses that input
#   rollback  back to the previous verified release
#
# As the forced command the input is SSH_ORIGINAL_COMMAND and arguments are ignored; otherwise it
# is the arguments. The release commit and every service are named exactly once, each with a full
# 40-character commit SHA. Any other input is refused before anything runs, so the key can do
# nothing but deploy or roll back.
#
# A deployment first brings this checkout to the release commit, so the script, the Compose files
# and the backup script of the release are the ones that run: it fetches origin, refuses a commit
# that is not on origin/master and a checkout with local modifications (nothing changed either
# way), checks the commit out detached and runs the checked-out deploy.sh again, once, with
# DEPLOY_RELEASE_CHECKED_OUT set to the commit; that run checks the checkout is at the commit and
# goes on. A rollback leaves the checkout as it is.
#
# The AI service is part of the tag set but runs only when the production environment file switches
# the visitor chat on: its Compose profile `ai-service` is then active (COMPOSE_PROFILES,
# infra/README.md, "The AI service and the visitor chat"). Then it is pulled, started with the
# others, waited for like the others and rolled back with them; otherwise it is neither pulled nor
# started, and the chat stays off. The public MCP server is the same kind of optional service, on
# its own switch: its Compose profile `mcp-public` (infra/README.md, "The public MCP server").
# Then it is pulled, started with the others, waited for like the others and rolled back with
# them, on its own image tag and independently of the chat's website and API settings; otherwise
# it is neither pulled nor started.
#
# A deployment pulls the images, backs up first when the release adds a migration (DEPLOY_BACKUP,
# which reads the same DEPLOY_ENV_FILE; without an executable backup script such a release is
# refused), runs the one-off migration,
# recreates the changed services and waits for them to be healthy. When the migration or the
# health check fails it starts the previous release again and exits non-zero. A healthy release is
# appended to the record of verified releases, and local images of releases older than the
# previous one are removed.
#
# Before any of that, and before a rollback starts anything, the script checks that the current
# user can keep the state: the state folder writable, the record a readable and writable file when
# it exists, the lock openable. Otherwise it stops with nothing changed. Should the record still
# not take the change after a healthy start, the release keeps running (it is not rolled back for
# a bookkeeping fault), no image is removed, and the script says what is running, which line the
# record lacks or still holds, and exits non-zero, so the job fails and publishes no version until
# the record is right.
#
# Once it holds the lock, the script leaves the last outcome in the state folder's `deploy-outcome`
# for the production checker (infra/scripts/watch.sh, `stack`): one word and the UTC time, nothing
# else, written as the current user (`deploy`) when the script exits. `deployed` is a healthy
# deployment that is recorded; `fallback` a failed deployment after which the previous release is
# running again; `rollback` a rollback whose previous release is running and recorded; `failed`
# anything else (refused after the lock, nothing to fall back to, unhealthy again, or a release
# that cannot be recorded). Writing it needs no network, and a failure to write it is reported but
# never changes the exit status. A run refused before the lock, by its input, its settings, the
# state check or another running deployment, leaves the file as it was.
#
# Settings, from the environment (the forced command sets the first two):
#   DEPLOY_ENV_FILE      the production environment file (infra/production/.env.example)
#   DEPLOY_STATE_DIR     where the record of verified releases (`releases`), the lock and the last
#                        outcome (`deploy-outcome`) live
#   DEPLOY_BACKUP        the backup script; default infra/scripts/backup.sh beside this script
#   DEPLOY_REGISTRY      the image registry; default the one of infra/production/compose.yaml
#   DEPLOY_WAIT_TIMEOUT  seconds to wait for healthy services; default 300
#   COMPOSE_FILE         the Compose files; default compose.yaml and infra/production/compose.yaml
#                        of this checkout

set -euo pipefail
set -f

# --- The public log ----------------------------------------------------------------------------

# The output of a deployment is the public log of the release job, and the programs this script
# runs (git, Compose, the backup script, bash itself) name absolute paths in their errors. Both
# streams therefore pass through a filter that replaces every absolute path with `<path>`, the rule
# of scripts/release/deployment.mjs `public-log`, which the release job applies again: a slash that
# starts a word, or follows a short option (`-f/x`) or `file://`, followed by a name, up to a space,
# a quote, a bracket or one of `<>|;,:`. It then replaces the backup object names backup.sh prints
# (`<UTC time>.dump.age`, BACKUP_NAME_PATTERN in backup-common.sh) with `<backup>`. The filter runs
# line by line where sed can (`-u`).
#
# It is set up once, here, before the lock is opened, so no filter ever holds the lock's
# descriptor. The release's script that checkout_release re-executes inherits the filtered streams
# through exec and sets up none of its own (DEPLOY_PUBLIC_LOG): a filter forked there would
# inherit fd 9, the first run's lock, and could still hold it when that script takes the lock
# again. A script re-executed by an older one, which sets no DEPLOY_PUBLIC_LOG, closes the
# inherited lock first, before it forks a filter; it opens the lock again below, as it always has.
if [[ "${DEPLOY_PUBLIC_LOG:-}" != filtered ]]; then
  exec 9>&-
  public_log_sed=(sed -E)
  if sed -u -E 's/x/x/' </dev/null >/dev/null 2>&1; then public_log_sed=(sed -u -E); fi
  public_log() {
    "${public_log_sed[@]}" \
      -e "s#file://(/[^[:space:]'\"\`<>|;,(){}]*)#file://<path>#g" \
      -e "s#(^|[[:space:]])(-[[:alpha:]])/[[:alnum:]_.@+-][^][[:space:]'\"\`<>|;,:(){}]*#\\1\\2<path>#g" \
      -e "s#(^|[^[:alnum:]_./~\\\\-])/[[:alnum:]_.@+-][^][[:space:]'\"\`<>|;,:(){}]*#\\1<path>#g" \
      -e "s#(^|[^[:alnum:]])[0-9]{8}T[0-9]{6}Z\\.dump\\.age#\\1<backup>#g"
  }
  exec 2> >(public_log >&2)
  exec > >(public_log)
  export DEPLOY_PUBLIC_LOG=filtered
fi

SERVICES=(api web mcp-admin ai-service mcp-public)
# Services that run only when the production environment file activates their Compose profile, and
# that a record line may lack (a release that predates them).
OPTIONAL_SERVICES=(ai-service mcp-public)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CHECKOUT="$(cd "$SCRIPT_DIR/../.." && pwd)"
MIGRATIONS_DIR=/app/packages/db/migrations
USAGE="usage: deploy release=<commit> api=<commit> web=<commit> mcp-admin=<commit> [ai-service=<commit>] [mcp-public=<commit>] | rollback"

say() { printf 'deploy: %s\n' "$*" >&2; }
fail() {
  say "$*"
  exit 1
}

# --- Input -------------------------------------------------------------------------------------

if [[ -n "${SSH_ORIGINAL_COMMAND+set}" ]]; then
  input="$SSH_ORIGINAL_COMMAND"
else
  input="$*"
fi

# Only lower-case letters, digits, '=', '-' and single spaces: no shell syntax, paths or options
# can get through, whatever reads the words later.
if ((${#input} > 320)) || [[ ! "$input" =~ ^[a-z0-9=-]+( [a-z0-9=-]+)*$ ]]; then
  fail "$USAGE"
fi
read -r -a words <<<"$input"

# parse_set <array name> <word>...: a tag set, api, web and mcp-admin once each with a commit SHA,
# and the AI service and the public MCP server once or not at all. Without one (a line of the
# record written before that service was deployed, or the input of the transition release, which
# the previous script's limits allow) the release has no image of it, and starting the release
# leaves that service out.
parse_set() {
  local -n into="$1"
  shift
  into=()
  local word service known optional
  for word in "$@"; do
    [[ "$word" =~ ^([a-z-]+)=([0-9a-f]{40})$ ]] || fail "not a service with a commit SHA: $word"
    service="${BASH_REMATCH[1]}"
    known=no
    for name in "${SERVICES[@]}"; do [[ "$name" == "$service" ]] && known=yes; done
    [[ "$known" == yes ]] || fail "unknown service: $service"
    [[ -z "${into[$service]:-}" ]] || fail "service named twice: $service"
    into[$service]="${BASH_REMATCH[2]}"
  done
  for service in "${SERVICES[@]}"; do
    optional=no
    for name in "${OPTIONAL_SERVICES[@]}"; do [[ "$name" == "$service" ]] && optional=yes; done
    [[ -n "${into[$service]:-}" || "$optional" == yes ]] || fail "missing service: $service"
  done
}

# describe_set <array name>: the canonical record line of a tag set.
describe_set() {
  local -n tags="$1"
  local service line=""
  for service in "${SERVICES[@]}"; do
    [[ -z "${tags[$service]:-}" ]] || line+="${line:+ }$service=${tags[$service]}"
  done
  printf '%s' "$line"
}

declare -A target=()
release=""
command="${words[0]}"
case "$command" in
  deploy)
    service_words=()
    for word in "${words[@]:1}"; do
      if [[ "$word" == release=* ]]; then
        [[ -z "$release" ]] || fail "release commit named twice"
        [[ "$word" =~ ^release=([0-9a-f]{40})$ ]] || fail "not a release commit SHA: $word"
        release="${BASH_REMATCH[1]}"
      else
        service_words+=("$word")
      fi
    done
    [[ -n "$release" ]] || fail "missing release commit: $USAGE"
    parse_set target "${service_words[@]}"
    ;;
  rollback)
    ((${#words[@]} == 1)) || fail "$USAGE"
    ;;
  *)
    fail "$USAGE"
    ;;
esac

# --- Settings ----------------------------------------------------------------------------------

[[ -n "${DEPLOY_ENV_FILE:-}" ]] || fail "set DEPLOY_ENV_FILE to the production environment file"
[[ -n "${DEPLOY_STATE_DIR:-}" ]] || fail "set DEPLOY_STATE_DIR to the deployment state folder"
[[ -f "$DEPLOY_ENV_FILE" ]] || fail "DEPLOY_ENV_FILE does not name a file"
[[ -d "$DEPLOY_STATE_DIR" ]] || fail "DEPLOY_STATE_DIR does not name a folder"
REGISTRY="${DEPLOY_REGISTRY:-ghcr.io/sebelapetr}"
BACKUP="${DEPLOY_BACKUP:-$SCRIPT_DIR/backup.sh}"
WAIT_TIMEOUT="${DEPLOY_WAIT_TIMEOUT:-300}"
[[ "$WAIT_TIMEOUT" =~ ^[0-9]+$ ]] || fail "DEPLOY_WAIT_TIMEOUT is not a number of seconds"
export COMPOSE_FILE="${COMPOSE_FILE:-$CHECKOUT/compose.yaml:$CHECKOUT/infra/production/compose.yaml}"
RELEASES="$DEPLOY_STATE_DIR/releases"
LOCK="$DEPLOY_STATE_DIR/lock"
OUTCOME="$DEPLOY_STATE_DIR/deploy-outcome"

# --- The state ---------------------------------------------------------------------------------

# Checked before anything changes: a rollback and the fallback of a failed deployment start what
# the record names, so a release that cannot be recorded must not be started. The messages name
# the user and never a path: the output of a deployment is a public log.
WHOAMI="$(id -un 2>/dev/null)" || WHOAMI="the current user"
[[ -w "$DEPLOY_STATE_DIR" && -x "$DEPLOY_STATE_DIR" ]] ||
  fail "the state folder is not writable by $WHOAMI; nothing changed"
if [[ -e "$RELEASES" || -L "$RELEASES" ]]; then
  [[ -f "$RELEASES" ]] || fail "the record of verified releases is not a file; nothing changed"
  [[ -r "$RELEASES" && -w "$RELEASES" ]] ||
    fail "the record of verified releases is not writable by $WHOAMI; nothing changed"
fi
[[ ! -e "$LOCK" || (-f "$LOCK" && -w "$LOCK") ]] ||
  fail "the lock of the state folder cannot be opened by $WHOAMI; nothing changed"
{ exec 9>"$LOCK"; } 2>/dev/null ||
  fail "the lock of the state folder cannot be opened by $WHOAMI; nothing changed"
flock --nonblock 9 || fail "another deployment is running; nothing changed"

# --- The outcome -------------------------------------------------------------------------------

# Set to deployed, fallback or rollback just before the script exits after one; anything else is
# failed. The file is written whole beside its place and moved there, so the checker never reads
# half of it and a link at its place is replaced, not written through; a folder at its place is
# refused (`mv -T`), never moved into. The exec of the release's script below replaces this
# process without running the trap: that script writes the outcome.
outcome=failed
record_outcome() {
  local temporary
  temporary="$(mktemp "$OUTCOME.XXXXXX" 2>/dev/null)" &&
    printf '%s %s\n' "$outcome" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" >"$temporary" 2>/dev/null &&
    mv -fT "$temporary" "$OUTCOME" 2>/dev/null && return 0
  [[ -z "${temporary:-}" ]] || rm -f "$temporary" 2>/dev/null || true
  say "$WHOAMI could not write the outcome of the deployment ($outcome) to the state folder;" \
    "the production checker does not see it"
  return 1
}
finish() {
  local status=$?
  record_outcome || true
  exit "$status"
}
trap finish EXIT

# --- The checkout ------------------------------------------------------------------------------

checkout_git() { git -C "$CHECKOUT" "$@"; }

# Brings the checkout to the release commit and runs the release's deploy.sh in place of this one.
# Only a commit on origin/master is checked out, so the input cannot choose code of its own. The
# function is read whole before it runs, and exec replaces this process, so nothing of this file is
# read after the checkout changed it. The re-executed script opens the lock again, which closes
# this one's.
checkout_release() {
  if [[ -n "${DEPLOY_RELEASE_CHECKED_OUT:-}" ]]; then
    [[ "$DEPLOY_RELEASE_CHECKED_OUT" == "$release" &&
      "$(checkout_git rev-parse HEAD 2>/dev/null)" == "$release" ]] ||
      fail "the checkout is not at the release commit $release; nothing changed"
    return 0
  fi
  checkout_git fetch --quiet origin || fail "cannot fetch origin; nothing changed"
  checkout_git merge-base --is-ancestor "$release" refs/remotes/origin/master 2>/dev/null ||
    fail "the release commit $release is not on origin/master; nothing changed"
  local changes
  changes="$(checkout_git status --porcelain --untracked-files=no)" ||
    fail "cannot read the state of the checkout; nothing changed"
  [[ -z "$changes" ]] || fail "the checkout has local modifications; nothing changed"
  checkout_git -c advice.detachedHead=false checkout --quiet --detach "$release" ||
    fail "cannot check out the release commit $release; nothing changed"
  say "the checkout is at the release commit $release"
  DEPLOY_RELEASE_CHECKED_OUT="$release" exec bash "$CHECKOUT/infra/scripts/deploy.sh" "$@"
}

[[ "$command" != deploy ]] || checkout_release "$@"

# --- Steps -------------------------------------------------------------------------------------

compose() { docker compose --env-file "$DEPLOY_ENV_FILE" "$@"; }

# use_set <array name>: the tags Compose interpolates into infra/production/compose.yaml.
use_set() {
  local -n tags="$1"
  export API_IMAGE_TAG="${tags[api]}" WEB_IMAGE_TAG="${tags[web]}"
  export MCP_ADMIN_IMAGE_TAG="${tags[mcp-admin]}" AI_SERVICE_IMAGE_TAG="${tags[ai-service]:-}"
  export MCP_PUBLIC_IMAGE_TAG="${tags[mcp-public]:-}"
}

# service_enabled <service>: whether the production environment file switches an optional service
# on: the services Compose lists include it only when its profile (named like the service) is
# active there. Status 0 when it is, 1 when it is not and 2 when Compose cannot say.
service_enabled() {
  local listed
  listed="$(compose config --services)" || return 2
  grep -qx "$1" <<<"$listed"
}

# Starts the long-running services of the exported tag set and waits until they are healthy. They
# are named, with --no-deps, so `up` never starts the one-off migration: a deployment runs it
# exactly once, before this, and a rollback never runs it. An optional service (the AI service, the
# public MCP server) is named only when the environment file switches it on, and then it has to
# become healthy too. A release of the record that predates it has no image of it: that service is
# stopped instead of started.
start() {
  local -a names=(postgres api web mcp-admin)
  local enabled service tag
  for service in "${OPTIONAL_SERVICES[@]}"; do
    enabled=0
    service_enabled "$service" || enabled=$?
    ((enabled <= 1)) || return 1
    ((enabled == 0)) || continue
    case "$service" in
      ai-service) tag="${AI_SERVICE_IMAGE_TAG:-}" ;;
      mcp-public) tag="${MCP_PUBLIC_IMAGE_TAG:-}" ;;
    esac
    if [[ -n "$tag" ]]; then
      names+=("$service")
    else
      say "this release has no $service image: stopping $service"
      compose stop "$service" || say "could not stop $service"
    fi
  done
  compose up --detach --wait --wait-timeout "$WAIT_TIMEOUT" --no-deps "${names[@]}"
}

# recorded <n>: the n-th last verified release (1 is the current one); empty when there is none.
recorded() {
  [[ -f "$RELEASES" ]] || return 0
  local count
  count="$(grep -c . "$RELEASES" || true)"
  ((count >= $1)) || return 0
  grep . "$RELEASES" | tail -n "$1" | head -n 1
}

# load_set <array name> <record line>: a recorded line, validated like the input.
load_set() {
  local -a recorded_words
  read -r -a recorded_words <<<"$2"
  parse_set "$1" "${recorded_words[@]}"
}

# The migration files in an API image, one per line; fails when the image cannot be read.
migrations() {
  docker run --rm --pull never --network none --entrypoint ls "$REGISTRY/sebela-api:$1" \
    "$MIGRATIONS_DIR"
}

# Whether the target release adds a migration the current release does not have. Without a current
# release, or when its migrations cannot be read, it counts as adding one.
adds_migration() {
  local new_list current_list file
  new_list="$(migrations "${target[api]}")" ||
    fail "cannot read the migrations of the new API image; nothing changed"
  [[ -n "$current_line" ]] || return 0
  current_list="$(migrations "${current[api]}" 2>/dev/null)" || return 0
  while IFS= read -r file; do
    [[ -z "$file" ]] && continue
    grep -qxF -- "$file" <<<"$current_list" || return 0
  done <<<"$new_list"
  return 1
}

# Removes local images of the services whose tag is in neither of the last two releases.
prune() {
  local keep service repository reference tag
  keep=" $(tail -n 2 "$RELEASES" | tr '\n' ' ') "
  for service in "${SERVICES[@]}"; do
    repository="$REGISTRY/sebela-$service"
    while IFS= read -r reference; do
      tag="${reference##*:}"
      if [[ -z "$reference" || "$tag" == "<none>" || "$keep" == *" $service=$tag "* ]]; then
        continue
      fi
      docker image rm "$reference" >/dev/null || say "could not remove $reference"
    done < <(docker image ls --format '{{.Repository}}:{{.Tag}}' "$repository" || true)
  done
}

current_line="$(recorded 1)"
declare -A current=()
[[ -z "$current_line" ]] || load_set current "$current_line"

if [[ "$command" == rollback ]]; then
  previous_line="$(recorded 2)"
  [[ -n "$previous_line" ]] || fail "there is no previous release to roll back to"
  load_set target "$previous_line"
  say "rolling back from $current_line to $previous_line"
  use_set target
  if start; then
    if ! { grep . "$RELEASES" | head -n -1 >"$RELEASES.new" && mv "$RELEASES.new" "$RELEASES"; } \
      2>/dev/null; then
      say "the previous release is running, but the record still names the newer release as the" \
        "current one: $WHOAMI could not rewrite the record of verified releases"
      say "do not roll back again; make the state folder and the record writable for $WHOAMI," \
        "then remove this last line from the record:"
      say "  $current_line"
      exit 1
    fi
    say "the previous release is running: $previous_line"
    prune
    outcome=rollback
    exit 0
  fi
  use_set current
  if start; then
    fail "the previous release did not become healthy; the current release is running again: $current_line"
  fi
  fail "the previous release did not become healthy, and neither did the current release: $current_line"
fi

target_line="$(describe_set target)"
say "deploying $target_line"
use_set target
compose pull --policy missing || fail "pulling the images failed; nothing changed"

if adds_migration; then
  [[ -x "$BACKUP" ]] ||
    fail "the release adds a new migration and there is no executable backup script (DEPLOY_BACKUP);" \
      "refusing to migrate without a backup; nothing changed"
  say "the release adds a new migration: backing up first"
  "$BACKUP" || fail "the backup failed; nothing changed"
fi

if compose run --rm --no-TTY migrate && start; then
  # The services are healthy on the new release and the migration is applied: starting the
  # previous release again would add an interruption and repair nothing, so a record that cannot
  # be written is reported and left to the owner, and the images stay for whatever comes next.
  if [[ "$target_line" != "$current_line" ]] &&
    ! { printf '%s\n' "$target_line" >>"$RELEASES"; } 2>/dev/null; then
    say "the release is healthy and is running but is NOT recorded: $WHOAMI could not write the" \
      "record of verified releases"
    say "until it is recorded, a rollback and the fallback of a failed deployment start the" \
      "wrong release"
    say "make the record writable for $WHOAMI, then run this deployment again or append this" \
      "line to the record:"
    say "  $target_line"
    exit 1
  fi
  say "healthy: $target_line"
  prune
  outcome=deployed
  exit 0
fi

[[ -n "$current_line" ]] ||
  fail "the release did not become healthy, and there is no previous release to return to"
say "the release did not become healthy; starting the previous release: $current_line"
use_set current
if start; then
  outcome=fallback
  fail "the release failed; the previous release is running again: $current_line"
fi
fail "the release failed, and the previous release did not become healthy either: $current_line"
