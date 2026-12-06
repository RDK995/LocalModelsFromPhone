#!/bin/bash
# M35-T1 driver: pull two new models, run M34 timing-study on six candidates.
ROOT=/Users/ryankenny/Projects/CodingHarnessv2
EV=$ROOT/.harness/evidence/M35-timing-study
LOG=$EV/driver.log
OLLAMA=http://127.0.0.1:11434
SRV=http://127.0.0.1:7789
cd "$ROOT" || exit 1

ts() { date -u +%Y-%m-%dT%H:%M:%SZ; }
log() { echo "$(ts) $*" >> "$LOG"; }
safe() { echo "$1" | tr ':/' '__'; }
state() { curl -s -m 5 -H "Authorization: Bearer $(cat ~/.phone-models/token)" $SRV/v1/state; }

NEW1="qwen3.6:35b-a3b"
NEW2="qwen3-coder-next:latest"
CANDS="qwen3-coder:30b qwen3.6:27b qwen3.8:27b qwen3.5:35b-a3b $NEW1 $NEW2"

log "START driver"
# 1. preflight
{
  echo "== ollama --version"; ollama --version 2>&1
  echo "== ollama list"; ollama list 2>&1
  echo "== /api/ps"; curl -s -m 5 $OLLAMA/api/ps; echo
  echo "== /v1/state"; state; echo
} > "$EV/preflight.txt" 2>&1
log "preflight written to preflight.txt"
PS_PRE=$(curl -s -m 5 $OLLAMA/api/ps)
RES_NAME=$(echo "$PS_PRE" | grep -oE '"name":"[^"]+"' | head -1 | cut -d'"' -f4)
RES_CTX=$(echo "$PS_PRE" | grep -oE '"context_length":[0-9]+' | head -1 | cut -d: -f2)
log "resident at preflight: ${RES_NAME:-none} ctx ${RES_CTX:-none}"

# 2. pulls
FAILED_PULL=""
for TAG in $NEW1 $NEW2; do
  S=$(safe "$TAG")
  log "pull start $TAG"
  ollama pull "$TAG" > "$EV/pull-$S.log" 2>&1
  RC=$?
  echo "exit status: $RC" >> "$EV/pull-$S.log"
  if [ $RC -ne 0 ]; then
    log "pull failed $TAG rc=$RC; retrying once"
    ollama pull "$TAG" >> "$EV/pull-$S.log" 2>&1
    RC=$?
    echo "exit status (retry): $RC" >> "$EV/pull-$S.log"
  fi
  log "pull end $TAG rc=$RC"
  if [ $RC -ne 0 ]; then FAILED_PULL="$FAILED_PULL $TAG"; fi
done
log "failed pulls:${FAILED_PULL:- none}"

# 3. candidates
for TAG in $CANDS; do
  S=$(safe "$TAG")
  mkdir -p "$EV/$S"
  case " $FAILED_PULL " in
    *" $TAG "*)
      log "skip $TAG: pull failed"
      echo "skipped: pull failed (see pull-$S.log)" > "$EV/$S/status.txt"
      continue;;
  esac
  # a. idle gate
  IDLE=0
  for I in $(seq 1 30); do
    ST=$(state)
    if echo "$ST" | grep -q '"operation":{"kind":"idle"}' && echo "$ST" | grep -q '"generation":null'; then
      IDLE=1; break
    fi
    log "busy before $TAG (check $I/30)"
    sleep 60
  done
  if [ $IDLE -ne 1 ]; then
    log "skipped: owner busy $TAG"
    echo "skipped: owner busy" > "$EV/$S/status.txt"
    continue
  fi
  # b. run
  log "run start $TAG"
  perl -e 'alarm shift; exec @ARGV' 5400 bash -c "cd $ROOT/server && exec bun run scripts/timing-study.ts --model '$TAG' --out-dir '$EV/$S/' --measure 1,2,3,4,5" > "$EV/$S/run.log" 2>&1
  RC=$?
  CUT=no
  if [ $RC -eq 142 ] || [ $RC -eq 14 ]; then CUT=yes; fi
  log "run end $TAG rc=$RC cut_short=$CUT"
  echo "exit: $RC; cut short by 90 min limit: $CUT; finished $(ts)" > "$EV/$S/status.txt"
  # c. cut short -> stop
  if [ "$CUT" = "yes" ]; then
    ollama stop "$TAG" >> "$EV/$S/run.log" 2>&1
    log "ollama stop $TAG rc=$? (cut short)"
    echo "ollama stop issued" >> "$EV/$S/status.txt"
  fi
done

# 4. postflight
{
  echo "== /api/ps"; curl -s -m 5 $OLLAMA/api/ps; echo
  echo "== /v1/state"; state; echo
} > "$EV/postflight.txt" 2>&1
log "postflight written"
if [ -n "$RES_NAME" ]; then
  if ! curl -s -m 5 $OLLAMA/api/ps | grep -q "\"name\":\"$RES_NAME\""; then
    log "reloading $RES_NAME at ${RES_CTX:-default}"
    curl -s $OLLAMA/api/generate -d "{\"model\":\"$RES_NAME\",\"keep_alive\":-1,\"options\":{\"num_ctx\":${RES_CTX:-262144}}}" >> "$EV/postflight.txt" 2>&1
    { echo; echo "== /api/ps after reload"; curl -s -m 5 $OLLAMA/api/ps; echo; } >> "$EV/postflight.txt" 2>&1
  else
    log "$RES_NAME still resident; no reload"
  fi
fi

# 5. done
echo "DONE $(ts)" >> "$LOG"
