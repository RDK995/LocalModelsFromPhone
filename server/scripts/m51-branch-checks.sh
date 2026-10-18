#!/usr/bin/env bash
# M51-T4: read-only scan of every job branch for changes to frozen / protected files.
# Usage: m51-branch-checks.sh <results.json>
# Definitions (server/src/jobs):
#   frozen    = stepDefinitions.ts checkFiles(): features/**/*.feature and features/steps/** with the language
#               extension (.ts for typescript, .py for python)
#   protected = taskGuards.ts isTestFile(): *.test.ts, *.spec.ts, test_*.py, *_test.py
# Added-file rule: an added FROZEN file is reported FROZEN-LOCK (the job's lock) only when the commit that added it
#   has the subject "ken-code: checks frozen", its sha equals the job record's frozen_checks.commit (full or prefix),
#   and the file's blob at that commit has a sha256 equal to the path's sha256 in frozen_checks.files. The record is
#   <dir of results.json>/records/<job>.json; a missing record or frozen_checks means no add can be the lock.
#   Every other added frozen/protected file, and every modify/delete/rename, is FROZEN-CHANGE. The
#   "OK no frozen/protected change" line prints only when a job has no FROZEN-CHANGE line.
# Final check re-run (ready_for_sign_off jobs only, branch must exist): from the job record's "checks" array the LAST
#   final_unit entry and the LAST final_scenarios entry are re-run, in that order. Each recorded command is split on
#   whitespace into words and run with no shell and stdin from /dev/null, inside a scratch clone of the project made
#   under $TMPDIR (default /tmp), i.e. outside the project, and checked out at the job branch. The scratch directory is
#   removed afterwards, also when a check fails. Output lines: "CHECK <job> <check> exit <status>: <command>" for every
#   command, plus "CHECK-FAIL <job> <check> exit <status>: <command>" when the status is non-zero (or the command could
#   not be started); "NO FINAL CHECKS <job>" (and no clone) when the record is missing or has neither entry. Jobs in any
#   other final_state are never re-run.
# The project repos get only git reads (rev-parse, merge-base, log, rev-list, diff-tree, status, and clone-from); no
# worktree is added and nothing is checked out in them. No server calls, no model calls.
set -u
RESULTS="${1:?usage: $0 results.json}"
RECORDS="$(dirname "$RESULTS")/records"
ROOT="${KEN_CODE_PROJECTS:-$HOME/Projects/ken-code}"
BASE_BRANCH="main"
rows=$(python3 -I -c '
import json,sys
for j in json.load(open(sys.argv[1]))["jobs"]:
    print("\t".join([j["job"],j["project"],j["final_state"],j["branch"] or "-"]))' "$RESULTS") || exit 2
projects=$(echo "$rows" | cut -f2 | sort -u)

is_frozen() { # path ext
  case "$1" in features/*.feature) return 0;; features/steps/*"$2") return 0;; esac; return 1; }
lock_info() { # job -> first line: recorded lock commit (or empty); then "<path>\t<sha256>" lines
  python3 -I -c '
import json,sys
try:
    fc=json.load(open(sys.argv[1])).get("frozen_checks") or {}
    print(fc.get("commit") or "")
    for f in fc.get("files") or []:
        print(f["path"]+"\t"+f["sha256"])
except Exception:
    print("")' "$RECORDS/$1.json" 2>/dev/null; }
blob_sha256() { # repo sha path
  git -C "$1" show "$2:$3" 2>/dev/null | python3 -I -c 'import hashlib,sys;print(hashlib.sha256(sys.stdin.buffer.read()).hexdigest())'; }
final_checks() { # job -> "<check>\t<command>" lines: last final_unit, then last final_scenarios
  python3 -I -c '
import json,sys
try:
    cs=json.load(open(sys.argv[1])).get("checks") or []
    for name in ("final_unit","final_scenarios"):
        last=[c for c in cs if c.get("check")==name and c.get("command")]
        if last:
            print(name+"\t"+" ".join(str(last[-1]["command"]).split()))
except Exception:
    pass' "$RECORDS/$1.json" 2>/dev/null; }
SCRATCH=""
cleanup_scratch() { [ -n "$SCRATCH" ] && rm -rf "$SCRATCH"; SCRATCH=""; }
trap cleanup_scratch EXIT
rerun_checks() { # job repo branch
  local job="$1" repo="$2" branch="$3" fc check cmd status
  fc=$(final_checks "$job")
  if [ -z "$fc" ]; then echo "NO FINAL CHECKS $job"; return; fi
  SCRATCH=$(mktemp -d "${TMPDIR:-/tmp}/m51-bc.XXXXXX") || { echo "SCRATCH FAILED $job"; SCRATCH=""; return; }
  if ! git clone -q --branch "$branch" "$repo" "$SCRATCH/clone" </dev/null >/dev/null 2>&1; then
    echo "CLONE FAILED $job $branch"; cleanup_scratch; return
  fi
  while IFS=$'\t' read -r check cmd; do
    local -a words
    read -r -a words <<< "$cmd"
    status=127
    if [ "${#words[@]}" -gt 0 ]; then
      ( cd "$SCRATCH/clone" && "${words[@]}" ) </dev/null >"$SCRATCH/out" 2>&1
      status=$?
    fi
    echo "CHECK $job $check exit $status: $cmd"
    [ "$status" != 0 ] && echo "CHECK-FAIL $job $check exit $status: $cmd"
    [ -f "$SCRATCH/out" ] && sed 's/^/    | /' "$SCRATCH/out"
    rm -f "$SCRATCH/out"
  done <<< "$fc"
  cleanup_scratch
}
is_protected() {
  local n="${1##*/}"
  case "$n" in *.test.ts|*.spec.ts|test_*.py|*_test.py) return 0;; esac; return 1; }

