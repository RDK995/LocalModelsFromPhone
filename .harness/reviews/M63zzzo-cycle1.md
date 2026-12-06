# M63zzzo — Review cycle 1

Diff: `git diff edd161dba1ae45ffb11de6fc4eeb7bd462fc470e 144e1bc3`
Verdict: CHANGES REQUIRED
Scope: SUBSTANTIVE

## Validation (re-run by reviewer at 144e1bc3)

Full output: `.harness/evidence/M63zzzo-review.log`

- Group 1 `src/jobs/redTestShape.test.ts src/jobs/taskRedGreen.test.ts src/jobs/packageInstall.test.ts`: 131 pass / 0 fail
- Group 2 `src/http/jobsRedInstall.test.ts jobsDomTestPreload jobsPackages jobsReactTsconfig`: 22 / 0
- Group 3 `src/http/jobsRedTestShape jobsRedGreen jobsRedGate jobsPlanRedGreen`: 43 / 0
- Group 4 `src/http/jobsLockfileSync jobsInteractionDeps src/jobs/planReplay.test.ts`: 17 / 0
- `bun run typecheck`: exit 0

Whole server suite not run: this session's rules allow only focused groups and the typecheck (owner rule: full suite once at the end of a batch).

## Acceptance criteria

Acceptance Criterion:
M63zzzo-AC1 — titles and bare names next to the test are not out-of-task paths; c0sinu shape gives []; missing src/lib/other.ts and a bare root vite.config.ts are still flagged; inputs not mutated.

Implementation Evidence:
server/src/jobs/redTestShape.ts — TEST_TITLE_PREFIX / EACH_CALL_END / isTestTitle, the `isTitle` flag in stringLiterals, `if (isTitle) continue` in outOfTaskPaths, the bare-name rule in literalCandidate.

Test Evidence:
server/src/jobs/redTestShape.test.ts, describe "outOfTaskPaths (FR185 (2), AC184(a))" (9 tests): c0sinu -> []; describe/it/test titles with .only/.skip/.todo/.each; readFileSync('src/lib/other.ts') flagged; root 'vite.config.ts' flagged; base-name rule; existing-next-to-test rule; slash literal with a task base name still flagged; frozen taskFiles.

Result:
PASS

Acceptance Criterion:
M63zzzo-AC2 — a task file is never named in the out-of-task rejection; when every flagged path is a task file, red is not turned down and an out_of_task_checker_fault event records the dropped paths, not sent to the worker.

Implementation Evidence:
server/src/jobs/redTestShape.ts splitOutOfTaskPaths / outOfTaskDecision; server/src/jobs/taskRedGreen.ts:103-106; server/src/jobs/jobs.ts:3932-3934 (event push).

Test Evidence:
redTestShape.test.ts "splitOutOfTaskPaths" and "outOfTaskDecision" test the pure decision (mixed list names only the non-task path; all-task list gives reason null and the dropped list). No test shows checkRedStage carrying on past the gate with `outOfTaskCheckerFault` set (taskRedGreen.ts:105), and no test shows the `out_of_task_checker_fault` event being recorded or kept out of the worker's feedback (jobs.ts:3932-3934). AC184 (b) says "tests show ... an all-task list records `out_of_task_checker_fault`".

Result:
FAIL

Acceptance Criterion:
M63zzzo-AC3 — through the job API, an allowed npm install then a red finish changing only the test file passes, and package.json/bun.lock stay changed; another changed non-server file is still turned down and reset.

Implementation Evidence:
server/src/jobs/jobs.ts:3505 passes `[...new Set(manifestFiles)]` to checkRed (manifestFiles already holds the MANIFEST_FILES of an allowed install, jobs.ts:3453). The green stage already passes the whole manifestFiles list to guardAndCommit (jobs.ts:3526), so no green change was needed.

Test Evidence:
server/src/http/jobsRedInstall.test.ts: case 1 ends ready_for_sign_off, red_passed, no check_failed, and the task commit holds package.json (with zod), bun.lock and the test file; case 2 rejects with "only the test file ... src/side.ts", does not name package.json, and src/side.ts is gone after the reset. Also taskRedGreen.test.ts "FR185 (1)".

