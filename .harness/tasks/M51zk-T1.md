TASK

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — a new owner-pause that mirrors the existing FR70 package-request pause across jobs.ts, jobStore.ts, jobRoutes.ts and shared/api.ts; specified and test-settled, no structural risk beyond that pattern.

Goal:
While writing step definitions (FR67), the job model may ask to replace the definition of a library step the approved scenarios use. A valid request pauses the job "waiting for you" until the owner allows or refuses it through two new server API routes; the answer is told to the model, which is asked again within the SAME FR67 attempt (no attempt used). At most 2 requests per job reach the owner; a third is refused by code without pausing, with the reason told to the model. Every request, its answer and the old and new code are kept in the job record. What happens to an allowed replacement's code afterwards (kept instead of stripped, checked, red gate, frozen, approve) is NOT this task (it is milestone M51zl) — on allow here, the model is simply told it was allowed and asked for its step files as usual, and the existing redefinition stripping is left unchanged.

Relevant Requirements:
- .harness/requirements.md FR84 (lines 759-774) and AC54 (lines 1071-1078). FR70 (package request) is the pattern to mirror. FR76 (job record).

Acceptance Criteria (milestone M51zk; every one must have a named test):
- M51zk-AC1: Through the server API with a scripted model (the same scripted-Ollama approach the existing step-definition API tests use, e.g. server/src/http/jobsStepDefinitionReview.test.ts / jobsRedGate.test.ts), a worker reply during step-definition writing that asks to replace a library step used by the approved scenarios pauses the job as waiting for you, and GET of the job shows the step's sentence, the plain-words reason, and the old and new code.
- M51zk-AC2: Allow and refuse are answered through new server API routes; on refuse the worker is told and continues within its current attempt, and in both cases the number of FR67 step-definition attempts used is unchanged by the request.
- M51zk-AC3: A third replacement request in one job is refused by code without pausing the job, and the worker is given the reason.
- M51zk-AC4: The job record (FR76) holds each request, the owner's answer, and the old and new code.
- M51zk-AC5: Focused server tests and `cd server && bun run typecheck` pass, with no test removed or weakened. DO NOT run the full `bun test` suite (owner instruction: it takes ~16 minutes and exceeds the shell cap; never run it in the background either). Run only the focused files listed under Tests.

Design (decided; follow it):
1. Reply shape. In the step_definitions stage the model may reply, instead of `{"files":[...]}`, with
   `{"replace_library_step": {"step": "<the step sentence as written in the approved scenarios, keyword optional>", "reason": "<plain words>", "code": "<the complete new definition code for that step>"}}`.
   Extend STEP_DEFINITIONS_SCHEMA (server/src/jobs/stepDefinitions.ts:28) so this alternative is accepted, and add one or two short sentences to stepDefinitionsRequest's prompt (stepDefinitions.ts ~484-533) saying: if a library step the scenarios use cannot work with the new code (e.g. a library Then reads state a new When cannot set), you may instead reply with that object to ask the owner to replace it; at most 2 such requests per job; otherwise do not redefine library steps. Keep existing prompt wording otherwise unchanged.
2. Validation of a request (pure function, unit-tested, in stepDefinitions.ts or a new small module server/src/jobs/libraryStepReplacement.ts): `step`, `reason`, `code` all non-empty strings; `step` must match a library step definition (the job's pre-job step library: `stepLibrary` / `stepLibraryKeyed` in jobs.ts ~1050-1052 — reuse the existing matching used by removeLibraryRedefinitions / M51zj's library match, TS keyword-free cucumber-expression matching, Python keyword-aware) AND be used by a step in the approved scenarios (job.approved_scenarios.feature). Result on success: `{ step, pattern, where (library file path), reason, old_code, new_code }`, where old_code is the library definition's source text from its file: from the definition's first line (decorator / Given/When/Then call) up to (not including) the next step definition in that file or end of file, trimmed. An invalid request does NOT pause the job and does NOT count towards the cap: it is an invalid reply for this attempt exactly like an invalid files reply (outcome "invalid", its error becomes the `previous` feedback, the attempt is used) — the same rule FR70 applies to an invalid package request.
3. Pause (mirror waitForPackageAnswer jobs.ts:1846-1862 and answerPackage jobs.ts:721-742). Job gets `library_step_requests: LibraryStepRequest[]` (jobStore.ts, alongside `package_requests`; default [] when loading older job files, the same way package_requests is defaulted if it is) where LibraryStepRequest = `{ n, at, attempt, step, pattern, where, reason, old_code, new_code, decision: null | { kind: "allow" | "refuse" | "refused_by_code" | "unanswered", at, reason?: string } }`. `waiting_for` gains `"library_step"` (jobStore.ts:143 and shared/api.ts:279). A valid request when fewer than 2 requests in this job have been sent to the owner: push the entry, state "waiting_for_you", waiting_for "library_step", event `library_step_requested` (detail: the step and reason), save, and await a waiter (a separate `libraryStepWaiters` map, handled in every place `packageWaiters` is — check Stop / throw-away handling too, grep for packageWaiters and for `waiting_for === "package"`).
4. Routes. `POST /v1/jobs/{id}/library-step/allow` and `POST /v1/jobs/{id}/library-step/refuse` in server/src/http/jobRoutes.ts, mirroring the package routes at jobRoutes.ts:218-235 (same auth, same `confirm` handling, same 404 / 409 wrong_state behaviour) calling new service methods `allowLibraryStep` / `refuseLibraryStep`. On answer: decision {kind, at}, state back to the state it had before pausing (the package flow sets "running"; do the same), waiting_for null, event `library_step_allowed` / `library_step_refused`, save, resolve the waiter. If the HTTP layer has an OpenAPI/route list or docs file that lists the package routes, add the new routes there too.
5. Continue within the same attempt. After the answer, ask the model again inside the same `attempt` iteration of the loop at jobs.ts:1060 (an inner loop; do NOT increment `attempt`, do NOT call removeStepFilesExcept, do NOT push to stepsTried), passing as `previous` the answer message and as `previousReply` the request reply text:
   - refuse: `The owner refused replacing the library step "<step>". Keep the library definition and reply with your step files without replacing it.`
   - allow: `The owner allowed replacing the library step "<step>". Reply with your step files.`
   Record each request reply as a `model_calls` entry with step "step_definitions" and outcome "ok" (as the existing code does per call).
