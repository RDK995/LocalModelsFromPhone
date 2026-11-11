TASK M63zzzzn-T3 — jobs.ts's plan path passes the job's request to the accept step; job-API test (FR210 (2), AC209 (e))

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — one call-site change plus a job-API test in an existing harness pattern.

Read first: .harness/tasks/_M63zzzzn-rules.txt (session hard rules; obey all).

Context from earlier tasks (committed): T1 (4a8493a6) added `request?: string` to PlanAcceptContext in server/src/jobs/planAccept.ts;
plan mode adds file paths named in the request that no task lists (only task / first task whose goal names it / unplaced), one
`plan_files_added` event with clauses `<path> added to task <n> (named in the job's request)`. T2 (8d255095) added the run-together check.

Goal:
In server/src/jobs/jobs.ts, the PLAN path's acceptPlanReply call (around line 2830, `mode: "plan"`) passes the job's request text
(the job record's request field, the text the owner gave in POST /v1/jobs) as `request`. The SPLIT path's call (around line 3235) is NOT
changed. Then add a job-API test server/src/http/jobsPlanRequestFiles.test.ts, modelled on an existing job-plan API test (e.g.
server/src/http/jobsPlanScenarioFiles.test.ts or jobsPlanCheckedFiles.test.ts — reuse their fake model/chat and project setup), where the
job's request names a file (e.g. "... and add src/extra.ts ...") that the model's plan reply leaves out; the test asserts the job's stored
plan ends with that file in the (only) task's files, and that a `plan_files_added` event whose detail contains
"(named in the job's request)" is recorded (look up how existing tests read job events/plan).

Acceptance Criteria (M63zzzzn-AC3 last clause; AC209 (e)):
- A job-API test whose request names a file the plan leaves out ends with that file in the task's files.
- No existing test's expectations change. Before finishing, find every existing test under server/src/http/ and server/src/jobs/ that
  POSTs a job whose request text contains a dotted file path (grep for `request:` strings with .ts/.js/.json/.css/.html/.svelte/.md/.py etc.)
  and run those files too (in foreground groups of about 8 files); list them and their results in your Summary. If any fails because of
  the new request field, return BLOCKED naming the test and expect line (do not edit it).

Relevant Files:
- server/src/jobs/jobs.ts (read only the plan path around 2780-2870 and the job type's request field)
- server/src/jobs/planAccept.ts (read)
- server/src/http/jobsPlanScenarioFiles.test.ts, server/src/http/jobsPlanCheckedFiles.test.ts (patterns)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsPlanRequestFiles.test.ts (new)

Constraints:
- Do not change the split path, prompts, schemas or anything else in jobs.ts. No new dependencies. Red -> Green: run the new test before
  the jobs.ts change and save the failing output to .harness/evidence/M63zzzzn-T3-red.log.

Tests:
- cd server && bun test src/http/jobsPlanRequestFiles.test.ts src/http/jobsPlanScenarioFiles.test.ts src/http/jobsPlanCheckedFiles.test.ts src/http/jobsPlanProjectCommand.test.ts src/http/jobsPlanRedGreen.test.ts src/http/jobsSplitNewTest.test.ts src/http/jobsSplitReplay04.test.ts
- cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts
- cd server && bun run typecheck
- plus the request-path test files you found (groups of ~8, foreground)

Return: the worker Return contract; test output to .harness/evidence/M63zzzzn-T3-worker.log.
