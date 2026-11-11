TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — three exact number edits and one comment in one test file, values stated below, settled by the named test.

Goal:
Make server/src/http/jobsCheckOnlyTask.test.ts pass after M63zzzzl T1 (FR208). The file's shared `toSplit` replies are already edited (uncommitted, keep that edit): the one task now spends each of its three red attempts with TWO bare finishes (the first is sent back inside the attempt, the second ends it), so the split is reached after 6 worker turns instead of 3. Two worker-turn counts in the file encode exactly the old behaviour FR208 replaces (one bare finish ended a red attempt), so they move by +3. This is applied under the owner's 2026-11-08 standing rule (.harness/requirements.md, "## Open Questions": a test that checks exactly the old behaviour a milestone replaces may be updated).

Make exactly these edits and no others (line numbers at the time of writing):
1. line 142 comment: "// 3 turns before the split, then 4 for the build task (red, then green); the keeps-working-only task gets none"
   -> "// 6 turns before the split (two no-test-change finishes per red attempt, FR208), then 4 for the build task (red, then green); the keeps-working-only task gets none"
2. line 147: `expect(workerRequests().length).toBe(7);` -> `expect(workerRequests().length).toBe(10);`
3. line 165: `expect(workerRequests().length).toBe(9);` -> `expect(workerRequests().length).toBe(12);`
4. line 166: `const turn = workerRequests()[7];` -> `const turn = workerRequests()[10];`  (the first turn of task 2: 6 split turns + 4 build-task turns)

Keep the existing uncommitted edit on line 118 (`toSplit` with six `finish` entries).

Acceptance Criteria:
- Every test in jobsCheckOnlyTask.test.ts passes.
- `git diff -U0 -- server/src/http/jobsCheckOnlyTask.test.ts` shows only the toSplit line, the comment, and the three lines above. No other expect line, test name, timeout or helper changed.
- If the tests still fail after these edits, do NOT change any other assertion: report the test name and the observed values under Unresolved Issues and return FAIL.

Relevant Files:
- server/src/http/jobsCheckOnlyTask.test.ts
- server/src/jobs/jobs.ts (read only; red finish branch near "red_no_test_change")

Files Allowed To Change:
- server/src/http/jobsCheckOnlyTask.test.ts

Constraints:
- Do not change any production code. Do not introduce dependencies.
- Run tests only in the foreground with the command below; never background; no polling loops; no full suite.
- Never git stash/reset/restore/clean/checkout -- <path>. Do not commit.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsCheckOnlyTask.test.ts

Return:
- Summary
- Files changed
- Edit list (file:line, old -> new)
- Tests run
- Test result
- Unresolved issues
