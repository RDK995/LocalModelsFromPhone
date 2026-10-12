#!/bin/sh
# M51 T18 repro (read-only git queries): what changed in the scenario-proposal path between the three live runs.
# Run: sh /Users/ryankenny/Projects/CodingHarnessv2/.harness/research/M51-run3/repro/T18/proposal-path-diffs.sh
G="git -C /Users/ryankenny/Projects/CodingHarnessv2"
fail=0
check() { if [ "$2" = yes ]; then echo "OK   $1"; else echo "CLAIM-FAILED $1"; fail=1; fi; }
[ -z "$($G diff 6b36c3f HEAD -- server/)" ] && a=yes || a=no
check "no server/ change between run3's server commit 6b36c3f and HEAD" $a
[ -z "$($G diff 6cdaa80 6b36c3f -- server/src/jobs/scenarios.ts)" ] && a=yes || a=no
check "scenarios.ts (schema, validator, renderer) identical between rerun 6cdaa80 and run3 6b36c3f" $a
d=$($G diff 6cdaa80 6b36c3f -- server/src/jobs/jobs.ts)
echo "$d" | grep -q '^-.*Reuse the existing step phrases\|^+.*Reuse the existing step phrases\|^[-+].*concrete example values' && a=no || a=yes
check "proposal system prompt unchanged between rerun and run3" $a
echo "$d" | grep -q '^+.*job.stuck = { reason, failing_check: "scenario_proposal"' && a=yes || a=no
check "rerun->run3 proposal-path change is the stuck-view fill-in (M51d T2, d9ca831)" $a
d=$($G diff 4090970 6cdaa80 -- server/src/jobs/jobs.ts)
echo "$d" | grep -q '^+.*concrete example values taken from the owner' && a=yes || a=no
check "run1->rerun added the 'concrete example values ... Goodbye, Ken!' prompt sentence (M51b T1, 4705e46)" $a
$G diff 4090970 6cdaa80 -- server/src/jobs/scenarios.ts | grep -q '^-.*validate\|^+.*validate' && a=no || a=yes
check "run1->rerun scenarios.ts change touches no validation code (extractStepPatterns refactor only)" $a
[ $fail -eq 0 ] && echo "ALL CLAIMS HOLD"
exit $fail
