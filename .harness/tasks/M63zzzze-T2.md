TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "bounded change to the red/green green loop in jobs.ts, modelled on the existing FR200 (2) clash path, with a job-API test using the fake model".

Goal:
In a red/green task's green loop, while one protected red test is in force and the project's unit command is `bun test`, a green check failing at the unit check makes the server run each failing test alone (at most 3, once per protected-file hash per task). If a test passes alone but failed in the full file, the test file leaks state: once per task, green stops, one `red_test_isolation_clash` event is recorded, the test is unprotected and removed, and the task gets a fresh red stage inside the same attempt - before any split or task question, no ladder attempt used.

Relevant Requirements:
- FR201 (1), (2), (4), (5) and AC200 (c): /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 3755-3798 (FR201) and 5437-5444 (AC200). Read them.
- Milestone criterion M63zzzze-AC2 (verbatim): "Through the job API with the fake model, a red/green task whose protected red test has a test that passes alone but fails in the full file gives one red_test_isolation_clash event naming the test, the test removed from protected_tests and the worktree, and a fresh red stage whose feedback names the test and says to reset shared mocks and recorded calls in beforeEach, before any split or task question and without using a ladder attempt; isolation runs are at most 3 per check, once per protected-file hash, and none for a Python project; a second one in the same task takes today's path (AC200 (c), FR201 (1), (2))."

Where the code is:
- server/src/jobs/redIsolation.ts (done in T1, committed 258304c0): `failingTestNames(output)`, `isolationFilter(name)`, `isBunTestRunner(unitCommand)`, `runIsolated({ worktree, testFile, name, unitCommand, timeoutMs })` -> `{ argv, ok, exit_code, output, duration_ms }`, `isolationCheckRecord({ task, result })` -> a CheckRecord, `MAX_ISOLATION_NAMES = 3`. Use them; you may make small additive changes there (keep its tests passing).
- server/src/jobs/jobs.ts: RunContext ~469 (`clashMemory`, `scenarioClashes`), its construction ~2660; the green branch of workTask ~3555-3600: after a failed green check, `const clash = redTest ? await this.scenariosClash(...)`, and on a clash the go-back block (event, `job.protected_tests` filter, `resetJobWorktree(worktree)`, `rmSync` of the test file, `ctx.redTests.delete(task)`, `ctx.clashMemory.delete(task)`, `redTest = null`, `stage = "red"`, red feedback). `scenariosClash` ~3615-3655 shows how project commands are resolved (`this.resolveProject(job.project)`, `project?.commands ?? (python ? PYTHON_COMMANDS : TYPESCRIPT_COMMANDS)`) and how a check record is pushed into job.checks.

