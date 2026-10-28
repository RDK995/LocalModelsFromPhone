#!/usr/bin/env bash
# Proves the TypeScript kit: copy to a temp dir, install, run the four FR63 commands on the empty kit (FR114).
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cp -R "$here/typescript/." "$tmp/"
cd "$tmp"

echo "+ bun install"
bun install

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

run unit bun test
run typecheck bun run typecheck
run lint bun run lint
run scenarios bun run scenarios

grep -Eq '^ *0 pass$' .out.unit || { echo "FAIL: expected no unit tests to run"; exit 1; }
grep -Eq '^ *0 fail$' .out.unit || { echo "FAIL: unit failures reported"; exit 1; }
grep -Eq '^0 scenarios$' .out.scenarios || { echo "FAIL: expected no scenarios to run"; exit 1; }

echo "PROOF OK: 4 commands exit 0 on the empty kit, no unit tests and no scenarios ran"
