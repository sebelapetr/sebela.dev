#!/usr/bin/env bash
# The production checker (infra/README.md, "Watching production"). Run every 5 minutes from
# infra/crons.txt as `deploy`; it takes no arguments (`rehearse <group>` is the owner's rehearsal of
# an alert, below). It looks at the running stack and reports each group of conditions to its own
# Better Stack heartbeat:
#
#   app    the API's and the website's 5xx rate, and unhandled exceptions
#   stack  the containers' health and restarts, and the outcome of the last deployment
#   disk   free space on the filesystems of Docker's data and of the state folder
#   chat   the chat's model spend, its failed turns and its refused turns
#
# Thresholds:
#   5xx         at least 5 in 5 minutes, or at least 2 % of at least 50 requests in 15 minutes.
#               The API's request log gives the API's, leaving out the 503 answers of /v1/chat/
#               (the chat is off or its budget is spent; the log carries no refusal code) and the
#               container's health checks. The site's nginx access log (WATCH_NGINX_ACCESS_LOG, in
#               nginx's `combined` format) gives the website's, leaving out the closed /internal/
#               and the chat relay's 503 answers of /api/chat/. The chat check (#622) counts those.
#   exceptions  at least 3 in 15 minutes across the services, or 1 of an error name not seen in
#               the 24 hours before: the API's `error ...` lines, errors on the website's standard
#               error, the AI service's `ERROR` lines and tracebacks (one error with its traceback,
#               or a chain of tracebacks, counts once). A new name keeps its condition 15 minutes.
#   containers  postgres, api, web, mcp-admin, and ai-service and mcp-public when their profiles
#               are on: missing, not running or not healthy; or a higher RestartCount of the same container ID (a
#               container recreated by a deployment has a new ID), which keeps its condition 15
#               minutes
#   deployment  the last outcome deploy.sh left in `deploy-outcome` in the state folder is
#               failed, fallback (the previous release is running again) or rollback; it holds
#               until the next deployed one. Without the file there is nothing to report; a file
#               not of its form keeps the conditions' state.
#   disk        below 15 % or 5 GiB (5 x 1024^3 bytes) free is low; below 5 % is critical; no
#               answer from df is unknown
#   chat        from `chat-maintenance report` in the API container (counts only) and the API's
#               request log of the last 60 minutes, read every 15 minutes; the runs in between
#               reuse the last result from the state file. Today's committed spend at 60 % of the
#               binding daily limit (the lower of the API's limit and AI_SERVICE_DAILY_CEILING_USD
#               when the environment file sets it as a plain amount such as 0.25 or .25), or the month's at 50 % of the monthly limit; at
#               least 3 failed or interrupted turns that are at least 25 % of the turns finished in
#               60 minutes (answers and context compactions alike); any 503 answer of /v1/chat/ (with the chat on, only
#               chat_budget_exhausted answers 503 there; the log carries no code), or more than 30
#               403 or 429 answers of /v1/chat/ in 60 minutes. A report that fails or is not of its
#               form is chat_report_failed. With the chat off the report says it is not configured,
#               and the group only pings healthy.
#
# A condition opens a failure only when it holds in 2 runs in a row (for the chat, 2 reports in a
# row: a reused result does not count); critical disk and the last deployment's outcome open at
# once.
# A run then requests <heartbeat>/fail with a body of fixed condition codes and counts only, for
# example `api_5xx=7/5m`: never a log line, path, address, key or visitor text. While a failure
# lasts nothing is sent, except a reminder every 6 hours (every hour for critical disk) and a new
# failure when another condition of the group opens; a run with no open condition pings the
# heartbeat healthy, which resolves the failure. A failure the heartbeat did not take is sent again
# by the next run, and the run exits non-zero.
#
# While deploy.sh holds its lock (seen in /proc/locks, never taken), the container and 5xx checks
# and the chat report are skipped (the deployment's outcome is still read; the chat reuses its last
# result, and a report that fell due during it runs in the first run after it): their conditions keep their state, and a
# skipped run does not count toward the 2-run rule. After it, 5xx lines from the deployment's start
# to 2 minutes after its end are left out; a restart of a container it kept still counts. The state, the conditions' runs, the containers'
# restart counts, the times error names were last seen, the last deployment and the last chat
# report's time and failing results, is the file
# `watch-state` in the state folder; `watch.lock` keeps runs from overlapping.
#
# Settings: DEPLOY_ENV_FILE (the production environment file) and DEPLOY_STATE_DIR (the deployment
# state folder) from the environment; WATCH_APP_HEARTBEAT_URL, WATCH_STACK_HEARTBEAT_URL,
# WATCH_DISK_HEARTBEAT_URL and WATCH_NGINX_ACCESS_LOG from the environment file, and the optional
# WATCH_CHAT_HEARTBEAT_URL: unset or empty, the chat group is skipped whole (no report, no log, no
# state change) with one fixed line. All are checked before anything runs; no heartbeat address is
# printed. The optional
# AI_SERVICE_DAILY_CEILING_USD is read from the same file; a value not of its form is left out.

set -euo pipefail
set -f

PREFIX=watch
# shellcheck source=infra/scripts/backup-common.sh
source "$(dirname "${BASH_SOURCE[0]}")/backup-common.sh"

