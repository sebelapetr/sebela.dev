#!/usr/bin/env bash
# The crawler visit report (infra/README.md, "Crawler visits"; decision 0036).
# Counts the requests of search crawlers, AI training crawlers and AI agents in the site's nginx
# access logs (`combined` format, the log WATCH_NGINX_ACCESS_LOG names), by class and crawler with
# their statuses, then by class and route. Run by the owner in a `deploy` session, which may read
# the log; it reads the files given, oldest first (rotated `.gz` files too), or standard input:
#
#   <checkout>/infra/scripts/crawler-visits.sh <site access log>.2.gz <site access log>.1 <site access log>
#
# A crawler is recognised by its user agent alone, by the tokens of infra/crawlers.tsv (the access
# check's list), so a client that pretends to be one is counted as one. Any other user agent that
# calls itself a bot, crawler or spider counts as `other-bot`. Nothing is written anywhere, and the
# output carries counts, crawler names, routes without their query strings and the time span only:
# never an address, a full user agent or a referrer.
set -euo pipefail

CRAWLERS="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/crawlers.tsv"

for file in "$@"; do
  if [[ ! -r "$file" ]]; then
    echo "crawler-visits: cannot read $(basename -- "$file")" >&2
    exit 1
  fi
done

read_logs() {
  if [[ $# -eq 0 ]]; then
    cat
    return
  fi
  local file
  for file in "$@"; do
    case "$file" in
      *.gz) gzip -dc -- "$file" ;;
      *) cat -- "$file" ;;
    esac
  done
}

read_logs "$@" | awk -F'"' -v crawlers="$CRAWLERS" '
  BEGIN {
    count = 0
    while ((getline entry < crawlers) > 0) {
      if (entry ~ /^#/ || entry ~ /^[ \t]*$/) continue
      split(entry, field, "\t")
      count++
      class[count] = field[1]
      token[count] = field[2]
      needle[count] = tolower(field[2])
    }
    close(crawlers)
    if (count == 0) {
      print "crawler-visits: the crawler list is empty or missing" > "/dev/stderr"
      exit 2
    }
  }
  {
    # Field 1 is "<address> - <user> [<time>] ": only a bracketed nginx timestamp is taken from
    # it, so an odd line (no brackets, a truncated or foreign time) never puts its address into the
    # span; such a line counts as a request but leaves the span alone.
    if (match($1, /\[[0-9][0-9]\/[A-Z][a-z][a-z]\/[0-9][0-9][0-9][0-9]:[0-9][0-9]:[0-9][0-9]:[0-9][0-9] [-+][0-9][0-9][0-9][0-9]\]/)) {
      stamp = substr($1, RSTART + 1, RLENGTH - 2)
      if (first == "") first = stamp
      last = stamp
    }

    agent = tolower($6)
    found = 0
    for (i = 1; i <= count; i++) {
      if (index(agent, needle[i]) > 0) { found = i; break }
    }
    if (found == 0 && agent !~ /bot|crawl|spider/) { visitors++; next }
    if (found > 0) { kind = class[found]; name = token[found] }
    else { kind = "other-bot"; name = "unlisted" }

    split($2, request, " ")
    route = request[2]
    sub(/[?#].*$/, "", route)
    if (route == "") route = "-"

    split($3, outcome, " ")
    status = substr(outcome[1], 1, 1)

    key = kind "\t" name
    visits[key]++
    if (status ~ /^[2345]$/) statuses[key, status]++
    routes[kind "\t" route]++
  }
  END {
    if (count == 0) exit 2
    if (NR == 0) { print "No requests in the logs read."; exit 0 }
    if (first == "") printf "No line with a timestamp; the time span is unknown.\n\n"
    else printf "From %s to %s\n\n", first, last
    printf "%-10s %-20s %7s %6s %6s %6s %6s\n", "class", "crawler", "visits", "2xx", "3xx", "4xx", "5xx"
    fflush()
    for (key in visits) {
      split(key, part, "\t")
      printf "%-10s %-20s %7d %6d %6d %6d %6d\n", part[1], part[2], visits[key],
        statuses[key, 2], statuses[key, 3], statuses[key, 4], statuses[key, 5] | "sort -k1,1 -k3,3nr"
    }
    close("sort -k1,1 -k3,3nr")
    printf "\nRequests not from a crawler: %d\n\n", visitors
    printf "%-10s %-50s %7s\n", "class", "route", "visits"
    fflush()
    for (key in routes) {
      split(key, part, "\t")
      printf "%-10s %-50s %7d\n", part[1], part[2], routes[key] | "sort -k1,1 -k3,3nr -k2,2"
    }
    close("sort -k1,1 -k3,3nr -k2,2")
  }
'
