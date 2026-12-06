TASK — M51zzl T2 (Cheap / haiku, reason_code BOUNDED_LOW_RISK: run an existing test suite in groups and record counts)

Goal:
Run the full server `bun test` suite once, in FOREGROUND groups each under the 10-minute shell limit, and record the
group commands, pass/fail counts and exit statuses. This is the end-of-batch full suite for M51zzj-M51zzl.

Relevant Requirements:
M51zzl-AC3 in .harness/milestones.md: "End of batch (M51zzj-M51zzl): the full server bun test suite passes, run as
foreground groups whose counts are recorded (never in the background), and the mobile suite passes if any batch
milestone changed mobile files." No mobile files changed in the batch (git diff --name-only 03d7a0a HEAD shows only
server/ and .harness/), so the mobile suite is NOT required; do not run it.

Acceptance Criteria:
- Every *.test.ts file under server/ (excluding node_modules) is run exactly once across the groups; the union of the
  group file lists equals the discovered file list (save both and show they match).
- Every group exits 0 with 0 failures; the total pass/fail counts are summed in a summary.
- `cd server && bun run typecheck` exits 0.

Method (the previous batch did exactly this; see .harness/archive/M51zzb.md lines 43-48 for the shape):
- cd /Users/ryankenny/Projects/CodingHarnessv2/server
- List files: find . -name '*.test.ts' -not -path './node_modules/*' | sort > ../.harness/evidence/M51zzl/server-suite-files.txt
- Split into groups of <= 8 files. Run each group in the FOREGROUND, one Bash call per group, as
  perl -e 'alarm shift; exec @ARGV' 570 bun test <files...> 2>&1 | tee ../.harness/evidence/M51zzl/group-NN.log ; echo "exit ${PIPESTATUS[0]}"
  (use the Bash tool timeout 600000). Never use run_in_background, never background with &, never poll.
- Write .harness/evidence/M51zzl/full-suite-summary.md: HEAD sha, one row per group (files, pass, fail, exit, seconds),
  totals, typecheck exit status, and the file-list reconciliation.
- If any test fails, re-run that one file alone once to see whether it fails alone, record both, and report FAIL. Do
  NOT change any source or test file to make it pass.

Relevant Files:
- server/ (tests only, read-only)

Files Allowed To Change:
- .harness/evidence/M51zzl/ (new files only)

Constraints:
- Do not change any source or test file. Do not weaken tests. No live action (do not contact 127.0.0.1:7789 or the Mac).
- Never git stash, never commit.

Tests:
The grouped run above, plus cd server && bun run typecheck.

Return:
- Summary
- Files changed
- Tests run (each group command)
- Test result (per-group counts and exits, totals)
- Unresolved issues
