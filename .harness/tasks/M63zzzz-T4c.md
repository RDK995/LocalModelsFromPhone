TASK M63zzzz-T4c — the run table shows a "Resumed from" column

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — one new cell in an existing pure table builder, value read from a report line that already exists; three owner-agreed assertion edits stated exactly; settled by the run-table test file.

Goal:
In server/scripts/e2e-run-table.ts add a "Resumed from" column to the main run table (FR198 (5), last clause of M63zzzz-AC4).
1. In HEADERS insert "Resumed from" immediately BEFORE "fix_kind" (so it becomes the 12th of 13 headers; fix_kind stays last).
2. In buildRow's `cells` array insert, immediately before `str(diagnosis?.fix_kind)`, the value of the run's report.md line `- Resumed from: <run id> at job N task M` — use the existing `reportField(report, "Resumed from")` helper (check it returns the text after "- Resumed from: "; if it does not match that line, add the smallest helper that does). Empty string when the line is absent (fresh runs). The value passes through the same `.map(cell)` as every other cell.
3. In server/scripts/e2e-run-table.test.ts change EXACTLY these three lines and no other existing line (owner OK recorded 2026-11-10, "Yes, 12 to 13 (Recommended)" and "Yes, update both (Recommended)"):
   - line 111 `expect(width).toBe(12);` -> `expect(width).toBe(13);`
   - line 134 `expect(c.length).toBe(12);` -> `expect(c.length).toBe(13);`
   - line 136 `expect(c[11]).toBe("code and\\|prompt more");` -> `expect(c[12]).toBe("code and\\|prompt more");`
   (Line numbers are as of HEAD 3d40aff1; confirm the text before editing.)
4. ADD a new test (new `test(...)` block appended in the same file, or a new file server/scripts/e2e-run-table-resumed.test.ts — prefer the new file if the existing helpers can be reproduced simply; otherwise append in the same file without touching existing lines): a run whose report.md contains `- Resumed from: 2026-11-10T10-31-13-818Z-9hursh at job 1 task 2` has cell index 11 equal to `2026-11-10T10-31-13-818Z-9hursh at job 1 task 2` and the header has "Resumed from" at index 11 and "fix_kind" at index 12; a run without that line has an empty cell at index 11.

Relevant Requirements:
FR198 (5) in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (search "[FR198]"); M63zzzz-AC4 in .harness/milestones.md section "## M63zzzz" (lines ~3498-3573), and the "Unblocked 2026-11-10" follow-up there.

Acceptance Criteria:
- Header row has 13 cells; "Resumed from" directly before "fix_kind"; fix_kind is still the last column (existing `.at(-1)` assertions at ~:86-87 still pass unchanged).
- Resumed run -> the "Resumed from" cell holds the report line's value; fresh run -> empty cell.
- git diff of server/scripts/e2e-run-table.test.ts against HEAD shows only the three changed lines listed above (plus any appended new test lines); no other existing expect line changed or removed anywhere.
- Tests command passes.

Relevant Files:
- server/scripts/e2e-run-table.ts (buildRow, HEADERS, reportField)
- server/scripts/e2e-run-table.test.ts
- server/scripts/e2e-runner.ts:499 (where the report line is written; read only)

Files Allowed To Change:
- server/scripts/e2e-run-table.ts
- server/scripts/e2e-run-table.test.ts (only the three lines above, plus appended new tests)
- server/scripts/e2e-run-table-resumed.test.ts (new, optional)

Constraints:
- Follow existing patterns. No new dependencies. No other existing assertion changes; if any other existing test breaks, STOP and report it under Unresolved issues — do not edit it.
- Nothing under server/src/** changes. Do not touch ~/.phone-models-test, ~/.phone-models, .harness/**, reports/**, research_notes/**, server/fixtures/**.
- Stay on branch m63zzzz-resume-from-saved-run. Never push, never commit, never switch branches; never git stash / reset --hard / checkout -- <path> / restore / clean. Leave others' uncommitted files alone.
- No shell polling loops; run commands once in the foreground, never background test runs. Never copy tokens anywhere. Only GET to 127.0.0.1:7789; never restart com.harness.server or use launchctl. Do not start the e2e fix-loop driver.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-run-table.test.ts scripts/e2e-run-table-resumed.test.ts scripts/e2e-driver.test.ts scripts/e2e-driver-core.test.ts && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts && bun run typecheck
(If you append the new test in e2e-run-table.test.ts instead of a new file, drop scripts/e2e-run-table-resumed.test.ts from the first command.)

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