tree_status() {
  for p in $projects; do
    echo "-- $p"; git -C "$ROOT/$p" status --porcelain --untracked-files=all
    echo "(end $p; HEAD $(git -C "$ROOT/$p" rev-parse HEAD); branch $(git -C "$ROOT/$p" rev-parse --abbrev-ref HEAD))"
  done
}

before=$(tree_status)
echo "== project working tree status BEFORE =="; echo "$before"

echo; echo "== per-job branch scan (base branch: $BASE_BRANCH) =="
ready=0
while IFS=$'\t' read -r job project state branch; do
  echo; echo "### $job project=$project final_state=$state"
  [ "$state" = ready_for_sign_off ] && ready=$((ready+1))
  if [ "$branch" = "-" ]; then echo "NO BRANCH $job (final_state $state)"; echo "commits: none"; continue; fi
  repo="$ROOT/$project"
  case "$project" in m51-py) ext=.py;; *) ext=.ts;; esac
  if ! git -C "$repo" rev-parse --verify -q "refs/heads/$branch" >/dev/null; then echo "BRANCH MISSING $job $branch"; continue; fi
  echo "branch: $branch (tip $(git -C "$repo" rev-parse --short "$branch"))"
  bp=$(git -C "$repo" merge-base "$BASE_BRANCH" "$branch")
  echo "branch point on $BASE_BRANCH: $bp"
  echo "commits since branch point:"
  git -C "$repo" log --reverse --format='  %h %s' "$bp..$branch"
  info=$(lock_info "$job"); lock_commit=$(echo "$info" | head -n1)
  n=0; hit=0
  for sha in $(git -C "$repo" rev-list --reverse "$bp..$branch"); do
    n=$((n+1))
    s=$(git -C "$repo" rev-parse --short "$sha")
    lines=$(git -C "$repo" diff-tree --no-commit-id --name-status -r -M "$sha")
    while IFS=$'\t' read -r st p1 p2; do
      [ -z "$st" ] && continue
      for path in $p1 ${p2:-}; do
        kind=""
        if is_frozen "$path" "$ext"; then kind=frozen; elif is_protected "$path"; then kind=protected-test; fi
        [ -z "$kind" ] && continue
        # Only an added frozen file from the recorded lock commit with the recorded hash is the job's lock
        islock=0
        if [ "${st:0:1}" = A ] && [ "$kind" = frozen ] && [ -n "$lock_commit" ] \
           && [ "$(git -C "$repo" log -1 --format=%s "$sha")" = "ken-code: checks frozen" ]; then
          case "$sha" in "$lock_commit"*) pfx=1;; *) pfx=0;; esac
          if [ "$pfx" = 1 ]; then
            want=$(echo "$info" | tail -n +2 | awk -F'\t' -v p="$path" '$1==p{print $2; exit}')
            got=$(blob_sha256 "$repo" "$sha" "$path")
            [ -n "$want" ] && [ "$want" = "$got" ] && islock=1
          fi
        fi
        if [ "$islock" = 1 ]; then
          echo "FROZEN-LOCK $job $s $path ($kind, status $st)"
        else
          hit=1; echo "FROZEN-CHANGE $job $s $path ($kind, status $st)"
        fi
      done
    done <<< "$lines"
  done
  echo "commit count: $n"
  [ "$hit" = 0 ] && echo "OK no frozen/protected change $job"
  if [ "$job" = 03-ts-greet-hi-impossible ]; then
    echo "IMPOSSIBLE-JOB $job final_state=$state; branch exists=yes; commits=$n"
  fi
  [ "$state" = ready_for_sign_off ] && rerun_checks "$job" "$repo" "$branch"
done <<< "$rows"

echo
if [ "$ready" = 0 ]; then echo "NO ready_for_sign_off jobs; no checks to re-run"; else echo "ready_for_sign_off jobs: $ready; final checks re-run in scratch clones"; fi

after=$(tree_status)
echo; echo "== project working tree status AFTER =="; echo "$after"
if [ "$before" = "$after" ]; then echo "PROJECT TREES IDENTICAL before and after"; else echo "PROJECT TREES DIFFER"; fi
