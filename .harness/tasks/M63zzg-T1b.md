TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK - adding assertions the packet states to an existing test; implementation already verified correct by mutation.

Goal:
Close the one remaining coverage gap the verifier found in T1 (attempt 4): M63zzg-AC2's clause "folders not named as run ids (driver, dry-run, practice, stdout) are skipped" is only asserted for `driver`. In /Users/ryankenny/Projects/CodingHarnessv2/server/scripts/e2e-run-table.test.ts, in the existing test "M63zzg-AC2: missing or malformed files give empty cells..." (around lines 95-110), make sure the fixture creates folders named `driver`, `dry-run`, `practice` and `stdout` (each containing a plausible report.md so a non-skipping implementation would emit a row for it), and add assertions that the output has no table row for any of them: e.g. every line starting with `| ` after the header divider starts with `| 2026-`, and `expect(out).not.toContain("dry-run")`, `not.toContain("practice")`, `not.toContain("stdout")` (adjust if those words could legitimately appear elsewhere in the output; they must not appear as a row).

Relevant Requirements:
FR153 (1) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (~line 2034-2040); AC151 (b).

Acceptance Criteria:
- M63zzg-AC2 (skip clause): a test assertion fails if any of driver, dry-run, practice or stdout produces a row. Prove it: temporarily replace the run-folder filter in server/scripts/e2e-run-table.ts with one that only excludes `driver`, confirm the test fails, then restore the file byte for byte (check with `git diff --no-index` against a copy you saved first, or cmp) — the final e2e-run-table.ts must be unchanged.

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/server/scripts/e2e-run-table.test.ts
- /Users/ryankenny/Projects/CodingHarnessv2/server/scripts/e2e-run-table.ts (read only, except the temporary mutation that must be restored)

Files Allowed To Change:
- server/scripts/e2e-run-table.test.ts (add fixture folders and assertions only)

Constraints:
- Keep every existing assertion unchanged; only add.
- Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Another worker edits server/scripts/e2e-driver.ts, server/scripts/e2e-driver.test.ts and .harness/e2e/routine.md concurrently; do not touch them or anything else.
- Do not commit. Never git stash, git reset --hard, git checkout -- <path>, git restore, git clean. Never push; never touch 127.0.0.1:7789 or launchctl. No background commands, no sleep/poll loops.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-run-table.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