WINDOW=900
SHORT_WINDOW=300
DAY=86400
REMINDER=21600
CRITICAL_REMINDER=3600
HELD=900
GIB_KIB=1048576
SERVICES=(postgres api web mcp-admin ai-service mcp-public)
REPORT_INTERVAL=870
HOUR=3600
GROUPS_IN_ORDER=(app stack disk chat)
APP_CODES=(api_5xx api_5xx_rate web_5xx web_5xx_rate exceptions exception_new)
STACK_CODES=()
for service in "${SERVICES[@]}"; do
  STACK_CODES+=("${service//-/_}_down" "${service//-/_}_restarts")
done
DEPLOY_OUTCOMES=(failed fallback rollback)
for outcome in "${DEPLOY_OUTCOMES[@]}"; do STACK_CODES+=("deploy_$outcome"); done
DISK_CODES=(disk_low disk_critical disk_unknown)
CHAT_CODES=(chat_spend_day chat_spend_month chat_failed chat_budget_exhausted chat_refusals
  chat_report_failed)

# --- Rehearsal -----------------------------------------------------------------------------------
#
# `watch.sh rehearse <app|stack|disk|chat|backup>` checks that a group's alert arrives: it requests
# the group's <heartbeat>/fail with the body `rehearsal=1`, then pings it healthy, which resolves the
# incident. backup is the heartbeat of backup.sh (BACKUP_HEARTBEAT_URL). Only that address is read
# from DEPLOY_ENV_FILE; nothing else is checked, run or written: no state folder, lock or state file.
# The chat group cannot be rehearsed while WATCH_CHAT_HEARTBEAT_URL is empty, since it is not
# watched. A group the checker's state shows failing (any of its conditions with a failing run in
# `watch-state` of DEPLOY_STATE_DIR) is refused, because the healthy ping would resolve its real
# incident; the state is only read, and without the folder or the file the rehearsal goes ahead. The
# backup's heartbeat has no state here. The healthy ping is sent even when the /fail was not taken,
# so no rehearsal stays open; the run exits non-zero when either was not accepted.

USAGE="usage: watch.sh (no arguments; the settings come from the environment file), or watch.sh rehearse <app|stack|disk|chat|backup>"

