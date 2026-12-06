TASK M63zzzzzl-T3 — The e2e runner checks the test server's queue before a fresh run, and a stall while the job is queued names what it waited behind

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: two bounded runner changes in one script plus a new stand-in-server test.

Goal:
(3) runFeature (server/scripts/e2e-runner.ts) gets an optional queue check, OFF by default, turned ON by the CLI fresh-run path (the `await start(server); const result = await runFeature({ ...opts.runner, baseUrl, token: tokenOf() });` at ~708-709, NOT the resume path ~688-691). When on, before POST /v1/projects it does GET /v1/jobs on the test server and, if any job of any project holds the queue, fails the run at once (RunFailed) with reason exactly:
  "the test server was not cleared: job <id> of project <name> is <state> and holds the queue"
(4) When the stall limit (line ~405, `nothing in the feature's or current job's record changed for ...`) is hit while the current job is queued and its reply has a non-empty `waiting_to_start_because`, the reason gets `; the job was waiting to start because <text>` appended, so report.md's "- The server's reason:" line and the run result's reason carry it.

Relevant Requirements:
.harness/requirements.md FR228 items (3) and (4) (lines 4596-4623); AC227 (6439-6446). Milestone criterion M63zzzzzl-AC3 (verbatim):
"The runner: with the queue check on, a stand-in test server whose GET /v1/jobs lists an interrupted job of another project fails the run before any POST /v1/projects with the reason naming the job, its project and its state; an empty or non-holding list goes on as today; with the check off no GET /v1/jobs is made before the project; a stall while the current job is queued with waiting_to_start_because puts that text in the run's reason and report.md (AC227, FR228 (3), (4))."

Acceptance Criteria:
- Holding states are the same as the server's holdsQueue in server/src/jobs/jobQueue.ts lines 24-29 (read it: running, interrupted, stopped, and waiting_for_you with waiting_for package / library_step / task_question — copy the exact conditions; do not import server internals into the script if the script avoids that today; a small local predicate with a comment pointing at holdsQueue is fine). <state> in the reason is the job's state as the reply gives it, with the waiting_for added when it is waiting (e.g. "waiting_for_you (package)") — choose a plain consistent form and assert it in the test. <name> is the job's project name as the GET /v1/jobs reply gives it (read server/src/http/jobRoutes.ts 63 and 172-176 and server/src/jobs/jobStore.ts Job at 244 for the field name).
- The new option is a RunnerOptions field (e.g. `queueCheck?: boolean`, documented with an FR228 comment like the neighbouring fields). Absent/false: the runner sends exactly the same requests as today (the existing stand-in tests assert exact request lists and answer 404 for /v1/jobs).
- The CLI fresh-run path passes the option on; the resume path does not.
- The job reply field `waiting_to_start_because: string | null` is being added to the server's job reply by a parallel task (T1); the runner reads it from the job reply it already GETs (GET /v1/jobs/{id}, ~line 466). Track the current job's last reply so that at the stall check the runner can tell the current job is in state "queued" and has the field; if the runner has no current-job reply at that point, the reason is unchanged.
- New test file server/scripts/e2e-runner-queue-check.test.ts using a Bun.serve stand-in like server/scripts/e2e-runner-leftover.test.ts (stubFor at 16-27) and the other e2e-runner-*.test.ts files, covering: (a) check on + GET /v1/jobs listing an interrupted job of another project → run fails, no POST /v1/projects was made, reason names job id, project and state; (b) check on + empty list, and + a list with only non-holding jobs (e.g. done, queued) → the run goes on to POST /v1/projects as today; (c) check off → no GET /v1/jobs before POST /v1/projects; (d) a stall (use a short stallMs and pollMs) while the current job is queued with waiting_to_start_because → the run's reason and the written report.md (use outDir in a temp dir) contain the text. Write the tests first and record them failing (red) before implementing.
- Do not edit any existing test file.

Relevant Files:
- server/scripts/e2e-runner.ts (785 lines; RunnerOptions 57-77; DEFAULT_STALL_MS 156; runFeature 233; call() 268; POST /v1/projects 393; stall check 405; feature poll 407; tendJob GET /v1/jobs/{id} 466; catch/reason 573; report "The server's reason" 613; writeFileSync report.md 641; fresh-run path 700-711; resume path ~688-691)
- server/src/jobs/jobQueue.ts 24-29 (holdsQueue, read only)
- server/src/http/jobRoutes.ts (read only)
- server/scripts/e2e-runner-leftover.test.ts, e2e-runner.test.ts, e2e-runner-failures.test.ts, e2e-runner-busy.test.ts, e2e-runner-resume.test.ts (patterns, read only)

Files Allowed To Change:
- server/scripts/e2e-runner.ts
- server/scripts/e2e-runner-queue-check.test.ts (create)
- .harness/evidence/M63zzzzzl-T3-*.log (your red/green logs)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken or edit existing tests.
- Another worker (T1) is concurrently editing server/src/jobs/jobQueue.ts, jobs.ts, jobStore.ts, server/src/http/jobRoutes.ts and shared/api.ts; do not touch those. A typecheck error located only in those files is not yours (report it, do not fix it).
- Never contact 127.0.0.1:7789 or 127.0.0.1:7799; tests use stand-in servers on port 0 only. Do not commit; no git stash/reset/checkout/restore/clean.
- Run tests from server/, in the foreground.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-runner-queue-check.test.ts scripts/e2e-runner.test.ts scripts/e2e-runner-leftover.test.ts scripts/e2e-runner-failures.test.ts scripts/e2e-runner-busy.test.ts scripts/e2e-runner-resume.test.ts && bun run typecheck

Return:
- Summary (include the exact reason strings)
- Files changed
- Tests run (with counts; red run included)
- Test result
- Unresolved issues