6. Cap. A valid request when 2 requests in this job have already gone to the owner is NOT paused: record it in library_step_requests with decision `{ kind: "refused_by_code", at, reason }`, event `library_step_refused_by_code`, and ask again within the same attempt with previous = `At most 2 library-step replacement requests are allowed in a job, and this job has used them. Keep the library definition and reply with your step files without replacing it.` Bound the inner loop: at most 3 request replies per attempt; a 4th request reply within one attempt is an invalid reply for that attempt (uses the attempt) with that error message.
7. Restart recovery (jobs.ts recover(), ~326-345): treat waiting_for "library_step" like "package" — the job becomes interrupted and the pending request's decision becomes {kind:"unanswered", at}.
8. shared/api.ts: add `JobLibraryStepRequest` (next to JobPackageRequest, ~227-240), `library_step_requests?: JobLibraryStepRequest[]` (next to ~291), and "library_step" in waiting_for. Make sure GET /v1/jobs/{id} returns the field (check how package_requests reaches the response). If mobile code switches exhaustively on waiting_for and fails to typecheck, add the minimum to keep it compiling (no new phone UI — that is milestone M51zo). Run the mobile typecheck if the repo has one (`cd mobile && npx tsc --noEmit` or its package script) and report it.

Relevant Files:
- server/src/jobs/jobs.ts (step-definition loop 1040-1225; package flow 705-742, 1771-1795, 1846-1862; recover 320-350; packageWaiters 264)
- server/src/jobs/stepDefinitions.ts (schema 28, validateStepFiles 55, removeLibraryRedefinitions 228-264, readStepLibraryFiles/Definitions 265-283, stepDefinitionsRequest 484-533)
- server/src/jobs/jobStore.ts (Job type ~22-200, PackageRequest ~91, waiting_for 143, package_requests 178)
- server/src/http/jobRoutes.ts (218-235)
- shared/api.ts (227-240, 279, 291)
- server/src/http/jobsPackages.test.ts (pattern for pause/allow/refuse API tests)
- server/src/http/jobsStepDefinitionReview.test.ts, jobsRedGate.test.ts, jobsStepFileChecks.test.ts (pattern for scripted step-definition stage tests)
- server/src/jobs/stepDefinitions.test.ts (unit pattern)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/stepDefinitions.ts
- server/src/jobs/libraryStepReplacement.ts (new, optional)
- server/src/jobs/libraryStepReplacement.test.ts (new, optional)
- server/src/jobs/stepDefinitions.test.ts (additions only)
- server/src/jobs/jobStore.ts
- server/src/http/jobRoutes.ts
- server/src/http/jobsLibraryStepRequest.test.ts (new: the API tests for AC1-AC4)
- shared/api.ts
- any route list / API doc file that already lists the package allow/refuse routes (name it in your return)
- mobile/src/** only if needed to keep the mobile typecheck green (minimal, no UI)

Constraints:
- Follow existing repository patterns (the FR70 package pause is the model).
- Do not change unrelated behaviour; existing tests must pass unchanged. Do not weaken, skip or remove any test.
- Do not implement M51zl (keeping an allowed replacement instead of stripping it, checking it, red gate on existing scenarios, freezing, approve). Leave removeLibraryRedefinitions behaviour unchanged.
- Do not introduce dependencies.
- Red -> Green -> Refactor: write the API tests first and see them fail for the right reason.
- Never run the full `bun test` suite; never background a test run; never git stash; do not commit (the orchestrator commits).

Tests (focused; run from /Users/ryankenny/Projects/CodingHarnessv2/server):
bun test src/http/jobsLibraryStepRequest.test.ts src/jobs/stepDefinitions.test.ts src/http/jobsPackages.test.ts src/http/jobsStepDefinitionReview.test.ts src/http/jobsStepDefinitionReviewPython.test.ts src/http/jobsRedGate.test.ts src/http/jobsStepFileChecks.test.ts src/jobs/stepLibrary.test.ts [plus src/jobs/libraryStepReplacement.test.ts if created] && bun run typecheck
The API test file must cover, with a scripted model, in at least the TypeScript kit (Python too if the scripted setup makes it cheap): (a) request pauses the job, GET shows waiting_for "library_step", state waiting_for_you, and the step, reason, old_code (the library definition text) and new_code; (b) refuse route -> next model request carries the refusal text, then a valid files reply passes, and all step_definitions model calls / events belong to attempt 1 (no extra FR67 attempt used); (c) allow route -> same, with the allow text, attempt count unchanged; (d) third request in a job -> refused_by_code, job never enters waiting_for_you for it, next model request carries the cap reason; (e) job record holds every request with its decision and both code versions; (f) allow/refuse on a job not waiting for a library step -> 409; (g) an invalid request (step not a library step used by the scenarios) does not pause and is treated as an invalid reply.

Return:
- Summary
- Files changed
- Tests run (exact command)
- Test result (exit status, pass/fail counts), plus the mobile typecheck result if run
- Unresolved issues