# rehearse <group>: the rehearsal of one group.
rehearse() {
  local group="$1" name status accepted=0
  case "$group" in
    app | stack | disk | chat) name="WATCH_${group^^}_HEARTBEAT_URL" ;;
    backup) name=BACKUP_HEARTBEAT_URL ;;
  esac
  [[ -n "${DEPLOY_ENV_FILE:-}" ]] || fail "set DEPLOY_ENV_FILE to the production environment file"
  ENV_FILE="$DEPLOY_ENV_FILE"
  [[ -f "$ENV_FILE" && -r "$ENV_FILE" ]] || fail "DEPLOY_ENV_FILE does not name a readable file"
  if [[ "$group" == chat && -z "$(setting "$name")" ]]; then
    fail "$name is empty: the chat group is not watched, so there is nothing to rehearse"
  fi
  load "$name" '^https?://[^[:space:]"\\]+$'
  local url="${!name}"
  if [[ "$group" != backup ]]; then
    local codes kind code count alerted extra state="${DEPLOY_STATE_DIR:-}/watch-state"
    case "$group" in
      app) codes=" ${APP_CODES[*]} " ;;
      stack) codes=" ${STACK_CODES[*]} " ;;
      disk) codes=" ${DISK_CODES[*]} " ;;
      chat) codes=" ${CHAT_CODES[*]} " ;;
    esac
    if [[ -n "${DEPLOY_STATE_DIR:-}" && -f "$state" && -r "$state" ]]; then
      while read -r kind code count alerted extra; do
        [[ "$kind" == condition && "$codes" == *" $code "* && -z "${extra:-}" &&
          "$count" =~ ^[0-9]{1,12}$ && "${alerted:-}" =~ ^[01]$ ]] || continue
        ((10#$count == 0)) ||
          fail "$group is failing in the checker's state: rehearse it once its heartbeat is healthy"
      done <"$state"
    fi
  fi
  if status="$(request "the $group rehearsal" /dev/null --max-time 30 --data-raw rehearsal=1 -- \
    "$url/fail" 2>/dev/null)" && [[ "$status" == 2?? ]]; then
    say "$group: the rehearsal failure was accepted; its alert should arrive now"
  else
    say "$group: the rehearsal failure was not accepted (HTTP ${status:-none})"
    accepted=1
  fi
  if status="$(request "the $group healthy ping" /dev/null --max-time 30 -- "$url" 2>/dev/null)" &&
    [[ "$status" == 2?? ]]; then
    say "$group: the healthy ping was accepted; the incident should resolve"
  else
    say "$group: the healthy ping was not accepted (HTTP ${status:-none})"
    accepted=1
  fi
  return "$accepted"
}

if [[ "${1:-}" == rehearse ]]; then
  [[ $# == 2 && "$2" =~ ^(app|stack|disk|chat|backup)$ ]] ||
    fail "usage: watch.sh rehearse <app|stack|disk|chat|backup>"
  rehearse "$2" && exit 0
  exit 1
fi
(($# == 0)) || fail "$USAGE"

# --- Settings ------------------------------------------------------------------------------------

[[ -n "${DEPLOY_ENV_FILE:-}" ]] || fail "set DEPLOY_ENV_FILE to the production environment file"
[[ -n "${DEPLOY_STATE_DIR:-}" ]] || fail "set DEPLOY_STATE_DIR to the deployment state folder"
ENV_FILE="$DEPLOY_ENV_FILE"
[[ -f "$ENV_FILE" && -r "$ENV_FILE" ]] || fail "DEPLOY_ENV_FILE does not name a readable file"
[[ -d "$DEPLOY_STATE_DIR" && -w "$DEPLOY_STATE_DIR" ]] ||
  fail "DEPLOY_STATE_DIR does not name a writable folder"

URL_PATTERN='^https?://[^[:space:]"\\]+$'
load WATCH_APP_HEARTBEAT_URL "$URL_PATTERN"
load WATCH_STACK_HEARTBEAT_URL "$URL_PATTERN"
load WATCH_DISK_HEARTBEAT_URL "$URL_PATTERN"
# The chat group is optional until its heartbeat exists: without the address it is skipped whole.
chat_watched=no
if [[ -n "$(setting WATCH_CHAT_HEARTBEAT_URL)" ]]; then
  load WATCH_CHAT_HEARTBEAT_URL "$URL_PATTERN"
  chat_watched=yes
fi
load WATCH_NGINX_ACCESS_LOG '^/[^[:space:]]*$'
[[ -f "$WATCH_NGINX_ACCESS_LOG" && -r "$WATCH_NGINX_ACCESS_LOG" ]] ||
  fail "WATCH_NGINX_ACCESS_LOG does not name a readable file"
declare -A HEARTBEAT=(
  [app]="$WATCH_APP_HEARTBEAT_URL"
  [stack]="$WATCH_STACK_HEARTBEAT_URL"
  [disk]="$WATCH_DISK_HEARTBEAT_URL"
  [chat]="${WATCH_CHAT_HEARTBEAT_URL:-}"
)

# The AI service's daily ceiling in micro-USD (such as 0.25 or .25), or 0 when it is not set or not
# a plain amount, which is said in one line without the value.
ceiling=0
ceiling_text="$(setting AI_SERVICE_DAILY_CEILING_USD)"
if [[ -n "$ceiling_text" && "$ceiling_text" =~ ^([0-9]{1,6})?(\.([0-9]{1,6}))?$ ]]; then
  fraction="${BASH_REMATCH[3]}000000"
  ceiling=$((10#${BASH_REMATCH[1]:-0} * 1000000 + 10#${fraction:0:6}))
elif [[ -n "$ceiling_text" ]]; then
  say "AI_SERVICE_DAILY_CEILING_USD is not a plain amount: the API's daily limit binds"
fi

STATE="$DEPLOY_STATE_DIR/watch-state"
{ exec 8>>"$DEPLOY_STATE_DIR/watch.lock"; } 2>/dev/null || fail "cannot open the lock of the checker"
if ! flock --nonblock 8; then
  say "another run is still going; this one does nothing"
  exit 0
fi

now="$(date +%s)"

# --- State ---------------------------------------------------------------------------------------
#
#   condition <code> <consecutive failing runs> <alerted: 0 or 1>
#   group <group> <time of the last /fail it took>
#   container <service> <container ID> <restart count> <time of the last increase> <increase>
#   error <service:name> <last seen> <time it was new>
#   deploy <start> <end> <still running at the last run: 0 or 1>
#   run <time of the last run>
#   report <time of the last chat report>
#   chat <code> <its counts, as sent>   a chat condition that failed in the last report
#
# A line whose fields are not of their form (a name, a hexadecimal ID, a number) is dropped, so a
# damaged file never reaches arithmetic or an array subscript.

declare -A runs=() alerted=() last_fail=()
declare -A container_id=() container_count=() container_at=() container_increase=()
declare -A error_seen=() error_new=()
declare -A chat_detail=()
deploy_start=0 deploy_end=0 deploy_open=0 last_run=0 last_report=0
CHAT_DETAIL='^chat_[a-z_]{1,40}=[0-9]{1,12}(%|(/[0-9]{1,12})?/60m)?$'
NAME='^[A-Za-z0-9_.:-]{1,80}$'
NUMBER='^[0-9]{1,12}$'
# numbers <value>...: whether every value is a number.
numbers() {
  local value
  for value in "$@"; do [[ "$value" =~ $NUMBER ]] || return 1; done
}
if [[ -f "$STATE" ]]; then
  while read -r kind key a b c d extra; do
    [[ -z "${extra:-}" ]] || continue
    case "$kind" in
      condition)
        [[ "$key" =~ $NAME ]] && numbers "$a" "$b" && [[ -z "${c:-}" ]] || continue
        runs[$key]="$a" alerted[$key]="$b"
        ;;
      group)
        [[ "$key" =~ $NAME ]] && numbers "$a" && [[ -z "${b:-}" ]] || continue
        last_fail[$key]="$a"
        ;;
      container)
        [[ "$key" =~ $NAME && "$a" =~ ^[0-9a-f]{1,64}$ ]] && numbers "$b" "$c" "$d" || continue
        container_id[$key]="$a" container_count[$key]="$b"
        container_at[$key]="$c" container_increase[$key]="$d"
        ;;
      error)
        [[ "$key" =~ $NAME ]] && numbers "$a" "$b" && [[ -z "${c:-}" ]] || continue
        error_seen[$key]="$a" error_new[$key]="$b"
        ;;
      deploy)
        numbers "$key" "$a" "$b" && [[ -z "${c:-}" ]] || continue
        deploy_start="$key" deploy_end="$a" deploy_open="$b"
        ;;
      run)
        numbers "$key" && [[ -z "${a:-}" ]] || continue
        last_run="$key"
        ;;
      report)
        numbers "$key" && [[ -z "${a:-}" ]] || continue
        last_report="$key"
        ;;
      chat)
        [[ " ${CHAT_CODES[*]} " == *" $key "* && "${a:-}" == "$key="* && "${a:-}" =~ $CHAT_DETAIL ]] &&
          [[ -z "${b:-}" ]] || continue
        chat_detail[$key]="$a"
        ;;
    esac
  done <"$STATE"
