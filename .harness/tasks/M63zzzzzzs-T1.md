TASK — M63zzzzzzs T1: phone logic for the task question (client call, pending helper, send action, "Waiting for you: a question" label)

Tier: Cheap (haiku). Routing: { tier: Cheap, model: haiku, reason_code: BOUNDED_LOW_RISK, detail: "small pure helpers and one client method with stated input/output, following the package helpers next to them; settled server route and shared type" }

Goal:
Add the phone-side logic (no screen change) for FR71's task question: an app server client method that posts the owner's choice, a pure helper that returns the pending question or null, a send action returning the existing ActionResult shape, and the "Waiting for you: a question" state label in the jobs list and job view. The job page card is a later task (T2) and is NOT part of this task.

Relevant Requirements:
FR256 (1)-(3) — .harness/requirements.md lines 5605-5621; AC255 lines 7634-7637.

Server facts (read only, do not change any server file):
- Route: `POST /v1/jobs/{id}/task-question`, body `{ "choice": <option index> }` plus optional `"confirm": true` (past-reply confirmation, exactly like package/allow). server/src/http/jobRoutes.ts lines 398-413. 409 `wrong_state` when the job is not waiting for a task question; 400 `invalid_request` for a bad choice; 404 `job_not_found`; past-reply warning comes as the same `confirmation_required` error the package routes use.
- Shared type (shared/api.ts 333-341, 370, 387): `JobView.task_question?: JobTaskQuestion | null` with `{ at, task (0-based), question, options: string[], decision: {kind:"chosen",...} | {kind:"unanswered",at} | null }`; `JobView.waiting_for` includes "task_question".

Acceptance Criteria:
- AC2 (client part): new method on the APIClient in mobile/src/api/client.ts next to `allowPackage`/`refusePackage` (~line 612-619): `answerTaskQuestion(id: string, choice: number, confirm?: boolean): Promise<JobView>` that calls `this.jobCall("POST", `/v1/jobs/${encodeURIComponent(id)}/task-question`, "answer task question", confirm ? { choice, confirm: true } : { choice })`. Test in mobile/src/api/client.test.ts (new `it` next to the "allowPackage and refusePackage POST to their paths with optional confirm" test ~line 3032, using the same `run` helper): method POST, url `${BASE_URL}/v1/jobs/j1/task-question`, body `{ choice: 2 }` without confirm and `{ choice: 2, confirm: true }` with confirm.
- AC1 (data part): new exported pure helper in mobile/src/ui/jobsScreen.ts next to `pendingPackage` (~line 396): `pendingTaskQuestion(job: JobView): PendingTaskQuestion | null`, exported interface `PendingTaskQuestion { taskNumber: number; question: string; askedAt: string; options: string[] }`. Returns null unless `job.state === "waiting_for_you"`, `job.waiting_for === "task_question"`, `job.task_question` is present and its `decision` is null. `taskNumber` is `task_question.task + 1` (1-based, like the server's event detail "task <n>"); `askedAt` is the raw ISO `task_question.at`; `options` in order.
- AC2 (action part): new exported `answerTaskQuestion(client: Pick<APIClient, "answerTaskQuestion">, jobId: string, choice: number, confirm?: boolean): Promise<ActionResult>` in jobsScreen.ts next to `allowPackage`, using the existing private `act(...)` wrapper exactly as `allowPackage` does (so a `confirmation_required` reply becomes `{ ok:false, needsConfirm:true, message }` and any other error, e.g. a 409 or 400, becomes `{ ok:false, message }` with the server's message via describeError).
- AC3: the state label for a job with `state === "waiting_for_you"` and `waiting_for === "task_question"` is "Waiting for you: a question" in BOTH `toJobRows` (jobs list, ~line 71-78) and `toJobView` (job page, ~line 145-160). Every other job keeps `JOB_STATE_LABELS[state]` unchanged (do not change the JOB_STATE_LABELS map itself). A small private helper used by both is fine.
- AC2 (log part): add a test in mobile/src/ui/jobProgress.test.ts showing that a job whose events include `{ kind: "task_question_answered", detail: "task 2: Tailwind v3" }` renders a progress line containing "Tailwind v3" (read mobile/src/ui/jobProgress.ts ~lines 105-185 for the function to call). Change jobProgress.ts only if that test fails (it is expected to pass as-is).
- Tests in mobile/src/ui/jobsScreen.test.ts (new `it`/`test` cases only, near the pendingPackage tests): pendingTaskQuestion returns the card data for a waiting undecided question (taskNumber 1-based), null when decided (chosen and unanswered), null when waiting_for is something else, null when task_question is missing/null; answerTaskQuestion passes choice and confirm to the client and maps a ServerError("confirmation_required") to needsConfirm and a ServerError("wrong_state", "The job is running; ...") to `{ ok:false, message }` containing that message; toJobRows and toJobView give "Waiting for you: a question" for a waiting task-question job and plain "Waiting for you" for a job waiting_for "package".

Relevant Files:
- mobile/src/api/client.ts (allowPackage ~612-619, jobCall ~498)
- mobile/src/api/client.test.ts (~3032-3070 package path test and `run` helper)
- mobile/src/ui/jobsScreen.ts (JOB_STATE_LABELS ~22, toJobRows ~71, toJobView ~145, act ~378, pendingPackage/allowPackage ~396-427)
- mobile/src/ui/jobsScreen.test.ts (existing pendingPackage tests and fixtures)
- mobile/src/ui/jobProgress.ts, mobile/src/ui/jobProgress.test.ts
- shared/api.ts (read only)

Files Allowed To Change:
- mobile/src/api/client.ts
- mobile/src/api/client.test.ts (new tests only)
- mobile/src/ui/jobsScreen.ts
- mobile/src/ui/jobsScreen.test.ts (new tests only)
- mobile/src/ui/jobProgress.ts (only if the log test fails)
- mobile/src/ui/jobProgress.test.ts (new tests only)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies.
- No server/ or shared/ file changes at all.
- Do not weaken tests. Do not change or delete ANY existing `expect` line; only add new tests. If an existing test fails because of the label change, stop and return BLOCKED naming file:line (do not edit it).
- Do not touch mobile/src/app/job/[id].tsx (that is T2).
- Never git stash, never commit.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun test src/api/client.test.ts src/ui/jobsScreen.test.ts src/ui/jobProgress.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (pass/fail counts)
- Test result
- Unresolved issues
