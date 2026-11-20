TASK — M63zzzzzzt T2: `POST /v1/jobs/{id}/carry-on` resumes a job waiting for a package, a library step or a task question without an answer; 409 otherwise; a test covers every `waiting_for` value

Tier: Mid (sonnet). Routing: { tier: Mid, model: sonnet, reason_code: ORDINARY_IMPLEMENTATION, detail: "new service method + route following answerPackage/answerLibraryStep/answerTaskQuestion, three model-message branches, HTTP tests driving three paused states" }

Goal:
Add a server route that lets the owner carry a waiting job on without answering, for every `waiting_for` value except "answers" and "approval", following exactly the resolve-and-resume pattern of the existing answer methods. T1 (already committed) added `WAITING_FOR_VALUES` / `WaitingFor` in server/src/jobs/jobStore.ts and the decision kind `no_answer` on PackageRequest, LibraryStepRequest and TaskQuestion (server and shared/api.ts).

Relevant Requirements:
FR257 (2) — .harness/requirements.md lines 5622-5638 (read it); AC256 lines 7638-7643. FR70 (766-774), FR84 (900-924), FR71 (775-791). Milestone M63zzzzzzt AC1-AC3 in .harness/milestones.md section "## M63zzzzzzt".

Acceptance Criteria:
- Service (server/src/jobs/jobs.ts): new public method `carryOn(id: string, confirm?: unknown): Job | null` placed after `answerTaskQuestion` (~line 1698), modelled on `answerPackage` (~1612), `answerLibraryStep` (~1645), `answerTaskQuestion` (~1673):
  - `stored = this.store.load(id)`; return null when there is no such job (the route then gives the same not-found reply as the other answer routes).
  - Not `waiting_for_you` -> `JobError("wrong_state", ...)` with a plain reason, e.g. `The job is <state>; it is not waiting for anything it can carry on without.`
  - `waiting_for` "answers" or "approval" -> `JobError("wrong_state", ...)` with a plain reason saying those questions / that plan approval have their own screens and cannot be carried on without an answer.
  - "package": waiter = `packageWaiters`, pending = last of `waiter.job.package_requests`; "library_step": `libraryStepWaiters`, last of `library_step_requests`; "task_question": `questionWaiters`, `waiter.job.task_question`. No waiter / no pending -> wrong_state with a plain reason that there is no live wait to carry on (for example after a server restart); pending already decided -> wrong_state saying it was already answered.
  - Handle the values with an exhaustive `switch` over `WaitingFor` (a `never` default) so a value added to `WAITING_FOR_VALUES` later fails typecheck until handled.
  - Then, as the existing methods do and in the same order: `this.refuseWhileFeatureCall(); this.confirmPastReply(confirm);` then `at = now()`, `pending.decision = { kind: "no_answer", at }`, `job.state = "running"`, `job.waiting_for = null`, `job.updated_at = at`, `job.events.push({ at, kind: "carried_on_without_answer", detail: <the waiting_for value> })`, `this.save(job)`, delete the waiter from its map, resolve it, `return this.store.load(id)`.
  - Doc comment: FR257 (2), throws wrong_state (409), null when no such job.
- What the model is told (fixed server text; do NOT change any existing prompt wording for other decisions):
  - Package (worker loop, the `else` branch at ~line 4505 that today says `The owner refused ...`): when `answered.decision?.kind === "no_answer"` the feedback is `The owner gave no answer about ${answered.registry} package ${spec}, so it was not added. Continue the task without it.` Refuse keeps its current text.
  - Library step (~line 2244-2249 `askPrevious`): when `answered.decision?.kind === "no_answer"`: `The owner gave no answer about replacing the library step "${asked.request.step}", so it was not replaced. Keep the library definition and reply with your step files without replacing it.` Refuse keeps its current text.
  - Task question: resolve the question waiter with a new exported constant sentinel, e.g. `export const NO_ANSWER_OPTION = "(no answer)"` in jobs.ts. In the ladder (~line 3395-3414) it must not count as stop (`STOP_OPTION` / `meansStop`) or as the widen option; it is stored as `ladder.chosen` like any other option. In `workTask`'s ladder notes (~line 4225), when `attempt.chosen === NO_ANSWER_OPTION` the note is `\n\nThe owner gave no answer to the question about this task. Choose the way you judge best.` instead of `The owner chose: ...`. Every other chosen option keeps today's text.
