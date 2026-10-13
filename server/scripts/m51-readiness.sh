#!/bin/bash
# M51-AC1 readiness check: READ-ONLY. Never restarts, writes or sends anything beyond GETs.
# Prints one line per check: OK|FAIL <name>: <detail>. Exit 0 only when every check holds.
# Optional M51_JOB_MODEL=<model> overrides the expected job model (default qwen3.6:35b-a3b).
set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
LABEL="com.harness.server"
BASE_COMMIT="5f73b8d"
JOB_MODEL="${M51_JOB_MODEL:-qwen3.6:35b-a3b}"
NUM_CTX=32768
OLLAMA_PINNED="0.32.14"
OLLAMA_URL="http://127.0.0.1:11434"
SERVER_URL="http://127.0.0.1:7789"
TOKEN_FILE="$HOME/.phone-models/token"
JOB_FILE="${PHONE_MODELS_JOB_MODEL_FILE:-$HOME/.phone-models/job-model.json}"
FAILURES=0
ok() { echo "OK $1: $2"; }
bad() { echo "FAIL $1: $2"; FAILURES=$((FAILURES + 1)); }

# 1. launchd state + pid + start time
info="$(launchctl print "gui/$(id -u)/$LABEL" 2>&1)"
state="$(echo "$info" | awk '/^\tstate = /{print $3}')"
pid="$(echo "$info" | awk '/^\tpid = /{print $3}')"
if [[ "$state" == "running" && -n "$pid" ]]; then
  ok launchd "state=running pid=$pid"
else
  bad launchd "state=${state:-unknown} pid=${pid:-none}"
fi
start_str=""; start_epoch=""
if [[ -n "$pid" ]]; then
  start_str="$(ps -o lstart= -p "$pid" 2>/dev/null | sed 's/^ *//; s/ *$//')"
  [[ -n "$start_str" ]] && start_epoch="$(date -j -f '%a %d %b %T %Y' "$start_str" +%s 2>/dev/null)"
fi
if [[ -n "$start_epoch" ]]; then ok process-start "$start_str (epoch $start_epoch)"; else bad process-start "could not read"; fi

# 2. commit of the working tree the server runs from, descends from base
head="$(git -C "$REPO_ROOT" rev-parse HEAD)"
if git -C "$REPO_ROOT" merge-base --is-ancestor "$BASE_COMMIT" HEAD 2>/dev/null; then
  ok commit "HEAD $head descends from $BASE_COMMIT"
else
  bad commit "HEAD $head does not descend from $BASE_COMMIT"
fi

# 3. started after the HEAD commit time
head_ct="$(git -C "$REPO_ROOT" log -1 --format=%ct)"
if [[ -n "$start_epoch" && "$start_epoch" -gt "$head_ct" ]]; then
  ok started-after-head "process start $start_epoch > HEAD commit time $head_ct"
else
  bad started-after-head "process start ${start_epoch:-unknown} not after HEAD commit time $head_ct"
fi

# 4. server reply (authenticated GET /v1/state)
code="000"
if [[ -r "$TOKEN_FILE" ]]; then
  code="$(curl --max-time 10 -s -o /dev/null -w '%{http_code}' -H "Authorization: Bearer $(tr -d '\n' < "$TOKEN_FILE")" "$SERVER_URL/v1/state")"
fi
if [[ "$code" == "200" ]]; then ok server-reply "GET /v1/state -> 200"; else bad server-reply "GET /v1/state -> $code"; fi

# 5. job model config on this Mac
if [[ -f "$JOB_FILE" ]]; then
  cfg="$(tr -d '\n' < "$JOB_FILE")"
  m="$(echo "$cfg" | sed -n 's/.*"model"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p')"
  n="$(echo "$cfg" | sed -n 's/.*"num_ctx"[[:space:]]*:[[:space:]]*\([0-9]*\).*/\1/p')"
  if [[ "$m" == "$JOB_MODEL" && "$n" == "$NUM_CTX" ]]; then
    ok job-model-config "$JOB_FILE: model=$m num_ctx=$n"
  else
    bad job-model-config "$JOB_FILE: model=${m:-?} num_ctx=${n:-?} (want $JOB_MODEL / $NUM_CTX)"
  fi
else
  bad job-model-config "$JOB_FILE does not exist"
fi

# 6. Ollama version and model present
ver="$(curl --max-time 5 -s "$OLLAMA_URL/api/version" | sed -n 's/.*"version":"\([^"]*\)".*/\1/p')"
if [[ "$ver" == "$OLLAMA_PINNED" ]]; then ok ollama-version "$ver"; else bad ollama-version "${ver:-unreachable} (want $OLLAMA_PINNED)"; fi
if curl --max-time 5 -s "$OLLAMA_URL/api/tags" | grep -q "\"name\":\"$JOB_MODEL\""; then
  ok model-installed "$JOB_MODEL in /api/tags"
else
  bad model-installed "$JOB_MODEL not in /api/tags"
fi

echo "failures: $FAILURES"
[[ "$FAILURES" -eq 0 ]]
