TASK — M51zzs T3 (Cheap / haiku, reason_code BOUNDED_LOW_RISK: run existing test suites in groups and record counts)

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: run the existing full server suite as foreground groups plus typecheck and record counts; no code change.

Goal:
Run the full server `bun test` suite once, in FOREGROUND groups each under the 10-minute shell limit, plus the server
typecheck, and record the group commands, pass/fail counts and exit statuses. This is the end-of-batch full suite for
M51zzs (tasks T1, T1b, T2 changed server/src/jobs/libraryStepReplacement.ts, jobs.ts, jobStore.ts and server tests).

Relevant Requirements:
M51zzs-AC3 in .harness/milestones.md: "End of batch: the full server `bun test` suite passes, run as foreground groups
whose counts are recorded (never in the background, one group per turn), plus typecheck; the mobile suite passes if
the milestone changed mobile files." The milestone changed NO mobile files
(`git diff --name-only 59fc5bb HEAD -- mobile` is empty), so the mobile suite is NOT required; do not run it.

Acceptance Criteria:
- Every *.test.ts file under server/ (excluding node_modules) is run exactly once across the groups; the union of the
  group file lists equals the discovered file list (save both and show they match).
- Every server group exits 0 with 0 failures; total pass/fail counts are summed in a summary.
- `cd server && bun run typecheck` exits 0.

Method (previous batches did exactly this; see .harness/tasks/M51zzr-T6.md and .harness/evidence/M51zzr/suite2/ for
the shape):
- cd /Users/ryankenny/Projects/CodingHarnessv2/server
- mkdir -p ../.harness/evidence/M51zzs/suite
- List files: find . -name '*.test.ts' -not -path './node_modules/*' | sort > ../.harness/evidence/M51zzs/suite/server-suite-files.txt
- Split into groups of <= 8 files (group-files-NN). Run each group in the FOREGROUND, ONE Bash call per group, as
  perl -e 'alarm shift; exec @ARGV' 570 bun test $(cat ../.harness/evidence/M51zzs/suite/group-files-NN) 2>&1 | tee ../.harness/evidence/M51zzs/suite/group-NN.log ; echo "exit ${PIPESTATUS[0]}" | tee ../.harness/evidence/M51zzs/suite/group-NN.exit
  (use the Bash tool timeout 600000). Never use run_in_background, never background with &, never poll, never run
  two groups in one call.
- Note: server/src/http/jobsRedGate.test.ts and server/src/http/jobsRedGatePython.test.ts are slow (real tsc +
  cucumber-js); keep them in a small group of their own. A test that times out is a FAIL, not a pass.
- Write .harness/evidence/M51zzs/suite/full-suite-summary.md: HEAD sha, one row per group (files, pass, fail, exit,
  seconds), totals, typecheck exit status, and the file-list reconciliation.
- If any test fails, re-run that one file alone once (foreground) to see whether it fails alone, record both, and
  report FAIL with the failing test names and assertion messages. Do NOT change any source or test file to make it pass.

Relevant Files:
- server/ (tests only, read-only)

Files Allowed To Change:
- .harness/evidence/M51zzs/suite/ (new files only)

Constraints:
- Do not change any source or test file. Do not weaken tests. No live action (do not contact 127.0.0.1:7789 or the
  Mac's running server), no server restart.
- Do not touch .harness/evidence/M51zzi/. Never git stash, never commit, never reset/checkout.

Tests:
The grouped server run above (every group exit 0, 0 fail), plus cd server && bun run typecheck.

Return:
- Summary
- Files changed
- Tests run (each group command)
- Test result (per-group counts and exits, totals, typecheck)
- Unresolved issues
