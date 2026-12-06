TASK M63zzzzv-T4 (tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK: tighten assertions in two NEW test files from assertions stated here; no production code)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzv-rules.txt first and follow it exactly. The owner OK in it does not apply: no EXISTING (pre-milestone) test file may change.

Goal:
Make three checks in T2's new tests real (independent verifier found them weak):
1. server/src/http/jobsSplitNoScenarios.test.ts: the "sub-task 1 ran no scenario run" check filters job.checks by `/cucumber|features\//`, but the TypeScript project's scenario command is `bun run scenarios` (server/src/jobs/createProject.ts:29), so the filter cannot see a scenario run. Change it to detect the actual scenario command the job runs (find how a scenario run is recorded in the job's checks/events — e.g. grep jobs.ts for where the scenario command is run and recorded — and match that, e.g. a regex including `bun run scenarios`). Then prove the check can fail: temporarily (in your scratch run only) confirm that the same filter matches sub-task 2's scenario run or a scenario run in a neighbour test such as jobsSplitReset.test.ts's job — report the evidence; do not leave any temporary change.
2. Same file: the "carries on to sub-task 2" assertion reads a "task 2:" event from the same snapshot that the wait returned on for task 1 committed (timing-dependent). Wait instead (with the file's existing waitUntil helper) until a "task 2:" event or a later state appears, then assert.
3. server/src/jobs/planAcceptSplitScenarios.test.ts: the plan-mode case guards its expectations with `if (r.ok)`. Assert `expect(r.ok).toBe(true)` first and drop the guard (narrow the type as the file's other cases do).

Relevant Requirements:
- .harness/requirements.md lines 4430-4466 (FR218 (2)); milestone M63zzzzv AC3: "a split sub-task left with no scenarios runs its unit test command only (job-API test)".

Acceptance Criteria:
- AC1: the job-API test's no-scenario-run check matches the real scenario command, with evidence it would match a real scenario run.
- AC2: the task-2 assertion waits for its own condition.
- AC3: the plan-mode case asserts r.ok is true unconditionally.
- AC4: Tests below pass; typecheck exit 0; no other file changed.

Relevant Files:
- server/src/http/jobsSplitNoScenarios.test.ts, server/src/jobs/planAcceptSplitScenarios.test.ts (the only files to edit)
- server/src/jobs/createProject.ts:29, server/src/jobs/jobs.ts (read only), server/src/http/jobsSplitReset.test.ts (pattern, read only)

Files Allowed To Change:
- server/src/http/jobsSplitNoScenarios.test.ts
- server/src/jobs/planAcceptSplitScenarios.test.ts

Constraints:
- No production code change. No existing (committed before this milestone's baseline 4fc0d105) test file change. Do not weaken any assertion.

Tests:
- `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsSplitNoScenarios.test.ts src/jobs/planAcceptSplitScenarios.test.ts`
- `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`
- `cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck`

Return:
- Summary; Files changed; how a scenario run is recorded and the evidence the new filter matches one; Tests run with counts and exit statuses; Terminal status PASS/FAIL/BLOCKED.