Design (follow it; it is the agreed interpretation):
- Add to RunContext: `isolationMemory: Map<PlannedTask, Set<string>>` (protected-file sha256 values already isolation-checked in this task) and `redGoBacks: Set<PlannedTask>` (the task used its one FR201 go-back; T3 will share this flag with the red_test_send_back backstop). Initialise both where RunContext is built.
- Call order after a failed green check: the existing FR200 (2) `scenariosClash` call stays first and exactly as it is. Only when it returned null: call a new private `isolationClash(job, index, ctx, redTest.path, check)`.
- isolationClash returns null unless ALL hold: `check.check === "unit"`; the protected test is in force (an entry in `job.protected_tests` with path === redTest.path; use its sha256); `!ctx.redGoBacks.has(task)` and `!ctx.scenarioClashes.has(task)` (no go-back after an FR200 (2) clash in this task); the resolved unit command passes `isBunTestRunner` (so Python projects never run it); this sha256 is not already in `ctx.isolationMemory.get(task)`. Then: add the sha256 to the memory (before running, so it is once per hash even if nothing leaks); names = `failingTestNames(check.output).slice(0, MAX_ISOLATION_NAMES)`; for each, `runIsolated` on the worktree with the test file and the unit command (pass the same timeout checks use, e.g. CHECK_TIMEOUT_MS if exported from taskChecks.ts), push `isolationCheckRecord(...)` into `job.checks` and save, no `check_failed` event. Leaking names = those with `ok: true`. If none leak -> null. Else `ctx.redGoBacks.add(task)` and return `{ names: leaking, unit: <first 20 lines of check.output> }`.
- On a leak, in the same place as the FR200 (2) go-back and the same way: `this.recordStage` of green as failed is already done above; push one event `{ kind: "red_test_isolation_clash", detail: `task ${index + 1}: ${testFile}: "${name}" passes alone but fails after the other tests; the test goes back to red` }` (several leaking names: each quoted, joined by ", "); remove the test from job.protected_tests; `await resetJobWorktree(worktree)`; `rmSync` the test file; `ctx.redTests.delete(task)`; `ctx.clashMemory.delete(task)`; `redTest = null`; `stage = "red"`; feedback (exact wording may be tidied but must contain each leaking test name, the unit failure lines, the words "share state", an example "a list of calls that is never cleared", and "beforeEach"):
  `${testFile} has tests that share state, so ${testFile} was removed and this is the red stage again.\n${names quoted, joined ", "} passes alone but fails after the other tests in the file.\nThe unit check:\n${unit}\nThe tests share state (for example a list of calls that is never cleared). Reset shared mocks and recorded calls in beforeEach so every test starts clean. Write a new failing test in ${testFile}. When your test fails because the code is missing, send finish.\nEdit form: ${editFormNote(worktree, testFile, 0)}`
  Factor the shared go-back steps into one small private helper used by both the FR200 (2) block and the new one only if the FR200 (2) behaviour and texts stay byte-identical; otherwise duplicate.
- A second leak in the same task (after the go-back, the fresh red test is protected and leaks again): no isolation runs are needed to block it - `redGoBacks` stops it; today's path follows (green keeps failing -> loop guard / turn cap -> ladder -> split -> task question as today).
- Unchanged: every prompt and schema text, the FR200 (2) clash path and its texts, the red checks, the split, the ladder and its counts, the loop guard's rules, the frozen scenarios, the final checks, single (non red/green) tasks.
- If any EXISTING test fails because of the new isolation runs (e.g. it asserts the exact list of job.checks, or a fake runner serves scripted outputs in order), do not edit that test; report it under Unresolved Issues with file:line and the failing assertion.