Result:
PASS

Acceptance Criterion:
M63zzzo-AC4 — no existing expect line changed or removed; prompts, FR181/FR183 checks, FR182 specifier/slash rules and FR184 set-up unchanged; plan replay keeps accepted ids; typecheck and focused groups pass with counts.

Implementation Evidence:
`git diff edd161db HEAD -U0 -- '*.test.ts' '*.test.tsx'`: the only removed line is the redTestShape.test.ts import line, widened to add names. Production diff touches only jobs.ts (2 hunks), redTestShape.ts (title/bare-name rule and new split/decision functions) and taskRedGreen.ts (the gate); importCandidate and the slash-literal path are unchanged; no prompt or domTestPreload file is in the diff.

Test Evidence:
Reviewer re-run: 131/0, 22/0, 43/0, 17/0 (planReplay "loses none from the accepted list" passes), typecheck 0.

Result:
PASS

## Findings

Severity:
IMPORTANT

Problem:
The checker-fault path that AC2 / AC184 (b) require tests to show has no test. Only the pure `outOfTaskDecision` is tested. Two pieces of wiring have no test at all: (1) checkRedStage keeping `outOfTaskCheckerFault` and going on to lint/unit when the decision's reason is null, and (2) JobService.checkRed pushing the `out_of_task_checker_fault` event without putting it in the worker's feedback. The milestone record accepts this because "outOfTaskPaths can never return a task file and a test-only hook was not wanted". But no production hook is needed to test it.

Evidence:
server/src/jobs/taskRedGreen.ts:103-106; server/src/jobs/jobs.ts:3932-3934; .harness/milestones.md M63zzzo Follow-ups ("T2 accepted over a strict verifier FAIL ..."); .harness/requirements.md AC184 (b) ("tests show ... an all-task list records `out_of_task_checker_fault` instead of turning red down").

Why it matters:
The acceptance criterion's event-recording clause has no test, so it is not proven. The code is also unreachable from real inputs today. If a later change to outOfTaskPaths starts returning task files, nothing checks that red carries on, that the event is written, or that the worker is not told. A mistake there (for example the `added` spread being lost, or the event text reaching feedback) would ship silently.

Suggested correction:
Recommended: add a test in its own file (so the mock does not leak into other files). Use bun's `mock.module("../jobs/redTestShape", ...)` (or `spyOn` on the module namespace) to make `outOfTaskPaths` return one of the task's files. Assert (a) at checkRedStage level: the result carries `outOfTaskCheckerFault: [<task file>]` and the red stage is not rejected for out-of-task paths; (b) through the job API, if feasible in the same file: the job's events contain `out_of_task_checker_fault` naming the file, and no worker feedback or check_failed event names it. The alternative is to amend AC184 (b) / M63zzzo-AC2 (a requirements change that needs the owner) so that only the pure decision is required to be tested, and record the untested wiring as a known gap. The first option is better: it costs one small test and needs no production change.

Severity:
OPTIONAL

Problem:
Test labels point at the wrong criteria. jobsRedInstall.test.ts names both cases "M63zzzo-AC1", and its header says "AC184 (b)", but they cover M63zzzo-AC3 / AC184 (c). The redTestShape.test.ts describe "outOfTaskDecision (FR185 (3), AC184 (c))" covers AC184 (b).

Evidence:
server/src/http/jobsRedInstall.test.ts header comment and both `it(...)` titles; server/src/jobs/redTestShape.test.ts describe "outOfTaskDecision (FR185 (3), AC184 (c))".

Why it matters:
Anyone tracing a criterion to its test by name lands on the wrong criterion.

Suggested correction:
Rename to "M63zzzo-AC3" / "AC184 (c)" in jobsRedInstall.test.ts and "AC184 (b)" in the outOfTaskDecision describe. Titles only, no assertion changes.

## Architectural drift

None found. The change stays inside C16's existing red-stage files (jobs.ts red wiring, taskRedGreen.ts gate, redTestShape.ts checks) and moves no responsibility.
