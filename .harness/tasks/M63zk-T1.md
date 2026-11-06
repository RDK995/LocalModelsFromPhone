TASK M63zk-T1 — the runner's failure stops (FR135 fail part, FR136, AC133 rest)

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "extend the M63zj runner's failure handling and drive a stubbed-model test server into each failure; test oracle is clear".

Goal:
The e2e runner (server/scripts/e2e-runner.ts, built in M63zj) ends a run as FAIL — and stops, writing its full run folder — at every failure FR135 names, never sending try again, re-plan, skip or stop, and never changing the project itself. New tests, in a NEW test file, prove each failure with a stubbed model.

Relevant Requirements:
- .harness/requirements.md lines 1550-1572 (FR135, FR136) and AC133 at line 2616. Read them.
- FR135: "It is a fail, and stops, when the feature or a job becomes *paused*, *stuck* or *stopped*, when a route the runner needs refuses, or when nothing in the feature's or current job's record changes for 45 minutes. The runner never taps try again, re-plan, skip or stop; it never edits the project by hand." At plan approval, a plan with a job with no checks ends the run as failed at "plan has a job with no checks" (the plan is NOT approved).

Acceptance Criteria (this task must make all three true):
- M63zk-AC1: Tests with a stubbed model show the runner end a run as failed, recording where it stopped and the server's reason, when the feature becomes *paused*, *stuck* or *stopped* and when the current job becomes *paused*, *stuck* or *stopped* (FR135, AC133).
- M63zk-AC2: Tests show the runner end a run as failed at a plan with a job with no checks ("plan has a job with no checks", the plan not approved), at a route that refuses, and when nothing in the feature's or current job's record changes for 45 minutes (time made short in the test) (FR135, AC133).
- M63zk-AC3: Tests show that on every failing run the request log holds no try again, re-plan, skip or stop request and no change to the project made by the runner, and the run folder still holds the report, records, log and git log (FR135, FR136, AC133).

What exists and what to change (facts established by the orchestrator — verify them in the code):
- Feature states (shared/api.ts:423) are asking, waiting_for_you, planning, waiting_for_plan_approval, running, paused, done, stopped, not_agreed — there is NO feature "stuck". Job states (server/src/jobs/jobStore.ts:20) include stuck and stopped — there is NO job "paused". The runner must still treat each of the three words paused, stuck, stopped as a fail for BOTH the feature and the job (so it holds if the server ever reports them). Put that decision in one small exported pure function (e.g. `failureFor(kind, record)` or similar) and unit-test all six combinations. Exercise end to end, against the real test server with a stubbed model, the states the server can actually reach: feature paused, feature stopped, job stuck, job stopped. The unreachable two (feature stuck, job paused) are covered by the unit test only — say so in a comment by that test.
- "The server's reason": when the feature/job record carries the server's reason (feature.pause_reason; for a job, read jobStore.ts / the job routes to find the field the server sets when a job goes stuck or stopped), the run's reason and the report's "- The server's reason:" line must include it. The report must also say where it stopped (already a line in writeRunFolder; for a job failure it should name the job).
- Plan guard: runFeature already throws "plan has a job with no checks" before approving (e2e-runner.ts:190) but only a unit test covers everyJobHasCheck. Add an end-to-end test where the stubbed feature model proposes a plan with a job that has no check of its own; assert FAIL, reason "plan has a job with no checks", and that the request log holds NO POST /v1/features/<id>/plan/approve.
- Refused route: an existing M63zj test uses a wrong token (401). Add a failing-run test of your own (e.g. a refused route other than auth, or the wrong token again) in the new file, so the AC3 checks run on it too.
- 45-minute stall: NEW. The runner fails the run when nothing in the feature's record nor the current job's record (as returned by GET) has changed for 45 minutes. Make it an option (`stallMs` in RunnerOptions, `--stall-ms` on the command line, default 45 * 60 * 1000). Compare records in a way that is not fooled by fields that change on every GET if there are any (check). Reason wording: plain words, e.g. "nothing in the feature's or current job's record changed for 45 minutes" (use the actual configured duration). Test it end to end with a short stallMs and a stubbed model that never answers (or answers so slowly the records stay still).
- AC3, for EVERY failing run in the new file (write one shared assertion helper and call it from each): (a) requests.jsonl in the run folder has no request to a try-again, re-plan, skip or stop route (find the real route paths in server/src/http/jobRoutes.ts and featureRoutes.ts and list them in the test), and every request matches the phone routes the M63zj test allows (copy, do not import-edit, its PHONE_ROUTES list if not exported); (b) the runner made no change to the project: after the run, `git -C <project folder> status --porcelain` is empty and `git -C <project folder> log` equals the run folder's git-log.txt (jobs run in their own worktrees, so the project folder should be clean — confirm this; if it is not, find an honest equivalent and explain it in the return); when no project was made, git-log.txt says so; (c) the run folder holds report.md (with "- Result: FAIL"), requests.jsonl and git-log.txt, plus feature.json and jobs/<id>.json whenever the run got far enough to GET them.
- Stubbed model: reuse what exists — server/scripts/fake-ollama.ts, the proxy the M63zj test puts in front of it (server/scripts/e2e-runner.test.ts), the test-server launcher server/scripts/test-server.ts, and the stubbed-model helpers in server feature tests (e.g. server/src/http/featureCheckReviewSendBack.test.ts, featureAlreadyPaused.test.ts). To stop a feature or job mid-run, the TEST (not the runner) may send the stop request to the test server itself; that request must not appear in the runner's request log.

Relevant Files:
- server/scripts/e2e-runner.ts (read in full)
- server/scripts/e2e-runner.test.ts (read; DO NOT EDIT)
- server/scripts/test-server.ts, server/scripts/fake-ollama.ts
- server/src/http/featureRoutes.ts, server/src/http/jobRoutes.ts, server/src/jobs/jobStore.ts, shared/api.ts (read only)

Files Allowed To Change:
- server/scripts/e2e-runner.ts
- server/scripts/e2e-runner-failures.test.ts (new)
- server/scripts/fixtures/e2e/ (new fixture files only; do not change shout-feature.json)
- server/scripts/fake-ollama.ts ONLY by adding behaviour behind a new option that leaves its existing behaviour byte-for-byte the same; prefer not touching it.

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour; the M63zj pass path must still pass.
- Do not introduce dependencies.
- Do not weaken tests. NO existing test file may be edited (owner's standing rule). If one must change, stop and return BLOCKED naming it and why.
- Red, green, refactor: write the new tests first, run them and keep the failing output (save to .harness/evidence/M63zk-T1-red.log), then implement, then tidy.
- NEVER contact the owner's real server 127.0.0.1:7789, never read or write ~/.phone-models/token, never restart com.harness.server. All servers in tests use free loopback ports and temp homes; run folders go to temp dirs via outDir/--out-dir.
- Focused tests only: never run the whole server suite (`bun test` with no file). Run tests in the foreground, never in the background.
- Keep each test's time short (short pollMs, short stallMs).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-runner-failures.test.ts scripts/e2e-runner.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- For each of M63zk-AC1, AC2, AC3: the test name(s) and line numbers that assert it
- Unresolved issues
