TASK

Tier: Cheap (haiku). Routing: reason_code BOUNDED_LOW_RISK — one more waiting state answered in the driver's polling loop exactly like the existing package-request branch, a spec field, a one-line change to job 02's spec, and driver tests written from the assertions stated here.

Concurrency note: two other workers are changing server/src/jobs/* (+ a new server/src/http test) and server/scripts/m51-branch-checks.sh(+test) at the same time. Do not touch those files; ignore them in git status.

Goal:
The live-run driver (server/scripts/m51-live-jobs.ts) answers a library-step replacement request (FR84) as the job spec says, and job 02's spec allows one.

Relevant Requirements:
- .harness/requirements.md FR84 (lines 759-774), AC56 (1084-1099: "scripted owner answers that allow a library-step replacement request").

Acceptance Criteria:
- M51zm-AC2: In the driver's tests against a server with a scripted fake Ollama, a job spec's answer for a library-step replacement request (allow or refuse) is given when the job pauses for one; the job 02 spec allows it, and `--only 02-ts-greet-title` runs that job alone.
- M51zm-AC4 (this task's part): focused tests and `cd server && bun run typecheck` pass, no test removed or weakened.

What to build:
1. JobSpec (m51-live-jobs.ts:38-50): add `library_step_decision?: "allow" | "refuse";` with a doc comment (FR84: the scripted owner answer to every library-step replacement request; absent means refuse, as package_decision).
2. Polling loop (~224-267): add a branch for `job.waiting_for === "library_step"`, modelled on the `"package"` branch: take the latest entry of `job.library_step_requests` (record type LibraryStepRequest, server/src/jobs/jobStore.ts:107-121: fields n, step, where, reason, decision); if its `decision === null` and its `n` has not been answered yet, POST `/v1/jobs/${id}/library-step/allow` or `/library-step/refuse` (routes: server/src/http/jobRoutes.ts:239 and :247) per `spec.library_step_decision` (default refuse), throw describeFailure on non-200, remember n, and log a line like `${spec.job}: library-step request ${pending.n} (${pending.step} in ${pending.where}): allow`. Add "library_step" to the exclusion list of the final `else if` that reports an unscripted waiting state, so it is no longer a driver failure.
3. .harness/evidence/M51/jobs/02-ts-greet-title.json: add `"library_step_decision": "allow"` (keep every other field unchanged; keep the file's formatting style).
4. Header/usage comments of the driver, if they list what a spec can answer, mention the new field.

Tests to write (Red first) in server/scripts/m51-live-jobs.test.ts (add new tests; do not change existing ones). The file already runs a real server in-process with a scripted fake Ollama (`replies` queue) and calls `runAll`. Look at how an existing test scripts a package request or a task question end to end, and how server/src/http/jobsLibraryStepRequest.test.ts scripts the step-definition reply that is a library-step replacement request (the JSON shape the model replies with), and reuse that shape.
- (a) allow: a spec with `library_step_decision: "allow"` whose scripted model asks to replace a library step: after runAll, the job record (records/<job>.json written by the driver, or GET /v1/jobs/{id}) has library_step_requests[0].decision.kind === "allow", and the driver's log contains the allow line. The job does not end with a "driver failure ... library_step" error.
- (b) refuse: the same with `library_step_decision: "refuse"` (and one with the field absent) → decision.kind === "refuse".
- (c) job 02 spec: loadSpecs on the real directory .harness/evidence/M51/jobs (path relative to the repo root, resolve from import.meta.dir) with only "02-ts-greet-title" returns exactly one spec, whose job is "02-ts-greet-title" and whose library_step_decision is "allow".
- (d) `--only`: if the file already has a test showing `--only`/`only` runs a single job alone through runAll, name it in your return; otherwise add one: two specs in a temp jobs dir, runAll with only set to one → results contain exactly that job.
It is fine for the scripted job not to reach ready_for_sign_off once the answer is given (e.g. it can run out of scripted replies and end stuck); the assertion is that the answer was given as scripted.

Relevant Files:
- server/scripts/m51-live-jobs.ts, server/scripts/m51-live-jobs.test.ts
- server/src/http/jobsLibraryStepRequest.test.ts (scripted request reply shape), server/src/jobs/jobStore.ts:107-121, server/src/http/jobRoutes.ts:222-255 (read only)
- .harness/evidence/M51/jobs/02-ts-greet-title.json

Files Allowed To Change:
- server/scripts/m51-live-jobs.ts
- server/scripts/m51-live-jobs.test.ts
- .harness/evidence/M51/jobs/02-ts-greet-title.json

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken, skip or remove any test.
- NEVER run the full `bun test` suite; never run tests in the background; never git stash; do not commit.

Tests (focused; run in the foreground from /Users/ryankenny/Projects/CodingHarnessv2/server):
bun test scripts/m51-live-jobs.test.ts
bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
