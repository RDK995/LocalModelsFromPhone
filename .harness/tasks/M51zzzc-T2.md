TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — run fixed commands and record their output; no code change.

Goal:
AC88 end-of-batch check for M51zzza-M51zzzc (FR89-FR91): run mobile typecheck and the FULL mobile bun test suite once, in the foreground, and confirm the batch diff changes no server file. Record the outputs as evidence files. Change no source or test file.

Relevant Requirements:
AC88 (.harness/requirements.md lines 1599-1600): End of batch for AC86-AC87: mobile typecheck and the full mobile test suite pass, with counts recorded; no server file changes.

Steps (run each in the FOREGROUND, never in the background; the full mobile suite takes well under 10 minutes):
1. `cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun run typecheck > /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zzzc/typecheck.log 2>&1; echo "exit $?" >> /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zzzc/typecheck.log` (create the directory first with mkdir -p).
2. `cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test > /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zzzc/mobile-full-suite.log 2>&1; echo "exit $?" >> /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M51zzzc/mobile-full-suite.log`
3. `cd /Users/ryankenny/Projects/CodingHarnessv2 && { echo "git diff --stat ce8183c66ee8da1482886efb48bca9c48c7dc5a2 HEAD -- server shared:"; git diff --stat ce8183c66ee8da1482886efb48bca9c48c7dc5a2 HEAD -- server shared; echo "(end; empty above means no server/shared change)"; echo "batch files:"; git diff --stat ce8183c66ee8da1482886efb48bca9c48c7dc5a2 HEAD -- . ':!.harness'; } > .harness/evidence/M51zzzc/batch-diff.log 2>&1`
   (ce8183c is M51zzza's Baseline, the start of the batch.)
4. Report: typecheck exit status; full suite pass / fail / total counts and exit status (copy the summary lines verbatim from the log); whether the server/shared diff is empty; the list of batch files.
If any test fails or typecheck is non-zero: do NOT fix anything. Report the failing test names and the first failure output verbatim and return FAIL.

Acceptance Criteria:
- M51zzzc-AC4: `cd mobile && bun run typecheck` exits 0 and the full mobile `bun test` suite passes, with counts recorded; `git diff <M51zzza Baseline> HEAD -- server` is empty.

Relevant Files:
- mobile/package.json (scripts typecheck, test)

Files Allowed To Change:
- .harness/evidence/M51zzzc/typecheck.log (new)
- .harness/evidence/M51zzzc/mobile-full-suite.log (new)
- .harness/evidence/M51zzzc/batch-diff.log (new)

Constraints:
- Change no source, test or config file. No server restart, no live action. Never git stash, never commit.
- Do not weaken tests.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun run typecheck && bun test

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