fi

# --- Deployments ---------------------------------------------------------------------------------
#
# Whether deploy.sh holds the lock of the state folder, read from /proc/locks by the lock file's
# device and inode, so the check never takes the lock itself and cannot get in a deployment's way.
# The deployment opens the lock with truncation, so the file's modification time is when it
# started. Its end is the first run that finds the lock free again (a run before the checker ever
# ran assumes it ended when it started). A deployment's own 5xx answers are expected, so 5xx lines
# from its start to GRACE seconds after its end are left out. Its restarts need no window: the
# containers it recreates have new IDs.

GRACE=120
DEPLOY_LOCK="$DEPLOY_STATE_DIR/lock"
deploying=no
if [[ -e "$DEPLOY_LOCK" ]] && read -r device inode started < <(stat -c '%d %i %Y' "$DEPLOY_LOCK"); then
  printf -v lock_id '%02x:%02x:%d' $(((device >> 8) & 0xfff)) \
    $(((device & 0xff) | ((device >> 12) & 0xfff00))) "$inode"
  if [[ ! -r /proc/locks ]]; then
    say "cannot read /proc/locks: a running deployment is not seen"
  elif grep -qF " $lock_id " /proc/locks; then
    deploying=yes
    say "a deployment is running: skipping the container and 5xx checks"
  fi
  if [[ "$deploying" == yes ]]; then
    deploy_start="$started" deploy_end="$now" deploy_open=1
  elif ((deploy_open)) || ((started > deploy_start)); then
    deploy_end="$now"
    ((deploy_open || last_run)) || deploy_end="$started"
    deploy_start="$started" deploy_open=0
  fi
fi
quiet_from="$deploy_start"
quiet_to=$((deploy_start ? deploy_end + GRACE : 0))

# The outcome of each check of this run: fail, ok, skip, or held (a failing result reused from the
# last chat report, which keeps its count of runs); and a failing condition's counts.
declare -A result=() detail=()
pass() { result[$1]=ok; }
failing() {
  result[$1]=fail
  detail[$1]="$2"
}
skip() { result[$1]=skip; }
held() {
  result[$1]=held
  detail[$1]="$2"
}

# --- Time in awk ---------------------------------------------------------------------------------

# epoch(): seconds since 1970 of a UTC date and time; dockertime(): of the RFC 3339 timestamp
# `docker logs --timestamps` puts first on a line, or -1.
AWK_TIME='
function epoch(y, mo, d, h, mi, s,   era, yoe, doy, doe) {
  if (mo <= 2) { y -= 1; mo += 9 } else { mo -= 3 }
  era = int(y / 400); yoe = y - era * 400
  doy = int((153 * mo + 2) / 5) + d - 1
  doe = yoe * 365 + int(yoe / 4) - int(yoe / 100) + doy
  return (era * 146097 + doe - 719468) * 86400 + h * 3600 + mi * 60 + s
}
function dockertime(s) {
  if (s !~ /^[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9]/) return -1
  return epoch(substr(s, 1, 4) + 0, substr(s, 6, 2) + 0, substr(s, 9, 2) + 0,
    substr(s, 12, 2) + 0, substr(s, 15, 2) + 0, substr(s, 18, 2) + 0)
}
function errorname(s, service,   name) {
  if (!match(s, /^[A-Za-z_][A-Za-z0-9_.]*/)) return service ":Error"
  name = substr(s, 1, RLENGTH > 64 ? 64 : RLENGTH)
  return service ":" name
}
'

# --- Containers ----------------------------------------------------------------------------------

# The services checked: the AI service and the public MCP server only when the environment file
# switches their profiles on.
checked=(postgres api web mcp-admin)
if listed="$(compose config --services 2>/dev/null)"; then
  for service in ai-service mcp-public; do
    ! grep -qx "$service" <<<"$listed" || checked+=("$service")
  done
fi

# The ID of each checked service's container; none when it has none or Docker cannot say.
declare -A id=()
while read -r service container; do
  [[ -z "${service:-}" ]] || id[$service]="$container"
done < <(compose ps --all --format '{{.Service}} {{.ID}}' 2>/dev/null || true)

if [[ "$deploying" == yes ]]; then
  for code in "${STACK_CODES[@]}"; do skip "$code"; done
