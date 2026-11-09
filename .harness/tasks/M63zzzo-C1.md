TASK

Tier: Mid (sonnet) — routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new test file using bun module mocking through checkRedStage and the job API; production code must not change; mock leakage across files must be contained"

Goal:
Add tests (test-only, no production change) proving the FR185 (3) checker-fault path that review cycle 1 Finding 1 says is unproven: when outOfTaskPaths returns one of the task's own files, (a) checkRedStage does NOT turn red down for out-of-task paths and its result carries `outOfTaskCheckerFault: [<that task file>]`; (b) through the job API, the job's events contain an `out_of_task_checker_fault` event naming that file, and no `check_failed` event and no worker feedback / prompt sent to the fake model names that dropped path as out of task.

Relevant Requirements:
FR185 (3), AC184 (b), M63zzzo-AC2 in .harness/milestones.md (## M63zzzo). Review finding: .harness/reviews/M63zzzo-cycle1.md, Finding 1 (IMPORTANT) — read it; it suggests bun's `mock.module("../jobs/redTestShape", ...)` (or spyOn on the module namespace) in a test file of its own.

Background (the orchestrator's reading; verify it):
- server/src/jobs/taskRedGreen.ts ~lines 100-106: `outside = outOfTaskPaths(...)`; `decision = outOfTaskDecision(testFile, outside, input.taskFiles, input.fileOwners)`; `if (decision.dropped.length > 0) added = { ...added, outOfTaskCheckerFault: decision.dropped }`; `if (decision.reason !== null) return { ok:false, ... }`. Otherwise it goes on to lint and unit run.
- server/src/jobs/jobs.ts ~lines 3932-3934: `if (result.outOfTaskCheckerFault?.length) job.events.push({ kind: "out_of_task_checker_fault", ... })`.
- Today outOfTaskPaths never returns a task file, so the path is only reachable by mocking outOfTaskPaths.
- Existing job-API patterns for a red/green job with a fake model: server/src/http/jobsRedInstall.test.ts, server/src/http/jobsRedTestShape.test.ts. Existing checkRedStage unit patterns: server/src/jobs/taskRedGreen.test.ts.

Acceptance Criteria:
- A NEW test file (suggested name server/src/http/jobsOutOfTaskFault.test.ts; one file may hold both the checkRedStage-level and the job-API tests, or use two new files) that:
  (a) at checkRedStage level: with outOfTaskPaths mocked to return a task file, the result has `outOfTaskCheckerFault` equal to that task file and is not rejected with the out-of-task reason (it reaches the normal red outcome, e.g. ok: true for a failing-for-the-right-reason test, or at least a reason that is not the out-of-task one — prefer asserting ok: true);
  (b) through the job API: the job's events include `out_of_task_checker_fault` whose detail names the task file; no `check_failed` event mentions it; nothing sent to the fake model after red names it as out of task (check the fake model's received messages).
- Contain the module mock: make the mock wrap the real implementation (import the real module first, e.g. `import * as real from "../jobs/redTestShape"` captured before `mock.module`, or copy the functions) and only add the task file when the testFile/source is this test's unique sentinel (so if bun leaks the mock to another file in the same process, behaviour there is unchanged). Verify containment: run the new file in the same `bun test` invocation as src/jobs/redTestShape.test.ts and src/jobs/taskRedGreen.test.ts and confirm those still pass with their normal counts (131 pass for group 1 alone).
- The test must FAIL if the wiring is broken: show it by temporarily (locally, not left in the tree) commenting out the `outOfTaskCheckerFault` spread in taskRedGreen.ts or the event push in jobs.ts and seeing the new test fail, then restore exactly (git diff of production files must be empty at the end). Report what you observed.
- No existing test file is changed; no production file is changed.

Relevant Files:
- server/src/jobs/taskRedGreen.ts (read only)
- server/src/jobs/jobs.ts (read only; ~3900-3945)
- server/src/jobs/redTestShape.ts (read only)
- server/src/http/jobsRedInstall.test.ts, server/src/http/jobsRedTestShape.test.ts, server/src/jobs/taskRedGreen.test.ts (patterns, read only)
- .harness/reviews/M63zzzo-cycle1.md

Files Allowed To Change:
- server/src/http/jobsOutOfTaskFault.test.ts (new)
- server/src/jobs/taskRedGreenOutOfTaskFault.test.ts (new, only if you split the checkRedStage-level test out)

Constraints:
- Follow existing repository patterns. No new dependencies (no downloads needed).
- Do not change any production file or any existing test. If you conclude the wiring is actually wrong (a production change is needed), stop and return BLOCKED with evidence.
- Do not weaken tests.
- Run bun tests only in the foreground, one bun test process at a time, never backgrounded, groups of at most ~8 files. Never touch 127.0.0.1:7789, never launchctl. No git stash / reset --hard / checkout -- / restore / clean (restore the temporary breakage by editing it back). Do not commit. Leave other uncommitted/untracked files alone.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsOutOfTaskFault.test.ts && bun test src/http/jobsOutOfTaskFault.test.ts src/jobs/redTestShape.test.ts src/jobs/taskRedGreen.test.ts src/jobs/packageInstall.test.ts && bun test src/jobs/planReplay.test.ts && bun run typecheck
(add src/jobs/taskRedGreenOutOfTaskFault.test.ts to the first two invocations if you create it)

Return:
- Summary (incl. how the mock is contained and what the temporary-breakage check showed)
- Files changed
- Tests run
- Test result
- Unresolved issues
