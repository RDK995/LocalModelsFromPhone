#!/usr/bin/env bash
# Proves the Python kit: copy to a temp dir, sync, run the four FR63 commands on the empty kit (FR114).
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cp -R "$here/python/." "$tmp/"
cd "$tmp"

echo "+ uv sync"
uv sync

run() {
  local out="$tmp/.out.$1"
  shift
  echo "+ $*"
  set +e
  "$@" >"$out" 2>&1
  local rc=$?
  set -e
  cat "$out"
  echo "exit status: $rc"
  [ "$rc" -eq 0 ] || { echo "FAIL: '$*' exited $rc"; exit 1; }
}

run unit uv run pytest
run typecheck uv run pyright
run lint uv run ruff check
run scenarios uv run behave

grep -Eq '^=+ no tests ran' .out.unit || { echo "FAIL: expected no unit tests to run"; exit 1; }
grep -Eq 'failed' .out.unit && { echo "FAIL: unit failures reported"; exit 1; }
grep -Eq '^0 scenarios passed, 0 failed, 0 skipped' .out.scenarios || { echo "FAIL: expected no scenarios to run"; exit 1; }

echo "PROOF OK: 4 commands exit 0 on the empty kit, no unit tests and no scenarios ran"