else
  for service in "${SERVICES[@]}"; do
    code="${service//-/_}"
    pass "${code}_down"
    pass "${code}_restarts"
  done
  # Each container's `<status> <health> <restart count>`, in one call, by its full ID (Compose
  # lists the short one).
  declare -A inspected=()
  containers=()
  for service in "${checked[@]}"; do
    [[ -z "${id[$service]:-}" ]] || containers+=("${id[$service]}")
  done
  if ((${#containers[@]})); then
    while read -r container rest; do
      [[ -z "${container:-}" ]] || inspected[$container]="$rest"
    done < <(docker inspect --format \
      '{{.Id}} {{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}} {{.RestartCount}}' \
      "${containers[@]}" 2>/dev/null || true)
  fi
  for service in "${checked[@]}"; do
    code="${service//-/_}"
    container="${id[$service]:-}"
    status="" health="" restarts=""
    for full in "${!inspected[@]}"; do
      [[ -z "$container" || "$full" != "$container"* ]] ||
        read -r status health restarts <<<"${inspected[$full]}"
    done
    if [[ "$status" != running || ("$health" != healthy && "$health" != none) ]]; then
      failing "${code}_down" "${code}_down=$((${runs[${code}_down]:-0} + 1))"
    fi
    [[ "$restarts" =~ ^[0-9]+$ ]] || continue
    # A deployment's recreated containers have new IDs, so only a restart of the same one counts.
    if [[ "${container_id[$service]:-}" == "$container" ]] &&
      ((restarts > ${container_count[$service]:-0})); then
      container_at[$service]="$now"
      container_increase[$service]=$((restarts - ${container_count[$service]:-0}))
    elif [[ "${container_id[$service]:-}" != "$container" ]]; then
      container_at[$service]=0
      container_increase[$service]=0
    fi
    container_id[$service]="$container"
    container_count[$service]="$restarts"
    if ((now - ${container_at[$service]:-0} < HELD)); then
      failing "${code}_restarts" "${code}_restarts=${container_increase[$service]}"
    fi
  done
fi

# --- The last deployment -------------------------------------------------------------------------

# deploy.sh writes `<outcome> <UTC time>` whole when it exits (infra/scripts/deploy.sh). Only the
# fixed words are taken, and the file's text is never printed or sent.
OUTCOME_FILE="$DEPLOY_STATE_DIR/deploy-outcome"
for outcome in "${DEPLOY_OUTCOMES[@]}"; do pass "deploy_$outcome"; done
if [[ -e "$OUTCOME_FILE" || -L "$OUTCOME_FILE" ]]; then
  last="" stamp="" extra=""
  { read -r last stamp extra <"$OUTCOME_FILE"; } 2>/dev/null || true
  if [[ "$last" =~ ^(deployed|failed|fallback|rollback)$ && -z "$extra" &&
    "$stamp" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$ ]]; then
    [[ "$last" == deployed ]] || failing "deploy_$last" "deploy_$last=1"
  else
    say "the outcome of the last deployment cannot be read: its conditions keep their state"
    for outcome in "${DEPLOY_OUTCOMES[@]}"; do skip "deploy_$outcome"; done
  fi
fi

# --- Logs ----------------------------------------------------------------------------------------

# logs <service> <stdout|stderr|both>: the service's log of the last 15 minutes, with timestamps.
logs() {
  local container="${id[$1]:-}"
  [[ -n "$container" ]] || return 0
  case "$2" in
    stdout) docker logs --timestamps --since 15m "$container" 2>/dev/null || true ;;
    stderr) { docker logs --timestamps --since 15m "$container" 2>&1 >/dev/null || true; } ;;
    both) docker logs --timestamps --since 15m "$container" 2>&1 || true ;;
  esac
}