Acceptance Criteria (new job-API test server/src/http/jobsRedIsolationClash.test.ts, modelled on server/src/http/jobsRedScenariosClash.test.ts and server/src/http/jobsRedGreen.test.ts with the fake model; the project's unit command is a real `bun test` so bun prints real `(fail)` lines - a leaking test file can be plain bun:test, e.g. a module-level `const calls: string[] = []` pushed to by each test and never cleared, with a later test asserting `calls.length` is 1):
- A red/green task whose protected red test has a test that passes alone but fails in the full file gives exactly one `red_test_isolation_clash` event whose detail names the test; at the fresh red turn (observed from the fake model) the test file does not exist in the worktree and is not in `job.protected_tests`; the worker message of that red turn names the test and contains "beforeEach" and "share state"; the isolation runs appear in `job.checks` (argv contains `-t`); no `task_split`, `task_split_skipped` or `task_question` event before the clash event, and the fresh red stage has the same attempt number as the green stage before it (task_stages).
- A protected test file with 4 failing tests that each fail alone too: at most 3 isolation records, no clash event; a later failing green check under the same protected file hash adds no more isolation records.
- A Python project (or any project whose unit command is not `bun test`): no isolation records (this may be a small unit-level test of the gate if a Python job-API test is impractical; say which).
- Second leak in the same task: no second `red_test_isolation_clash` event; the task goes on today's path - assert the concrete event today's code produces (e.g. `loop_guard`, `task_retry`, `task_split`/`task_split_skipped`, or `task_question`), whichever it is.
- Write the new test first and see it fail (red), then implement (green). Existing tests: no existing test file edited; all in the Tests command pass.

Relevant Files:
- server/src/jobs/jobs.ts
- server/src/jobs/redIsolation.ts
- server/src/http/jobsRedScenariosClash.test.ts, server/src/http/jobsRedGreen.test.ts (patterns)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/redIsolation.ts (additive changes, plus the argv de-duplication below)
- server/src/jobs/redIsolation.test.ts (new test cases only; existing cases unchanged)
- server/src/http/jobsRedIsolationClash.test.ts (new)

Constraints:
- Follow existing repository patterns. No new dependencies. No prompt or schema text changes.
- Do not weaken tests: do not edit existing test files; do not change or remove any existing expect line.
- No git commands that change anything (no add, commit, stash, checkout, reset, restore, clean). Never discard uncommitted work; untracked files you did not create (server/src/jobs/orkerTurn.ts, server/scripts/e2e-runner-package.test.ts) and anything under .harness/ are not yours - leave them.
- Never push; never contact 127.0.0.1:7789 (the owner's real server); never use launchctl; never copy tokens anywhere.
- Run tests only in the foreground, at most ~8 files per bun test run; never the full suite; never background a command; no sleep/poll loops.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedIsolationClash.test.ts src/http/jobsRedScenariosClash.test.ts src/http/jobsRedGreen.test.ts src/http/jobsRedEndings.test.ts src/http/jobsCheckOnlyTask.test.ts src/http/jobsLoopGuards.test.ts src/http/jobsLadder.test.ts src/http/jobsRedCrash.test.ts && bun test src/jobs/redIsolation.test.ts src/jobs/redIsolationFixture.test.ts src/jobs/redReplay.test.ts src/jobs/planReplay.test.ts src/jobs/taskRedGreenClimbing.test.ts && bun run typecheck

Return:
- Summary (whether the go-back steps were factored into a helper; where isolationClash is called)
- Files changed
- Tests run
- Test result (pass/fail counts per run)
- Unresolved issues

Previous Attempt(s):
- Attempt 3 (Mid, sonnet): implemented isolationClash in jobs.ts (called in the else of `if (clash)`; RunContext isolationMemory + redGoBacks; go-back duplicated inline, FR200 (2) texts untouched; unit command from task.unit_test_command or commands.unit) and the new server/src/http/jobsRedIsolationClash.test.ts (5 tests, pass alone). The work is in the working tree, uncommitted - start from it, do not redo it. It FAILED: two EXISTING assertions in server/src/http/jobsRedScenariosClash.test.ts (line 219 and line 246, `expect(checksOf(job).slice(0, 10)).toEqual(UNIT_FAIL_FIRST)`) now fail, because the first failing green unit check runs one isolation run of the file's only test ("loud") and adds a `red:fail` record. Milestone criterion M63zzzze-AC4 requires that file to pass UNMODIFIED, so the test must not change; the code must.
- Agreed fix (design decision, follow it): a test can only be harmed by other tests that ran before it in the same file, so isolation runs only for failing tests that have at least one other test result printed before them in the full-file output. Add to redIsolation.ts a pure helper (e.g. `leakCandidates(output): string[]`) that walks bun's `(pass) ...` / `(fail) ...` lines in order (same ANSI/timing stripping as failingTestNames) and returns the failing names that are not the first test result in the output, de-duplicated, first-seen order; isolationClash uses `leakCandidates(check.output).slice(0, MAX_ISOLATION_NAMES)` instead of failingTestNames. When there are no candidates, no isolation run is made (the hash may still be remembered). Add unit tests for the helper: single failing test alone -> []; failing first test followed by others -> []; pass then fail -> [fail name]; ipthuz shape (two passes then one fail) -> the third name. Keep failingTestNames and its tests as they are.
- Also fix the harmless argv duplication: in runIsolated, do not append the test file when the unit command's words already include it (compare after stripping a leading "./"); add a unit test for that.
- Make sure jobsRedIsolationClash.test.ts still exercises a real leak (its leaking test must have another test before it) and that its "4 failing tests -> at most 3 records" case still yields isolation runs (e.g. a passing test first, then 4 failing tests that also fail alone).
- Escalated: tier (Mid -> Top). Attempt 4.
