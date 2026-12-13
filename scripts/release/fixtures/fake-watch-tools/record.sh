# Sourced by the fakes of this folder. json <variable> <text>: sets the variable to the text as a
# JSON string. record <tool> [<field> <JSON value>]...: appends the call, with its arguments
# (ARGS), as one JSON line to FAKE_TOOLS_LOG.
json() {
  local value="${2//\\/\\\\}"
  value="${value//\"/\\\"}"
  printf -v "$1" '"%s"' "$value"
}
record() {
  local tool="$1" line arg quoted first=1
  shift
  json quoted "$tool"
  line="{\"tool\":$quoted,\"args\":["
  for arg in "${ARGS[@]}"; do
    ((first)) || line+=","
    json quoted "$arg"
    line+="$quoted"
    first=0
  done
  line+="]"
  while (($#)); do
    json quoted "$1"
    line+=",$quoted:$2"
    shift 2
  done
  printf '%s}\n' "$line" >>"$FAKE_TOOLS_LOG"
}
