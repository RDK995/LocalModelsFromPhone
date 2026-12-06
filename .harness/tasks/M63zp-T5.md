TASK M63zp-T5 — make the clean re-run test's "importing starts nothing" check real, and regenerate the evidence folder once

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — one test in a file new to this milestone, with a stated oracle, plus re-running one command.

Goal:
In server/scripts/e2e-dry-run-clean-rerun.test.ts, the test for criterion (b) "importing the script starts nothing" (around lines 30-32) only asserts that a fresh temp dir has no round-log.md. Nothing would ever write there, so the test cannot fail. Replace its body with a check that does fail when importing the script runs it. Then regenerate the evidence folder so it holds exactly one clean-rerun run.

Acceptance Criteria:
- The test imports server/scripts/e2e-dry-run.ts in a way that would observably run the script if its `import.meta.main` guard were removed. A suggested approach: spawn `bun -e "await import('./scripts/e2e-dry-run.ts'); console.log('IMPORTED_OK')"` with cwd server/, and assert: exit code 0, stdout contains IMPORTED_OK, it finishes within about 15 s, and the stdout/stderr contain none of the script's run output (for example no `moved:` line, no "dry run" result message, no "Run 1"). Any equivalent that meets the oracle below is fine.
- Oracle, which you must demonstrate: temporarily remove or bypass the `import.meta.main` guard in e2e-dry-run.ts, run the test file and see this test fail; then restore e2e-dry-run.ts exactly (confirm with `git diff --quiet HEAD -- server/scripts/e2e-dry-run.ts`, exit 0). Report both runs.
  If removing the guard would make the import launch a real dry run that writes to .harness/evidence/e2e/dry-run/ or a long run, keep the Red run short (the spawned process's timeout in the test should kill it) and afterwards delete only files that Red run created; report which.
- The test keeps its name and `M63zp-AC4:` prefix. No other test in the file changes. No other test file changes.
- Then delete the folder .harness/evidence/e2e/dry-run-clean-rerun/ (generated output; an earlier verification run appended a second pair of runs to it) and run `cd server && bun run scripts/e2e-dry-run.ts --clean-rerun` exactly once, so the folder holds two run folders, a round-log.md with exactly two entries (Round 0 and Round 1, both `- Result: pass`) and moved-aside.md. Report its exit code and last lines.

Relevant Files:
- server/scripts/e2e-dry-run-clean-rerun.test.ts
- server/scripts/e2e-dry-run.ts (read; the guard is near line 276; only the temporary Red edit, which must be fully restored)

Files Allowed To Change:
- server/scripts/e2e-dry-run-clean-rerun.test.ts
- .harness/evidence/e2e/dry-run-clean-rerun/ (regenerated)

Constraints:
- Do not change e2e-dry-run.ts (beyond the restored temporary Red edit), test-server.ts, or any other test file. Do not weaken tests.
- Never touch ~/.phone-models or ~/.phone-models-test or ports 7789/7799.
- Do not commit; never git stash, reset or checkout.
- Never run the full suite; never run anything in the background. Bash timeout 600000 ms per call.

Tests:
cd server && bun test scripts/e2e-dry-run-clean-rerun.test.ts
cd server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (including the Red run with the guard removed)
- Test result with counts
- Validation Artifact (.harness/evidence/M63zp-T5-worker.log)
- Unresolved issues
- Result
