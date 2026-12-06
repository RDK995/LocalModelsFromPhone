#!/bin/sh
# T19 repro: behave matches a step by its keyword type (given/when/then; And inherits the one before), cucumber-js does not.
# Runs the run3 04 and 05 approved features (from their records) in a COPY of the m51-py step files, behave --dry-run,
# using the fixture's own venv interpreter read-only (-B: no bytecode written). No model, no server.
# Run: sh /Users/ryankenny/Projects/CodingHarnessv2/.harness/research/M51-run3/repro/T19/behave_keyword.sh
# Exits 0 when the dry run reports exactly the steps the run3 red gate called undefined.
set -eu
HERE=$(cd "$(dirname "$0")" && pwd)
REPO=$(cd "$HERE/../../../../.." && pwd)
PY="$HOME/Projects/ken-code/m51-py/.venv/bin/python"
OUT="$HERE/behave-keyword"
rm -rf "$OUT"
mkdir -p "$OUT/features/steps"
cp "$HERE/fixtures/m51-py/features/steps/greet_steps.py" "$OUT/features/steps/"
for j in 04-py-farewell 05-py-greet-shout; do
  python3 -I -c 'import json,sys; print(json.load(open(sys.argv[1]))["approved_scenarios"]["feature"], end="")' \
    "$REPO/.harness/evidence/M51/run3/records/$j.json" > "$OUT/features/$j.feature"
done
# Steps of the run3 05 feature, each put first-undefined in its own scenario (dry run marks later steps "untested").
cat > "$OUT/features/t19-and-under-when.feature" <<'FEAT'
Feature: T19 keyword probe built from run3 05 steps
  Scenario: And under When
    Given the name "Ken"
    When I greet them
    And the name "Ken"

  Scenario: Then with a when-phrase
    Given the name "Ken"
    When I greet them
    Then I greet them
FEAT
cd "$OUT"
for j in 04-py-farewell 05-py-greet-shout t19-and-under-when; do
  echo "== $j (behave --dry-run)"
  PYTHONPATH="$HERE/fixtures/m51-py/src" PYTHONDONTWRITEBYTECODE=1 "$PY" -B -m behave --dry-run --no-summary --format plain "features/$j.feature" > "$j.out" 2>&1 || true
  grep -n "undefined\|You can implement" "$j.out" | head -20 || true
done
# Claims: run3 04 -> `Given the greeting is "Greeting"` undefined (library has it only as @then).
grep -q 'Given the greeting is "Greeting" ... undefined' 04-py-farewell.out
# run3 05 -> first step `Given the greeting is "Hello, Ken!"` undefined; every later step is only "untested"
# (the run3 red gate nonetheless listed `the name "Ken"` / `I greet them` as undefined: it counts noresult/untested as undefined).
grep -q 'Given the greeting is "Hello, Ken!" ... undefined' 05-py-greet-shout.out
# behave's own undefined-step snippets for run3 05 name the keyword types it could not match:
grep -q "@when(u'the name \"Ken\"')" 05-py-greet-shout.out
grep -q "@then(u'the name \"Ken\"')" 05-py-greet-shout.out
# Probe: `And the name "Ken"` under When is undefined (library has it only as @given); `Then I greet them` is undefined (only @when).
grep -q "@when(u'the name \"Ken\"')" t19-and-under-when.out
grep -q "@then(u'I greet them')" t19-and-under-when.out
# The snippet behave prints for an undefined step imports behave.api.pending_step (run3 06 attempt 3 imported exactly that).
grep -q 'from behave.api.pending_step import StepNotImplementedError' 04-py-farewell.out
echo OK
