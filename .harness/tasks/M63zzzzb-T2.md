TASK

Tier: Mid (sonnet). Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "wire an existing pure option through checkRedStage and the job service, plus one event; several files, clear test oracle".

Goal:
Make the job path's red check use the certain-only out-of-task rule (FR197 (1), (2)). T1 (commit cb367ad1) already added `outOfTaskVerdict` in server/src/jobs/redTestShape.ts and the opt-in `outOfTask: "certain_only"`, `laterJobFiles` inputs and `outOfTaskWarnings` result on `redContentCheck` in server/src/jobs/redContent.ts. Read those first. This task threads them through `checkRedStage` and `JobService.checkRed`, and records one `red_out_of_task_warning` event per red attempt.

Relevant Requirements:
- FR197 (1), (2), (5): /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 3579-3606 (read them). AC196 (b), (c): lines 5276-5283.
- Milestone criteria M63zzzzb-AC1, -AC2 (job path), -AC3: .harness/milestones.md section "## M63zzzzb —".

Design (decided; implement this):
1. server/src/jobs/taskRedGreen.ts: `checkRedStage` input gains optional `outOfTask?: "certain_only"` and `laterJobFiles?: ReadonlyMap<string, number>`, passed straight to `redContentCheck`. `RedResult` gains optional `outOfTaskWarnings?: string[]`, copied from the content result exactly like `outOfTaskCheckerFault` is today (present only when non-empty, carried on both the turned-down and the passing returns). Without the new inputs, behaviour is unchanged.
2. A small exported pure helper (put it in server/src/jobs/redTestShape.ts beside outOfTaskVerdict) `laterJobFileOwners(requests: readonly string[], firstJobNumber: number): Map<string, number>`: for each later job's planned request text (requests[i] is job number firstJobNumber + i), every whole path token in it -> that job number (first job wins). A whole path token is a whitespace-separated word, with surrounding quotes/backticks/brackets and trailing punctuation (.,;:!?) stripped, that contains a "/" or ends in a file extension (e.g. "src/api/users.ts", "App.css", "`server/index.ts`"); keys are canonical (pathKey). Words like "e.g." or "v1.2"? Keep it simple: require the last segment to match /^[^.\s]+(\.[A-Za-z0-9]+)+$/ with a letter in the extension, or a "/" plus such a last segment. Unit-test it in the new test file below.
3. server/src/jobs/jobs.ts `checkRed` (~line 3953): pass `outOfTask: "certain_only"` always, and `laterJobFiles` when the job belongs to a feature (`job.feature`, 1-based `job.feature.index`) and a later-requests source is available. Source: a new optional field on `JobModelOptions` (the `models` constructor argument of JobService) `laterJobRequests?: (featureId: string, index: number) => string[]` returning the planned requests of the feature plan's jobs after job `index` (plan.jobs.slice(index).map((j) => j.request)), so laterJobFiles = laterJobFileOwners(laterJobRequests(job.feature.id, job.feature.index), job.feature.index + 1). Wire it in server/src/http/jobRoutes.ts where JobService is built (a FeatureStore named `featureStore` is already there, ~line 90): `laterJobRequests: (id, index) => featureStore.get(id)?.plan?.jobs.slice(index).map((j) => j.request) ?? []` (guard plan.too_big / missing plan like other code does). When `result.outOfTaskWarnings?.length`, push one event `{ at: now(), kind: "red_out_of_task_warning", detail: `task ${taskIndex + 1}: ${task.test_file ?? ""} reads ${result.outOfTaskWarnings.join(", ")}, which no task owns; let through` }` right after the out_of_task_checker_fault event. The warning text is never put in any message to the worker. If the Job event `kind` is a typed union, add the new kind to it.
4. The existing `out_of_task_checker_fault` event is unchanged.

