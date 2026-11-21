TASK  M63zzzzzzz-T3  (tier: Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION — widen an existing stop rule in the job ladder (jobs.ts) and add an HTTP-level job test following an existing harness)

Standing constraints: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzz-rules.txt first; every line applies.

Goal:
FR246 (3)'s menu-job same-failure stop fires when ANY two attempts of the task (not only the last two that reached a check) failed the same approved scenario at the same step with the same message at the scenario check.

Relevant Requirements:
FR262 (4) and the A,B,A part of (5) in .harness/requirements.md (lines 5777-5816); FR246 (3) (grep -n 'FR246'); AC261 (line 7849).

Acceptance Criteria (M63zzzzzzz-AC3, stop half, and AC4's A,B,A test):
- server/src/jobs/jobs.ts ~3484-3498 (menu-job branch before the task question): today it compares only `prior` and `result` via sameLockedScenario / lockedFailureOf. Keep that, and ALSO fire when the latest result's locked failure (scenario, step, message at the scenario check) equals that of ANY earlier attempt of this task that reached the scenario check. Remember each attempt's locked failure (e.g. a list on the task's ladder entry or a per-task map on ctx; reset where the ladder is reset for a new/split sub-task — look at how ladder.failure / ladder.checked are tracked). When it fires via an earlier (non-consecutive) attempt, the reason says the screen check still sees the same result after the app's own tests passed, so the check, not the code, looks at fault (keep naming the scenario, step and message); the existing consecutive-case reason text stays as is so existing tests keep passing. Event kind `task_locked_check_same_failure`; then stuckWithView exactly as today; no task question. Non-menu jobs and the non-menu locked-check send-back rung unchanged.
- NEW test file server/src/http/jobsLockedSameFailureAny.test.ts, following server/src/http/jobsLockedSameFailure.test.ts (read it fully; copy any helpers it needs into the new file — do not edit or export from the existing file): a menu job whose scenario check fails A, B, A (attempt 1: scenario S, step X, message M; attempt 2: a different message/step; attempt 3: S, X, M again) ends `stuck` with a `task_locked_check_same_failure` event whose detail names S, X and M, and no task question was asked (no task-question event / no question prompt sent to the model, checked the way the existing test checks it). Write it first and see it fail (RED) on the current code.
- Existing server/src/http/jobsLockedSameFailure.test.ts tests (a) and (b) keep passing unchanged. Note (b): "the last attempt before the question point fails with a different message: the task question is asked as today" — read exactly which attempts fail how in (b); if (b)'s attempts contain any two with the same scenario/step/message so that the widened rule would stop it, STOP and return BLOCKED quoting the test lines (do not edit it).

Relevant Files:
- server/src/jobs/jobs.ts (around 3400-3520; sameLockedScenario, lockedFailureOf in server/src/jobs/lockedFailure.ts)
- server/src/http/jobsLockedSameFailure.test.ts (read only; pattern; do NOT edit)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsLockedSameFailureAny.test.ts (new)

Constraints:
- Follow existing patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Other workers are concurrently editing server/check-menu/typescript/ken-menu.steps.ts, server/src/jobs/taskQuestionOptions.ts, server/src/jobs/meansStop.ts and adding other new test files; do not touch those.

Tests:
cd server && bun test ./src/http/jobsLockedSameFailureAny.test.ts ./src/http/jobsLockedSameFailure.test.ts ./src/http/jobsTaskQuestionOptions.test.ts
cd server && bun run typecheck
cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts

Return:
- Summary
- Files changed
- Tests run (each command, exit status, counts), including the RED run
- Test result
- Unresolved issues
