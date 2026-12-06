TASK

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: run fixed end-of-batch commands and save their output; no code change.

Goal:
Produce the end-of-batch evidence for AC99 (M51zzzn-AC4): run the mobile typecheck, the full mobile test suite, and a check that nothing under server/ or shared/ changed since M51zzzm's Baseline, saving all output to .harness/evidence/M51zzzn-T2-batch.log with the counts.

Relevant Requirements:
.harness/requirements.md AC99; milestone M51zzzn-AC4 in .harness/milestones.md.

Acceptance Criteria:
- M51zzzn-AC4 (evidence part): `cd mobile && bun run typecheck` exits 0; full `cd mobile && bun test` exits 0 with pass/fail counts recorded; `git diff --stat 562e3eb742bb4f0ca2bac4e59a8177c2a2e3c08f HEAD -- server shared` is empty.

Relevant Files:
- mobile/package.json (scripts: "typecheck": "tsc --noEmit", "test": "bun test")

Files Allowed To Change:
- .harness/evidence/M51zzzn-T2-batch.log (create)

Constraints:
- Change no source or test file. If anything fails, do not fix it: record the failing test names and output and return FAIL.
- Run everything in the foreground (the mobile suite takes about a minute or two); never in the background.
- Do not weaken tests.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun run typecheck && bun test; then cd /Users/ryankenny/Projects/CodingHarnessv2 && git diff --stat 562e3eb742bb4f0ca2bac4e59a8177c2a2e3c08f HEAD -- server shared

Return:
- Summary
- Files changed
- Tests run (each command with its exit status)
- Test result (typecheck exit; suite pass/fail/test-file counts; server/shared diff output)
- Unresolved issues
