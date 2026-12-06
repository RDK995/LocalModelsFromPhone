TASK — M51zzr T6 (Cheap / haiku, reason_code BOUNDED_LOW_RISK: run existing test suites in groups and record counts)

Goal:
Run the full server `bun test` suite once, in FOREGROUND groups each under the 10-minute shell limit, plus the mobile
suite and both typechecks, and record the group commands, pass/fail counts and exit statuses. This is the end-of-batch
full suite for M51zzq + M51zzr, re-run after T5 applied the owner-approved edits to four old tests (the first run, T3,
at 05a1b47, had 1525 pass / 5 fail in those four files; see .harness/evidence/M51zzr/suite/full-suite-summary.md).

Relevant Requirements:
M51zzr-AC3 in .harness/milestones.md: "End of batch (M51zzq + M51zzr): the full server `bun test` suite passes, run as
foreground groups whose counts are recorded (never in the background, one group per turn), plus typecheck; the mobile
suite passes if the batch changed mobile files." The batch DID change mobile files (git diff --name-only
529160287d8c3fd6f469744d4c6508f21ea7c9cb HEAD -- mobile: mobile/src/app-routing/jobsScreens.structure.test.ts,
mobile/src/app/job/[id].tsx, mobile/src/ui/jobsScreen.test.ts, mobile/src/ui/jobsScreen.ts), so the mobile suite IS
required.

Acceptance Criteria:
- Every *.test.ts file under server/ (excluding node_modules) is run exactly once across the groups; the union of the
  group file lists equals the discovered file list (save both and show they match).
- Every server group exits 0 with 0 failures; total pass/fail counts are summed in a summary.
- `cd server && bun run typecheck` exits 0.
- `cd mobile && bun test` exits 0 with 0 failures (counts recorded; if it would exceed ~9 minutes, split it into
  foreground groups the same way), and `cd mobile && bun run typecheck` exits 0.

Method (previous batches did exactly this; see .harness/archive/M51zzl.md line 33 and .harness/evidence/M51zzl/ for
the shape):
- cd /Users/ryankenny/Projects/CodingHarnessv2/server
- mkdir -p ../.harness/evidence/M51zzr/suite2
- List files: find . -name '*.test.ts' -not -path './node_modules/*' | sort > ../.harness/evidence/M51zzr/suite2/server-suite-files.txt
- Split into groups of <= 8 files (group-files-NN). Run each group in the FOREGROUND, ONE Bash call per group, as
  perl -e 'alarm shift; exec @ARGV' 570 bun test $(cat ../.harness/evidence/M51zzr/suite2/group-files-NN) 2>&1 | tee ../.harness/evidence/M51zzr/suite2/group-NN.log ; echo "exit ${PIPESTATUS[0]}"
  (use the Bash tool timeout 600000). Never use run_in_background, never background with &, never poll, never run
  two groups in one call.
- Note: server/src/http/jobsRedGate.test.ts and server/src/http/jobsRedGatePython.test.ts are slow (real tsc + cucumber-js); keep it in a small group. Report its
  pass line; a test that times out is a FAIL, not a pass.
- Write .harness/evidence/M51zzr/suite2/full-suite-summary.md: HEAD sha, one row per group (files, pass, fail, exit,
  seconds), totals, typecheck exit statuses (server and mobile), mobile counts, and the file-list reconciliation.
- If any test fails, re-run that one file alone once (foreground) to see whether it fails alone, record both, and
  report FAIL. Do NOT change any source or test file to make it pass.

Relevant Files:
- server/ and mobile/ (tests only, read-only)

Files Allowed To Change:
- .harness/evidence/M51zzr/suite2/ (new files only)

Constraints:
- Do not change any source or test file. Do not weaken tests. No live action (do not contact 127.0.0.1:7789 or the
  Mac's running server), no server restart.
- Do not touch .harness/evidence/M51zzi/. Never git stash, never commit, never reset/checkout.

Tests:
The grouped server run above, plus cd server && bun run typecheck, plus cd mobile && bun test && bun run typecheck.

Return:
- Summary
- Files changed
- Tests run (each group command)
- Test result (per-group counts and exits, totals, mobile counts, typechecks)
- Unresolved issues