Acceptance Criteria:
- New job-API test server/src/http/jobsRedOutOfTaskWarning.test.ts (bun:test; copy the setup style of server/src/http/jobsRedTestShape.test.ts and server/src/http/jobsOutOfTaskFault.test.ts, using made-up model answers as they do) proves through the job path:
  * a red test reading an unowned missing file (no other task owns it) is NOT turned down: the job goes on past red (no check_failed event for out of task), exactly one `red_out_of_task_warning` event with the detail text above is recorded for that red attempt, and no worker request/prompt contains the warned path's warning text (check the recorded model requests the existing tests inspect);
  * a red test reading a file owned by another task of the plan IS still turned down with the reason containing " (they belong to task N)" (as jobsRedTestShape.test.ts:257-259 does today; that existing test must keep passing unchanged);
  * if feasible with the existing harness for feature-linked jobs, a job whose feature plan has a later job naming a file in its request is turned down with " (they belong to job N)"; if a feature-linked job is not practical to set up in a job-API test, prove it instead with a focused unit test of the jobs.ts helper path (e.g. construct the JobService with `laterJobRequests` and a job carrying `feature`), and say in Unresolved issues which you did.
- Unit tests for laterJobFileOwners in server/src/jobs/redOutOfTaskCertain.test.ts (append a new describe; do not change T1's existing tests there), and a checkRedStage test that `outOfTaskWarnings` is carried (may go in the same file or the new job-API test).
- Every existing test listed in Tests passes with NO edit to any existing test file (other than appending to redOutOfTaskCertain.test.ts, which is this milestone's new file).
- `cd server && bun run typecheck` exits 0.

Relevant Files:
- server/src/jobs/taskRedGreen.ts (checkRedStage ~50-95, RedResult ~40-48)
- server/src/jobs/jobs.ts (checkRed ~3953-4000; JobModelOptions interface — grep it; Job event kinds type — grep "out_of_task_checker_fault")
- server/src/http/jobRoutes.ts (~85-105)
- server/src/jobs/redContent.ts, server/src/jobs/redTestShape.ts (T1's code), server/src/jobs/featureStore.ts (FeaturePlan.jobs: { title; request; builds_on }[] ~line 31)
- Tests to read for style: server/src/http/jobsRedTestShape.test.ts, server/src/http/jobsOutOfTaskFault.test.ts

Files Allowed To Change:
- server/src/jobs/taskRedGreen.ts
- server/src/jobs/jobs.ts
- server/src/jobs/redTestShape.ts
- server/src/http/jobRoutes.ts
- server/src/jobs/redOutOfTaskCertain.test.ts (append only)
- server/src/http/jobsRedOutOfTaskWarning.test.ts (new)
- (if the Job type lives elsewhere, e.g. server/src/jobs/jobStore.ts or types file, that one file, for the event kind only — say which)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. Do not change prompts or model schemas.
- Do not edit any existing test file (redOutOfTaskCertain.test.ts: append only). Do not weaken tests.
- No new dependencies. Red, green, refactor: write the new tests first and see them fail.
- No git commands that change anything (no add, commit, stash, checkout, reset, restore, clean). Leave other uncommitted files alone (server/src/jobs/orkerTurn.ts, server/scripts/e2e-runner-package.test.ts, .harness/evidence/** are not yours; if typecheck fails only because of one of them, report it). Another worker may be editing server/scripts/e2e-runner.ts at the same time; do not touch it.
- Do not contact 127.0.0.1:7789. Run tests in the foreground only, never backgrounded.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRedOutOfTaskWarning.test.ts src/http/jobsRedTestShape.test.ts src/http/jobsOutOfTaskFault.test.ts src/http/jobsRedGreen.test.ts src/http/jobsRedGate.test.ts src/http/jobsRedCrash.test.ts && bun test src/jobs/redOutOfTaskCertain.test.ts src/jobs/taskRedGreen.test.ts src/jobs/redContent.test.ts src/jobs/redTestShape.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
