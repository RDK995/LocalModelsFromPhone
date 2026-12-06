TASK  M51zi-T1 — every plan-check reject reason says how to fix the plan, and a later task that only adds new test files for code an earlier task changes is sent back

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new validation rule plus wording on all ten reject paths in validatePlan with unit tests; the test-only-task rule needs a careful definition (file classes, existence, earlier task), more than mechanical".

Goal:
Run 8 (owner decision 2026-10-18, AC55): job 01 was told twice its plan was wrong but not how to fix it; job 04 put code in task 1 and a test-only task 2 after it, which can never fail first. Change `validatePlan` in server/src/jobs/taskPlan.ts (l.72-139) so that:

A. Every reason it returns states the fault AND how to fix it. Keep every existing reason text exactly as it is today (existing tests use toContain on it) and APPEND the fix sentence after it. Use this wording (template variables as in the existing code):
  1. l.87 not JSON -> append ` Reply with only the JSON plan and no other text.`
  2. l.92 shape -> append ` Reply with one JSON object whose "tasks" list holds at least one task.`
  3. l.106 missing fields -> append ` Give task ${n} all four fields with those types.`
  4. l.110 file count -> append ` Give task ${n} 1 to ${MAX_TASK_FILES} files: list the file it changes, or move extra files into another task.`
  5. l.114 bad path -> append ` Use a path relative to the project folder, such as "src/name.ts", with no "..".`
  6. l.120 unit command not allowed -> append (after `${checked.reason}`) ` Use one of the allowed unit test commands named in the instructions.`
  7. l.126-127 test file missing -> append ` Add "${file}" to task ${n}'s files, or run a test file that already exists.`
  8. l.132 scenario not approved -> append ` Use the exact name of an approved scenario, or remove "${s}" from task ${n}.`
  9. l.136 scenario not covered -> append ` Add "${name}" to the scenarios of the task that delivers it.`
  Exactly one space between the existing text and the appended sentence.

B. New reject rule (FR68 within AC55): a task k (k >= 2) is a "test-only task that follows its code" when
  - every entry of task k's files is a test file per `isTestFile` (server/src/jobs/taskGuards.ts:47-50; import it — check there is no import cycle; if there is, move nothing and instead copy the predicate into taskPlan.ts as a non-exported helper with a comment naming the original), AND
  - every one of those test files is NEW: it does not exist yet in the worktree (same existence check the code already uses at l.124: `pathInsideWorktree(f, wt) && existsSync(resolve(wt, f))` means it exists) AND no earlier task j < k lists it in its files (compare with stripDotSlash). A test file an earlier task already creates is not new for task k — the existing M51ze API test server/src/http/jobsPlanTestFile.test.ts plans task 1 = ["src/kit/farewell.py", "tests/test_farewell.py"] then task 2 = ["tests/test_farewell.py"] and that plan MUST stay accepted, AND
  - some earlier task j < k (well-formed, i.e. one that passed the l.99-107 field check) lists at least one file that is NOT a test file. Use the nearest such j (largest j < k).
  Then push exactly:
  `Task ${k} only adds the new test file(s) ${list} for code that task ${j} changes; a test added after its code cannot fail first. Put a new test in the same task as the code it tests: list it in task ${j}'s files, have task ${j}'s unit_test_command run it, and move task ${k}'s scenarios to task ${j}.`
  where `${list}` is the test files each in double quotes, joined with ", ".
  NOT rejected by this rule: task 1 holding only new test files; a test-only task whose files include a test file that already exists; a test-only task where every earlier task lists only test files; a task listing a code file and its new test together (the accepted shape).
  Export a planning-prompt sentence next to UNIT_TEST_FILE_RULE (l.55):
  `export const NEW_TEST_SAME_TASK_RULE = "A new test goes in the same task as the code it tests, never in a later task on its own.";`
  with a one-line doc comment like UNIT_TEST_FILE_RULE's. Do NOT wire it into jobs.ts (a later task does that).

Relevant Requirements:
AC55 (.harness/requirements.md l.1079-1083); FR68 plan check (grep "FR68" in .harness/requirements.md). Milestone M51zi in .harness/milestones.md (search "## M51zi").

Acceptance Criteria (this task's part):
- M51zi-AC1 (unit part): a plan whose later task only adds a new test file for code an earlier task changes is rejected with a reason containing "Put a new test in the same task as the code it tests"; a plan with each new test in the same task as its code is accepted.
- M51zi-AC2 (unit part): every reject path returns a reason that states how to fix the plan; a test per reject path asserts the fix wording.
- M51zi-AC3 (part): existing plan-check tests still pass unchanged.

Tests to add, in server/src/jobs/taskPlan.test.ts, in a NEW `describe("validatePlan fix wording and test-only tasks (M51zi)")` (name each test with its AC id, e.g. `test("M51zi-AC2: ...")`):
- AC2: one test per reject path 1-9 above, each asserting the reason contains the appended fix sentence (with variables filled in), and still contains the original fault text.
- AC1: rejected — task 1 files ["src/farewell.ts"], task 2 files ["src/farewell.test.ts"] (not on disk) -> reason contains `Task 2 only adds the new test file(s) "src/farewell.test.ts" for code that task 1 changes` and `Put a new test in the same task as the code it tests`. Python variant: ["greet/farewell.py"] then ["tests/test_farewell.py"].
- AC1: accepted — one task with files ["src/farewell.ts", "src/farewell.test.ts"] and unit_test_command running that test -> ok: true.
- AC1 not rejected: task 1 = ["src/farewell.ts", "src/farewell.test.ts"], task 2 = ["src/farewell.test.ts"] (earlier task already lists it); task 1 test-only new file (plus valid scenarios coverage); task 2 test-only but its test file exists on disk (use the existing temp-worktree setup in the file); every earlier task lists only test files.
Use the file's existing helpers (task(), opts, temp worktree) where they fit; extend them only additively.

Relevant Files:
- server/src/jobs/taskPlan.ts (whole file, ~140 lines)
- server/src/jobs/taskPlan.test.ts (145 lines; helpers l.1-20; describe("validatePlan") l.21; M51ze describe l.85-136)
- server/src/jobs/taskGuards.ts l.40-60 (isTestFile) — read only
- server/src/jobs/jobs.ts l.1290-1390 (how validatePlan reasons reach the planner retry) — read only

Files Allowed To Change:
- server/src/jobs/taskPlan.ts
- server/src/jobs/taskPlan.test.ts (ADD tests; do not alter or remove existing tests or assertions)
- .harness/evidence/M51zi-T1-worker.log (your log: commands run and their output tails)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies.
- Do not weaken, delete or edit any existing test or assertion anywhere. If an existing test fails because of your change, do not edit it — report under Unresolved issues and return FAIL.
- Red first: write the new tests, run them and see them fail, then implement.
- No server run, no model call, nothing under ~/Projects/ken-code or ~/.phone-models.
- Do not use git stash; do not commit (the orchestrator commits). Do not change files under .harness/ except your worker log.
- The full server suite takes ~16 minutes, over the 10-minute shell cap: never run plain `bun test` with no files. Run the focused files below in the foreground.

Tests:
cd server && bun test src/jobs/taskPlan.test.ts src/http/jobsPlanTestFile.test.ts src/http/jobsPlanAllowList.test.ts src/http/jobsAllowList.test.ts src/http/jobsLadder.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
