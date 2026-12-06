TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "one call of the existing domPreloadForTest at workTask's attempt start after a reset, proven by a new job-API test".

Goal:
FR207 (1) "Test set-up back at the start of an attempt": in `workTask` (server/src/jobs/jobs.ts), when the attempt puts the protected red test back after a reset, or `ctx.restorePackages` is true, the server calls `domPreloadForTest(job, index, worktree, testFile)` right after `restoreAllowedPackages` and before the first worker prompt is built, and adds its files to the attempt's manifest files, so the happy-dom preload, the jest-dom matcher preload (bunfig.toml entry + test/jest-dom.ts) and the jest-dom types are in place for the worker's first `check`.

Relevant Requirements:
- /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 3984-4024 (FR207; read (1), (3), (4)) and lines 5711-5718 (AC206 (a), (c)).
- Behaviour, precisely:
  - Where: workTask (~3346). Today, at the attempt start: `let redTest = redGreen ? ctx.redTests.get(task) ?? null : null; if (redTest) { ...writeFileSync(redTest.content) }` then `const restored = ctx.restorePackages ? await this.restoreAllowedPackages(...) : {...}; ctx.restorePackages = false;`. Capture whether the restore was needed BEFORE clearing ctx.restorePackages. Condition for the new call: `redTest !== null` (the protected test was put back) OR the ctx.restorePackages flag was true at the attempt start. Call `await this.domPreloadForTest(job, index, worktree, testFile)` right after restoreAllowedPackages, before ladderNotes/messages are built.
  - Its returned `files` go into the attempt's manifest files the same way restored.files do (find how `restored.files` / `manifestFiles` are used in workTask and do the same, deduplicated), so the task commit accepts them.
  - Events: exactly what domPreloadForTest records today (it records nothing when everything is already set). Do not add a new event kind. Prompt: unchanged — do not add the call's `feedback` to the first prompt (FR207 (3): every prompt unchanged). Do not change domPreloadForTest, setUpDomTestPreload, setUpJestDomMatchers, setUpJestDomTypesForImport, restoreAllowedPackages or the happy-dom/jest-dom files and texts.
  - Not taken: an extra call before every worker unit check. Keep the existing red/green finish and turn-cap finish calls (~3622, ~3646, ~3712) exactly as they are.
  - Unchanged: an attempt with no reset and no protected test put back records no extra events; MAX_TASK_TURNS, the split, the ladder, FR206's restore and prompt line, every schema.

Acceptance Criteria:
- New job-API test file server/src/http/jobsFreshRetryTestSetup.test.ts (model it on server/src/http/jobsPackagesRestore.test.ts, jobsJestDomMatchers.test.ts and jobsSplitReset.test.ts: scripted fake model, fake runners in limits) showing:
  (a) a fresh retry (the ladder's second retry, `task_retry_fresh`) of a green-stage red/green TypeScript task whose protected test uses `toHaveTextContent` (jest-dom matcher) has test/jest-dom.ts and the bunfig.toml matcher preload (and the happy-dom screen preload when the test imports Testing Library) present in the worktree before the first worker request of that attempt (assert inside the fake model's handler for that request, or by the files' presence/events at that point), and the worker's unit check in that attempt does not report "toHaveTextContent is not a function" (it may be simulated the way existing jest-dom tests simulate the check);
  (b) the same after a split (the sub-task's first attempt after the split reset);
  (c) an attempt with no reset (the task's first green attempt directly after red) records no extra dom_test_preload_* events compared with today (count the events).
  Red first: run the new test before implementing and keep the failing output in .harness/evidence/M63zzzzk-T1-worker-red.log.
- Existing tests pass with assertions unchanged, in foreground groups of at most 8 files:
  (group A) src/http/jobsFreshRetryTestSetup.test.ts src/http/jobsJestDomMatchers.test.ts src/http/jobsDomTestPreload.test.ts src/http/jobsJestDomTypes.test.ts src/http/jobsPackagesRestore.test.ts src/http/jobsSplitReset.test.ts src/http/jobsSplitFreshLadder.test.ts src/http/jobsLadder.test.ts
  (group B) src/http/jobsRedGreen.test.ts src/http/jobsRedSendBack.test.ts src/http/jobsTurnCapFinish.test.ts src/http/jobsWorkerActions.test.ts
  If an existing test's made-up model answers must change (assertions unchanged), that is allowed — list each edit (file:line, old/new) in your return. If any existing expect line would have to change, stop and return BLOCKED with the file:line and why.
- `cd server && bun run typecheck` exits 0.

Relevant Files:
- server/src/jobs/jobs.ts (workTask ~3346-3400; domPreloadForTest ~4192; restoreAllowedPackages ~4118; climbLadder resets ~2946, ~2985 setting ctx.restorePackages; red/green finish ~3622/3646; turn-cap finish ~3712)
- server/src/jobs/domTestPreload.ts (read only)
- server/src/http/jobsPackagesRestore.test.ts, jobsJestDomMatchers.test.ts, jobsSplitReset.test.ts (test patterns)

Files Allowed To Change:
- server/src/jobs/jobs.ts (workTask only)
- server/src/http/jobsFreshRetryTestSetup.test.ts (new)
- existing job-API test files only for made-up model answer edits with assertions unchanged (list each)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not introduce dependencies. Do not weaken tests.
- Built red, green, refactor.
- Hard rules (no exception): never push; make no git commits, branch switches or worktree changes in the main tree (the orchestrator commits); never commit on or switch to main/master. Never run git stash, git reset --hard, git checkout -- <path>, git restore, git clean, or anything that discards uncommitted work; the tree has others' uncommitted files under .harness/evidence/, reports/, research_notes/, server/fixtures/, server/src/jobs/orkerTurn.ts and server/scripts/e2e-runner-package.test.ts — leave them alone. Never restart the owner's server com.harness.server, never use launchctl; only GET requests to 127.0.0.1:7789 (you have no reason to make any); 127.0.0.1:7799 is a test server, leave it alone. No shell polling: no while/until loops, no sleep-and-check; run each command once in the foreground with a timeout (up to 10 minutes); never background a test run. Never copy tokens into any file, log or message. Do not run the full server suite; at most ~8 test files per bun test run. Write your validation output to .harness/evidence/M63zzzzk-T1-worker.log.
- Only one other task (archiving text in .harness/milestones.md) runs at the same time; it does not touch server/.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsFreshRetryTestSetup.test.ts src/http/jobsJestDomMatchers.test.ts src/http/jobsDomTestPreload.test.ts src/http/jobsJestDomTypes.test.ts src/http/jobsPackagesRestore.test.ts src/http/jobsSplitReset.test.ts src/http/jobsSplitFreshLadder.test.ts src/http/jobsLadder.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
