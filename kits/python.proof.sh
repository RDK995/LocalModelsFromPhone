#!/usr/bin/env bash
# Proves the Python kit: copy to a temp dir, sync, run the four FR63 commands.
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

grep -Eq '^=+ 1 passed' .out.unit || { echo "FAIL: expected exactly 1 unit test pass"; exit 1; }
grep -Eq 'failed' .out.unit && { echo "FAIL: unit failures reported"; exit 1; }
grep -Eq '^1 scenario passed, 0 failed' .out.scenarios || { echo "FAIL: expected exactly 1 passing scenario"; exit 1; }

echo "PROOF OK: 4 commands exit 0, 1 unit test and 1 scenario passed"
