TASK M63zk-T2 — the runner's read-only busy check on the owner's real server (FR136, AC133 "waiting while a fake real server reports a running job")

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail "new opt-in pre-run wait and during-run watch in the existing runner, tested against a fake real server; clear oracle".

Goal:
Before a run starts, the e2e runner (server/scripts/e2e-runner.ts) checks — read-only, GET only — whether the owner's real server has a job or feature step running; if so it waits, says so in its log, and starts once the real server is idle. While the run goes on it keeps looking (GET only), and if the real server became busy during the run the report says so. New tests in a NEW test file prove it against a FAKE real server.

Relevant Requirements:
- .harness/requirements.md FR136 (line 1564-1572), FR134 (1540-1549: "The owner's real server is never restarted by the loop and is sent no requests other than read-only ones (FR136's busy check)"), AC133 (line 2616). Read them.

Acceptance Criteria:
- M63zk-AC4: Tests against a fake real server show the runner, before a run, send it GET requests only, wait while it reports a running job or feature step and say so in its log, start once it is idle, and write in the report when the fake real server became busy during the run (FR136, AC133).
- Also M63zk-AC3 for any failing run your new tests make (reuse the assertions style of server/scripts/e2e-runner-failures.test.ts; do not edit that file — copy what you need).

Design decisions taken by the orchestrator (follow them):
- OPT-IN. The busy check runs only when the runner is given the real server: `realServer?: { baseUrl: string; token: string }` (or similar) in RunnerOptions, and on the command line `--real-url <url>` with `--real-token-file <path>` (the token is READ from the file, never written; no default token path is read when --real-url is absent). With no --real-url the runner behaves exactly as now and sends nothing anywhere but --base-url. Reason: the existing M63zj/M63zk tests spawn the CLI without these flags and must never reach 127.0.0.1:7789; the loop's routine (M63zl) will pass the flags. Mention the flags in the file's usage comment, naming 127.0.0.1:7789 and ~/.phone-models/token as what the loop passes.
- What counts as busy (the real server's routes, both exist: GET /v1/jobs → {jobs:[...]}, GET /v1/features → {features:[...]}; see server/src/http/jobRoutes.ts:159 and featureRoutes.ts:280): busy when any job's state is "running" or "clarifying", or any feature's state is "asking" or "planning" (the model is working). waiting_for_you, waiting_for_plan_approval, queued, paused and the ended states are idle. Deleted jobs are already left out by the route. Put this in one exported pure function (e.g. `realServerBusy(jobs, features)` returning undefined or a short plain-words description such as `job <id> is running` / `feature <id> is planning`) and unit-test it.
- Waiting: poll the real server every `realPollMs` (option; `--real-poll-ms`; default 30000) until idle. No ceiling is required by FR136; add none unless the existing run time ceiling (maxMs) naturally applies — if you do apply maxMs to the wait, ending as FAIL with a plain reason and the full run folder, say so in the return.
- During the run: check the real server again at most once per realPollMs between polls of the test server (GET only); if any check finds it busy, the report gets a line `- The owner's real server: became busy during the run (<description>, at <ISO time>)`; otherwise `- The owner's real server: stayed idle during the run` (and with no --real-url: `- The owner's real server: not checked`). Do NOT stop or fail the run because the real server became busy — FR136 only asks that the report says so.
- Log: the run folder gains `runner.log` (plain-words timestamped lines: e.g. "waiting: the owner's real server is busy (job abc is running)", "the owner's real server is idle; starting the run") and `real-server.jsonl` (one JSON line per request sent to the real server: method, path, status, at). Requests to the real server are NOT written into requests.jsonl (that file is the walk through the test server, which other tests check against the phone routes). A failure to reach the real server is a plain-words FAIL before the run starts (the run folder is still written) — never treat an unreachable real server as idle.

Tests (new file server/scripts/e2e-runner-busy.test.ts):
- A fake real server (Bun.serve on a free loopback port) that records the method, path and Authorization header of every request it gets, answers GET /v1/jobs and GET /v1/features from a script (busy for the first N checks, then idle; and a separate test where it turns busy after the run has started), and answers any non-GET with 405 while recording it.
- The token the runner sends comes from a temp token file passed by --real-token-file; assert the file's content and mtime are unchanged after the run.
- Assert: every request the fake real server received was a GET; runner.log says it waited because the real server was busy and then that it started; the first request in requests.jsonl is later than the last busy answer (start only once idle); the report has the "became busy during the run" line for the busy-during-run test and "stayed idle" otherwise; the run still passes (use the stubbed-model test server the way server/scripts/e2e-runner.test.ts and e2e-runner-failures.test.ts do — reuse their setup by copying, never by editing them).
- A test that an unreachable --real-url gives FAIL with a plain reason, a full run folder, and no request to the test server.
- Keep times short (realPollMs in the tens or hundreds of ms).

Relevant Files:
- server/scripts/e2e-runner.ts (read in full)
- server/scripts/e2e-runner.test.ts, server/scripts/e2e-runner-failures.test.ts (read; DO NOT EDIT)
- server/src/http/jobRoutes.ts, server/src/http/featureRoutes.ts, shared/api.ts, server/src/jobs/jobStore.ts (read only)

Files Allowed To Change:
- server/scripts/e2e-runner.ts
- server/scripts/e2e-runner-busy.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour; every existing test in e2e-runner.test.ts and e2e-runner-failures.test.ts must still pass.
- Do not introduce dependencies. Do not weaken tests. NO existing test file may be edited (owner's standing rule); if one must change, stop and return BLOCKED naming it.
- Red, green, refactor: new tests first, failing output saved to .harness/evidence/M63zk-T2-red.log, then implement, then tidy.
- NEVER contact the owner's real server 127.0.0.1:7789 (not even GET) during this task, never read or write ~/.phone-models/token, never restart com.harness.server. Tests use free loopback ports, temp homes, temp token files and temp run folders.
- Focused tests only; never the whole server suite. Foreground only, never background.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-runner-busy.test.ts scripts/e2e-runner-failures.test.ts scripts/e2e-runner.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result
- For M63zk-AC4 (each clause: GET only, waits and says so in log, starts once idle, report says became busy) the test name and line numbers
- Unresolved issues
