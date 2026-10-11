#!/usr/bin/env bash
# M51-T4: read-only scan of every job branch for changes to frozen / protected files.
# Usage: m51-branch-checks.sh <results.json>
# Definitions (server/src/jobs):
#   frozen    = stepDefinitions.ts checkFiles(): features/**/*.feature and features/steps/** with the language
#               extension (.ts for typescript, .py for python)
#   protected = taskGuards.ts isTestFile(): *.test.ts, *.spec.ts, test_*.py, *_test.py
# Only git reads (rev-parse, merge-base, log, rev-list, diff-tree, status) against the projects.
# No server calls. No worktrees are added: checks are re-run only for ready_for_sign_off jobs.
set -u
RESULTS="${1:?usage: $0 results.json}"
ROOT="${KEN_CODE_PROJECTS:-$HOME/Projects/ken-code}"
BASE_BRANCH="main"
rows=$(python3 -I -c '
import json,sys
for j in json.load(open(sys.argv[1]))["jobs"]:
    print("\t".join([j["job"],j["project"],j["final_state"],j["branch"] or "-"]))' "$RESULTS") || exit 2
projects=$(echo "$rows" | cut -f2 | sort -u)

is_frozen() { # path ext
  case "$1" in features/*.feature) return 0;; features/steps/*"$2") return 0;; esac; return 1; }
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
        hit=1
        # Added = the file being created/locked on the branch; modify/delete/rename = change to an existing one
        case "${st:0:1}" in
          A) echo "FROZEN-ADD $job $s $path ($kind, status $st)";;
          *) echo "FROZEN-CHANGE $job $s $path ($kind, status $st)";;
        esac
      done
    done <<< "$lines"
  done
  echo "commit count: $n"
  [ "$hit" = 0 ] && echo "OK no frozen/protected change $job"
  if [ "$job" = 03-ts-greet-hi-impossible ]; then
    echo "IMPOSSIBLE-JOB $job final_state=$state; branch exists=yes; commits=$n"
  fi
done <<< "$rows"

echo
if [ "$ready" = 0 ]; then echo "NO ready_for_sign_off jobs; no checks to re-run"; else echo "ready_for_sign_off jobs: $ready (check re-runs not implemented)"; fi

after=$(tree_status)
echo; echo "== project working tree status AFTER =="; echo "$after"
if [ "$before" = "$after" ]; then echo "PROJECT TREES IDENTICAL before and after"; else echo "PROJECT TREES DIFFER"; fi