- Route (server/src/http/jobRoutes.ts): `POST /v1/jobs/{id}/carry-on` placed after the `/v1/jobs/{id}/task-question` route (~line 413), with a comment `// FR257 (2): ...`, written like `package/allow`: `handler: needsJobModel(async (req, params) => { const confirm = await readConfirm(req); return decide(() => service.carryOn(params.id, confirm)); })`.
- New test file server/src/http/jobsCarryOn.test.ts, through HTTP (the real server from ./server, as in the existing job route tests), covering:
  - AC1: a job paused waiting for a package (use the models option `pausePackageRequestsForTests: true` as server/src/http/jobsPackages.test.ts does), a library step (as server/src/http/jobsLibraryStepRequest.test.ts does), and a task question (as server/src/http/jobsLadder.test.ts / jobsContainerTextQuestion.test.ts do). For each: POST carry-on answers 200; the pending item's decision kind is "no_answer" with an `at`; the events include `{ kind: "carried_on_without_answer", detail: "package" | "library_step" | "task_question" }`; the job's state is no longer "waiting_for_you" (after waiting for it as those tests do); and the next model request the scripted model received contains the no-answer text above (package: "gave no answer" and "not added"; library step: "gave no answer" and "not replaced"; task question: "gave no answer" and "Choose the way you judge best").
  - AC2: 409 with error code `wrong_state` and a non-empty reason for: a job not waiting_for_you; a job waiting for "answers"; a job waiting for "approval"; an item already decided (e.g. carry-on twice, or answer then carry-on — after the first call the job must already be past that wait, so check that the second call is 409); a job with no live waiter (for example a job record written as waiting for a package with an undecided request and no waiter in this server process — find how existing tests build a restarted server or stored job; FR75 may mark the item "unanswered" on startup, in which case a job stored waiting with its pending item undecided but created outside the live service is acceptable). An unknown job id gets the same not-found status and error code as `POST /v1/jobs/{unknown}/task-question` (assert both in the test).
  - AC3: one test that imports `WAITING_FOR_VALUES` (and the `WaitingFor` type) from ../jobs/jobStore and has a per-value table typed `satisfies Record<WaitingFor, ...>` (so a missing key fails typecheck), asserts at run time that the table's keys equal `WAITING_FOR_VALUES` exactly, then for each value in `WAITING_FOR_VALUES` puts a job in that wait and posts carry-on: "answers" and "approval" must be 409 `wrong_state`; every other value must be 200 and resume. It may reuse the AC1/AC2 helpers.
- Typecheck passes in server and mobile. Existing tests in the files listed under Tests still pass unchanged.

Relevant Files:
- server/src/jobs/jobs.ts (waiters ~938-946, answer methods ~1602-1698, library step wait ~2225-2250, ladder ~3395-3415, task question wait ~4155-4175, workTask ladder notes ~4220-4227, package wait/feedback ~4485-4507 and ~5113-5137)
- server/src/jobs/jobStore.ts (WAITING_FOR_VALUES, decision types)
- server/src/http/jobRoutes.ts (decide ~136, answer routes ~364-413)
- server/src/http/jobsPackages.test.ts, jobsLibraryStepRequest.test.ts, jobsLadder.test.ts, jobsContainerTextQuestion.test.ts, jobs.test.ts (patterns for each paused state, "answers"/"approval" waits, scripted model and recorded requests)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobRoutes.ts
- server/src/http/jobsCarryOn.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies.
- Do not weaken tests; do not change or delete any existing `expect` line or existing test file. If an existing test fails because of your change, stop and return BLOCKED naming file:line.
- No mobile/ changes (the phone card is a later milestone). No change to shared/api.ts or jobStore.ts (T1 did them); if you find you need one, return BLOCKED saying why.
- The server suite is too big for the shell limit: never run the whole suite; run only the files under Tests, in the foreground, never in the background.
- Never git stash, never commit.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsCarryOn.test.ts src/http/jobsPackages.test.ts src/http/jobsLibraryStepRequest.test.ts src/http/jobsLadder.test.ts src/http/jobsContainerTextQuestion.test.ts && bun run typecheck && cd /Users/ryankenny/Projects/CodingHarnessv2/mobile && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
