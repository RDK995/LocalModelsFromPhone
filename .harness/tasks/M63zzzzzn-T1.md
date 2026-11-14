TASK M63zzzzzn-T1   (tier: Mid, model sonnet, reason ORDINARY_IMPLEMENTATION)

Read first: .harness/tasks/_M63zzzzzn-rules.txt (session rules, test groups).

Goal:
In server/scripts/e2e-driver.ts steps.run (about lines 436-497), (a) always log the queue check for a fresh run, (b) fail plainly when the driver's test jobs folder is not the test server's jobs folder, and (c) retry a fresh run exactly once after moving aside a queue holder the runner still reported. Built red -> green -> refactor with a new test file.

Relevant Requirements:
FR230 (2) and (3), AC229 in .harness/requirements.md (grep -n 'FR230' to locate). Background: .harness/evidence/e2e/2026-11-14T15-52-47-112Z-znrbpk/diagnosis.md. Previous milestone M63zzzzzm (commit 95702374) added queueHolders/restartServer/testJobsDir; see server/scripts/e2e-driver-queue-holders.test.ts for how those are tested with fake commands — copy its setup style.

Exact behaviour:
(2) In the fresh-run branch (no resumeFrom) when cfg.testJobsDir is set: call queueHolders(feature) ONCE per fresh run (today it may be called twice: in the else-if condition and again in the body — restructure so it is computed once and reused). Write exactly one log line through cfg.log (or the stdout fallback used in that function, `${iso()} ${l}`):
   "queue holders in <dir>: none"   when there are none, or
   "queue holders in <dir>: <project> (job <id>, <state>), <project> (job <id>, <state>)"   (comma-space separated) when there are some,
   where <dir> is cfg.testJobsDir. The existing "moved aside leftover queue holder: ..." lines stay as they are.
   Also, when cfg.testHome is set and testServerPaths(cfg.testHome).jobs (find testServerPaths; it is the helper that gives the test server's folders) differs from cfg.testJobsDir, the step returns { finished: false, reason: "the driver's test jobs folder <a> is not the test server's jobs folder <b>" } (a = cfg.testJobsDir, b = testServerPaths(cfg.testHome).jobs) BEFORE any restart or runner call. Include codeCommit in the return like the other not-finished returns do.
(3) After a fresh run (no resumeFrom) — check the runner's output r.output and the run folder's report.md — if either contains "the test server was not cleared: job <id> of project <name> is" (match with a regex capturing id and name) and <name> !== feature: log "queue still held by <name> (job <id>) after clean-up; moving it aside and running once more", call restartServer([name]) (if it returns not finished, the step returns { finished: false, reason: <its reason>, codeCommit }), then call the runner once more with a NEW run id (newRunId()), computing the new run folder the same way as the first run. The first run folder is kept (never delete it). The second run's result is what the step returns (same shape and code path as today — refactor the runner-call + result-building into a local helper so it is not duplicated). At most one such retry per run step: if the second run also reports not-cleared, return its result as the fail; there is never a third runner call. Never retry when resumeFrom is set; never retry when <name> equals the feature.
restartServer([name]) today performs: test-server stop, status, move-aside --project <name>, start, status (verify by reading restartServer) — the test should assert that command sequence from the fake test-server's recorded calls.

Acceptance Criteria (this task's part of M63zzzzzn-AC2):
- a fresh run with testJobsDir logs "queue holders in <dir>: none" or the holders found;
- with testHome set to a home whose jobs folder differs, the step fails plainly before the runner (runner never called);
- a runner fail with "the test server was not cleared: job <id> of project <other> is ..." is followed by stop, status, move-aside --project <other>, start, status and one more runner call whose result is returned;
- a second such fail is returned as the fail, with no third runner call;
- the feature's own project and a resumed run are not retried.

Relevant Files:
- server/scripts/e2e-driver.ts (steps.run, restartServer, queueHolders, StepsConfig ~77-112, testServerPaths import)
- server/scripts/e2e-driver-queue-holders.test.ts (setup pattern; do not change its expect lines)
- server/scripts/e2e-driver-leftover.test.ts, server/scripts/e2e-driver.test.ts (existing behaviour that must keep passing)

Files Allowed To Change:
- server/scripts/e2e-driver.ts
- server/scripts/e2e-driver-queue-retry.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour (the runner script, queue rules, move-aside, prompts, schemas, round log are unchanged). Do not introduce dependencies. Do not weaken tests. All session rules apply.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-driver-queue-retry.test.ts scripts/e2e-driver-queue-holders.test.ts scripts/e2e-driver-leftover.test.ts scripts/e2e-driver.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (commands, verbatim bun summary lines)
- Test result
- Red evidence (the new test failing before the change: the failing test names)
- Unresolved issues