# Each prints `requests <in 15 min> <5xx in 15 min> <5xx in 5 min>` and/or `error <time> <name>`.
API_PROGRAM="$AWK_TIME"'
{
  t = dockertime($1)
  if (t < 0 || t < now - window) next
  line = substr($0, length($1) + 2)
  if (line ~ /^error [A-Z]+ [^ ]*: /) {
    sub(/^error [A-Z]+ [^ ]*: /, "", line)
    print "error", t, errorname(line, "api")
    next
  }
  if (split(line, f, " ") != 4 || f[1] !~ /^[A-Z]+$/ || f[3] !~ /^[1-5][0-9][0-9]$/ || f[4] !~ /^[0-9]+ms$/) next
  if (f[2] == "/health") next
  if (t >= quiet_from && t <= quiet_to) next
  total++
  # The chat'"'"'s 503 answers (off, budget spent) are counted by the chat check (#622).
  if (f[3] + 0 >= 500 && !(f[3] == "503" && f[2] ~ /^\/v1\/chat\//)) {
    all++
    if (t >= now - short) recent++
  }
}
END { print "requests", total + 0, all + 0, recent + 0 }
'

WEB_ERRORS_PROGRAM="$AWK_TIME"'
{
  t = dockertime($1)
  if (t < 0 || t < now - window) next
  line = substr($0, length($1) + 2)
  sub(/^ *⨯ +/, "", line)
  sub(/^(unhandledRejection|uncaughtException): +/, "", line)
  sub(/^\[/, "", line)
  if (!match(line, /^([A-Za-z_][A-Za-z0-9_.]*)?(Error|Exception)/)) next
  after = substr(line, RLENGTH + 1, 1)
  if (after == ":" || after == "]" || after == "") print "error", t, errorname(line, "web")
}
'

# An ERROR line and the traceback right after it are one error; so is a chain of tracebacks. The
# name is the exception of the last traceback, or ERROR for an ERROR line without one.
AI_ERRORS_PROGRAM="$AWK_TIME"'
function flush() {
  if (pending) print "error", at, name
  pending = 0
}
{
  t = dockertime($1)
  if (t < 0) next
  line = substr($0, length($1) + 2)
  if (line ~ /^ERROR[: ]/) {
    flush(); pending = 1; at = t; name = "ai-service:ERROR"; joinable = 1; traceback = 0
  } else if (line ~ /^Traceback \(most recent call last\):/) {
    if (!(pending && joinable)) { flush(); pending = 1; at = t; name = "ai-service:Traceback" }
    traceback = 1; joinable = 0
  } else if (line ~ /^[ \t]/ && traceback) {
  } else if (line ~ /^[ \t]*$/) {
  } else if (line ~ /^(During handling of the above exception|The above exception was the direct cause)/) {
    joinable = pending
  } else if (traceback) {
    name = errorname(line, "ai-service"); traceback = 0; joinable = 0
  } else {
    flush(); joinable = 0
  }
}
END { flush() }
'

# fivexx <prefix> <counts line>: the 5xx conditions from `requests <total> <5xx> <5xx recent>`.
fivexx() {
  local total all recent
  read -r _ total all recent <<<"$2"
  if ((recent >= 5)); then failing "$1_5xx" "$1_5xx=$recent/5m"; else pass "$1_5xx"; fi
  if ((total >= 50 && all * 100 >= 2 * total)); then
    failing "$1_5xx_rate" "$1_5xx_rate=$all/$total/15m"
  else
    pass "$1_5xx_rate"
  fi
}

api_out="$(logs api stdout | awk -v now="$now" -v window="$WINDOW" -v short="$SHORT_WINDOW" \
  -v quiet_from="$quiet_from" -v quiet_to="$quiet_to" "$API_PROGRAM")"
errors="$(grep '^error ' <<<"$api_out" || true)"
errors+=$'\n'"$(logs web stderr | awk -v now="$now" -v window="$WINDOW" "$WEB_ERRORS_PROGRAM")"
errors+=$'\n'"$(logs ai-service both | awk -v now="$now" -v window="$WINDOW" "$AI_ERRORS_PROGRAM")"

if [[ "$deploying" == yes ]]; then
  for code in api_5xx api_5xx_rate web_5xx web_5xx_rate; do skip "$code"; done
else
  fivexx api "$(grep '^requests ' <<<"$api_out")"
  web_out="$(tail -c 67108864 "$WATCH_NGINX_ACCESS_LOG" |
    awk -v now="$now" -v window="$WINDOW" -v short="$SHORT_WINDOW" \
      -v quiet_from="$quiet_from" -v quiet_to="$quiet_to" "$AWK_TIME"'
    {
      if (!match($0, /\[[0-9][0-9]\/[A-Z][a-z][a-z]\/[0-9][0-9][0-9][0-9]:[0-9][0-9]:[0-9][0-9]:[0-9][0-9] [-+][0-9][0-9][0-9][0-9]\]/)) next
      s = substr($0, RSTART + 1, RLENGTH - 2)
      rest = substr($0, RSTART + RLENGTH)
      month = index("JanFebMarAprMayJunJulAugSepOctNovDec", substr(s, 4, 3))
      if (month == 0 || (month - 1) % 3) next
      t = epoch(substr(s, 8, 4) + 0, (month + 2) / 3, substr(s, 1, 2) + 0,
        substr(s, 13, 2) + 0, substr(s, 16, 2) + 0, substr(s, 19, 2) + 0)
      offset = substr(s, 23, 2) * 3600 + substr(s, 25, 2) * 60
      t = substr(s, 22, 1) == "-" ? t + offset : t - offset
      if (t < now - window) next
      if (!match(rest, /^ "[^"]*" [0-9][0-9][0-9] /)) next
      split(substr(rest, 3, RLENGTH - 8), request, " ")
      if (request[2] ~ /^\/internal\//) next
      if (t >= quiet_from && t <= quiet_to) next
      status = substr(rest, RLENGTH - 3, 3) + 0
      total++
      # The chat relay'"'"'s 503 answers (chat off, budget spent, no visitor token) are counted by
      # the chat check (#622).
      if (status == 503 && request[2] ~ /^\/api\/chat\//) next
      if (status >= 500) { all++; if (t >= now - short) recent++ }
    }
    END { print "requests", total + 0, all + 0, recent + 0 }')"
  fivexx web "$web_out"
fi

# Exceptions: how many in the window, and which names are new (not seen in the day before).
count=0
while read -r _ at name; do
  [[ -n "${name:-}" ]] || continue
  count=$((count + 1))
  if [[ -z "${error_seen[$name]:-}" ]] || ((${error_seen[$name]} < at - DAY)); then
    error_new[$name]="$at"
  fi
  ((${error_seen[$name]:-0} >= at)) || error_seen[$name]="$at"
done < <(grep '^error ' <<<"$errors" | sort -n -k 2 || true)
new=0
for name in "${!error_seen[@]}"; do
  if ((${error_seen[$name]} < now - DAY)); then
    unset "error_seen[$name]" "error_new[$name]"
  elif ((now - ${error_new[$name]:-0} < HELD)); then
    new=$((new + 1))
  fi
done
if ((count >= 3)); then failing exceptions "exceptions=$count/15m"; else pass exceptions; fi
if ((new > 0)); then failing exception_new "exception_new=$new"; else pass exception_new; fi

# --- Disk ----------------------------------------------------------------------------------------

paths=()
if root="$(docker info --format '{{.DockerRootDir}}' 2>/dev/null)" && [[ -n "$root" ]]; then
  paths+=("$root")
fi
paths+=("$DEPLOY_STATE_DIR")
# The filesystem with the least free space, as `<percent free> <GiB free> <low> <critical>`.
if table="$(df -P -k "${paths[@]}")" &&
  free="$(awk -v gib="$GIB_KIB" 'NR > 1 && $2 > 0 {
      if (!seen || $4 * size < best * $2) { best = $4; size = $2; seen = 1 }
      if ($4 * 100 < 15 * $2 || $4 < 5 * gib) low = 1
      if ($4 * 100 < 5 * $2) critical = 1
    }
    END { if (seen) print int(best * 100 / size), int(best / gib), low + 0, critical + 0 }' <<<"$table")" &&
  [[ -n "$free" ]]; then
  read -r percent gib warn critical <<<"$free"
  pass disk_unknown
  if [[ "${warn:-0}" == 1 ]]; then failing disk_low "disk_low=$percent%/${gib}G"; else pass disk_low; fi
  if [[ "${critical:-0}" == 1 ]]; then
    failing disk_critical "disk_critical=$percent%/${gib}G"
  else
    pass disk_critical
  fi
else
  say "df gave no answer: the free space is unknown"
  skip disk_low
  skip disk_critical
  failing disk_unknown "disk_unknown=1"
fi

# --- Chat ----------------------------------------------------------------------------------------

# The report runs every 15 minutes (a run 30 seconds early still does, so cron's drift never makes
# it 20) and not during a deployment. Any other run reuses the last report's failing results.
if [[ "$chat_watched" == no ]]; then
  say "chat group skipped: no heartbeat address"
  for code in "${CHAT_CODES[@]}"; do skip "$code"; done
elif [[ "$deploying" != yes ]] && ((last_report == 0 || now < last_report ||
  now - last_report >= REPORT_INTERVAL)); then
  last_report="$now"
  for code in "${CHAT_CODES[@]}"; do pass "$code"; done
  # The report's one line of JSON, rebuilt by the API key by key from numbers only
  # (apps/api/src/cli/chat-maintenance.ts); anything else is a failed report and is never printed.
  N='([0-9]{1,12})'
  REPORT_PATTERN='^\{"chat":"(configured|not_configured)","spend":\{"dayMicroUsd":'$N',"monthMicroUsd":'$N'\},"limits":\{"dayMicroUsd":'$N',"monthMicroUsd":'$N'\},"operations":\{"windowMinutes":60,"completed":'$N',"failed":'$N',"interrupted":'$N',"cancelled":'$N'\}\}$'
  if report="$(timeout -k 10 60 docker compose --env-file "$ENV_FILE" exec -T api \
    node dist/cli/chat-maintenance.js report </dev/null 2>/dev/null)" &&
    [[ "$report" =~ $REPORT_PATTERN ]]; then
    read -r state day month day_limit month_limit completed failed interrupted cancelled \
      <<<"${BASH_REMATCH[*]:1}"
    if [[ "$state" == configured ]]; then
      # The daily limit that binds: the lower of the API's and the AI service's ceiling.
      binding=$((10#$day_limit))
      ((ceiling == 0 || ceiling >= binding)) || binding="$ceiling"
      day=$((10#$day)) month=$((10#$month)) month_limit=$((10#$month_limit))
      if ((binding > 0 && day * 100 >= 60 * binding)); then
        failing chat_spend_day "chat_spend_day=$((day * 100 / binding))%"
      fi
      if ((month_limit > 0 && month * 100 >= 50 * month_limit)); then
        failing chat_spend_month "chat_spend_month=$((month * 100 / month_limit))%"
      fi
      bad=$((10#$failed + 10#$interrupted))
      finished=$((bad + 10#$completed + 10#$cancelled))
      if ((bad >= 3 && bad * 100 >= 25 * finished)); then
        failing chat_failed "chat_failed=$bad/$finished/60m"
      fi
      # The chat's refusals in the API's request log of the last hour: 503 (the budget is spent;
      # a deployment's own are left out) and 403 or 429.
      exhausted=0 refusals=0
      read -r exhausted refusals < <(if [[ -n "${id[api]:-}" ]]; then
        docker logs --timestamps --since 60m "${id[api]}" 2>/dev/null || true
      fi | awk -v now="$now" -v window="$HOUR" -v quiet_from="$quiet_from" \
        -v quiet_to="$quiet_to" "$AWK_TIME"'
        {
          t = dockertime($1)
          if (t < 0 || t < now - window) next
          line = substr($0, length($1) + 2)
          if (split(line, f, " ") != 4 || f[1] !~ /^[A-Z]+$/ || f[4] !~ /^[0-9]+ms$/) next
          if (f[2] !~ /^\/v1\/chat\//) next
          if (f[3] == "503" && !(t >= quiet_from && t <= quiet_to)) exhausted++
          if (f[3] == "403" || f[3] == "429") refused++
        }
        END { print exhausted + 0, refused + 0 }') || true
      [[ "${exhausted:-}" =~ ^[0-9]{1,12}$ ]] || exhausted=0
      [[ "${refusals:-}" =~ ^[0-9]{1,12}$ ]] || refusals=0
      if ((exhausted > 0)); then
        failing chat_budget_exhausted "chat_budget_exhausted=$exhausted/60m"
      fi
      ((refusals <= 30)) || failing chat_refusals "chat_refusals=$refusals/60m"
    fi
  else
    say "the chat report failed or was not of its form: its other conditions keep their state"
    for code in "${CHAT_CODES[@]}"; do
      if [[ -n "${chat_detail[$code]:-}" ]]; then held "$code" "${chat_detail[$code]}"; fi
    done
    failing chat_report_failed "chat_report_failed=1"
  fi
else
  for code in "${CHAT_CODES[@]}"; do
    if [[ -n "${chat_detail[$code]:-}" ]]; then held "$code" "${chat_detail[$code]}"; else pass "$code"; fi
  done
fi
for code in "${CHAT_CODES[@]}"; do
  case "${result[$code]:-}" in
    fail) chat_detail[$code]="${detail[$code]}" ;;
    ok) unset "chat_detail[$code]" ;;
  esac
done

# --- Decide and report ---------------------------------------------------------------------------

# Codes that open a failure at their first failing run: critical disk, and the last deployment's
# outcome, which is an event that has happened rather than a reading that may flap. Critical disk
# alone reminds every hour.
declare -A immediate=([disk_critical]=1 [deploy_failed]=1 [deploy_fallback]=1 [deploy_rollback]=1)
declare -A hourly=([disk_critical]=1)

# ping <group> [<body>]: a healthy ping, or a /fail with the body. Status 0 when it was accepted.
ping() {
  local group="$1" url="${HEARTBEAT[$1]}" status
  local options=(--max-time 30)
  if (($# > 1)); then
    url+="/fail"
    options+=(--data-raw "$2")
  fi
  if status="$(request "the $group heartbeat" /dev/null "${options[@]}" -- "$url" 2>/dev/null)" &&
    [[ "$status" == 2?? ]]; then
    return 0
  fi
  say "the $group heartbeat was not accepted (HTTP ${status:-none})"
  return 1
}

refused=0
for group in "${GROUPS_IN_ORDER[@]}"; do
  [[ "$group" != chat || "$chat_watched" == yes ]] || continue
  case "$group" in
    app) codes=("${APP_CODES[@]}") ;;
    stack) codes=("${STACK_CODES[@]}") ;;
    disk) codes=("${DISK_CODES[@]}") ;;
    chat) codes=("${CHAT_CODES[@]}") ;;
  esac
  opened=no open=no interval="$REMINDER" body=""
  for code in "${codes[@]}"; do
    case "${result[$code]:-ok}" in
      ok)
        runs[$code]=0
        alerted[$code]=0
        ;;
      fail) runs[$code]=$((${runs[$code]:-0} + 1)) ;;
    esac
    ((${runs[$code]:-0} > 0)) || continue
    if ((${runs[$code]} >= 2)) || [[ -n "${immediate[$code]:-}" ]]; then
      open=yes
      [[ "${alerted[$code]:-0}" == 1 ]] || opened=yes
      [[ -z "${hourly[$code]:-}" ]] || interval="$CRITICAL_REMINDER"
      [[ "${result[$code]:-}" != fail && "${result[$code]:-}" != held ]] ||
        body+="${body:+ }${detail[$code]}"
    fi
  done
  # Critical disk says all that low disk does.
  if [[ "$group" == disk && "$body" == *disk_critical=* ]]; then
    body="${detail[disk_critical]}"
  fi
  if [[ "$open" == no ]]; then
    ping "$group" || refused=1
    continue
  fi
  if [[ "$opened" == no ]] && ((now - ${last_fail[$group]:-0} < interval)); then
    say "$group: still failing"
    continue
  fi
  if [[ -z "$body" ]]; then
    say "$group: still failing; its checks were skipped"
    continue
  fi
  say "$group: failing ($body)"
  if ping "$group" "$body"; then
    last_fail[$group]="$now"
    for code in "${codes[@]}"; do
      # The conditions this failure reported, and low disk under critical disk, which says all it
      # does. Another one still short of its 2 runs opens a new failure when it gets there.
      ((${runs[$code]:-0} > 0)) || continue
      if ((${runs[$code]} >= 2)) || [[ -n "${immediate[$code]:-}" ]] ||
        [[ "$code" == disk_low && "$body" == *disk_critical=* ]]; then
        alerted[$code]=1
      fi
    done
  else
    refused=1
  fi
done

# --- Save the state ------------------------------------------------------------------------------

{
  for code in "${!runs[@]}"; do
    ((${runs[$code]} == 0)) || printf 'condition %s %s %s\n' "$code" "${runs[$code]}" "${alerted[$code]:-0}"
  done
  for group in "${!last_fail[@]}"; do printf 'group %s %s\n' "$group" "${last_fail[$group]}"; done
  for service in "${!container_id[@]}"; do
    printf 'container %s %s %s %s %s\n' "$service" "${container_id[$service]}" \
      "${container_count[$service]}" "${container_at[$service]:-0}" "${container_increase[$service]:-0}"
  done
  for name in "${!error_seen[@]}"; do
    printf 'error %s %s %s\n' "$name" "${error_seen[$name]}" "${error_new[$name]:-0}"
  done
  ((deploy_start == 0)) || printf 'deploy %s %s %s\n' "$deploy_start" "$deploy_end" "$deploy_open"
  ((last_report == 0)) || printf 'report %s\n' "$last_report"
  for code in "${!chat_detail[@]}"; do printf 'chat %s %s\n' "$code" "${chat_detail[$code]}"; done
  printf 'run %s\n' "$now"
} >"$STATE.new"
mv "$STATE.new" "$STATE"

exit "$refused"
