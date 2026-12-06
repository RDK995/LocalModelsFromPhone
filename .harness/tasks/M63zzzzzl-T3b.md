TASK M63zzzzzl-T3b — The driver's ordinary fresh run turns the runner's queue check on through an explicit command-line flag; plain command-line runs without the flag are unchanged

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: re-scoped after T3 attempt 4 showed that turning the check on unconditionally in the plain CLI fresh path changes existing M63zj assertions; a flag keeps runs without it unchanged (FR228 (3): "The check is an option of the runner that the fresh-run path turns on; runs without it are unchanged").

Goal:
T3's code is uncommitted in the working tree (server/scripts/e2e-runner.ts: RunnerOptions.queueCheck, local holdsQueue, GET /v1/jobs check before POST /v1/projects, currentJob tracking, stall reason suffix; resumeRun's fresh fallback ~733 passes queueCheck: true; new test server/scripts/e2e-runner-queue-check.test.ts). Build on it, do not start over. Packet .harness/tasks/M63zzzzzl-T3.md describes the whole of FR228 (3)(4) — read it.
Remaining gap: the driver's ordinary fresh run (server/scripts/e2e-driver.ts ~420-450: --base-url without --resume-from) runs the runner's plain CLI fresh path (e2e-runner.ts ~799, `result = await runFeature({ baseUrl: baseUrl!, token: token!, ...shared })`) without the check. Turning it on unconditionally there broke existing tests M63zj-AC1/AC2/AC3 and M63zj-AC3 in scripts/e2e-runner.test.ts (evidence .harness/evidence/M63zzzzzl-T3-cli-on.log), which is not allowed.
Do:
1. Add a runner command-line flag (name it consistently with the runner's existing flags, e.g. `--queue-check`) that sets queueCheck: true on the plain fresh path at ~799 only (never on the resume path). Without the flag the plain path sends exactly the same requests as today.
2. Make the driver pass that flag on its ordinary fresh run (and, if the driver has a separate fresh fallback in its resume handling that goes through the plain path, there too), never on --resume-from. Read how e2e-driver.ts builds the runner's command line.
3. Test: in server/scripts/e2e-runner-queue-check.test.ts add a test that the CLI with the flag (plain fresh path, stand-in server as the existing CLI tests in e2e-runner.test.ts do it) fails before POST /v1/projects when GET /v1/jobs lists an interrupted job of another project, and a test that the driver's fresh-run command line includes the flag and its resume command line does not (use whatever seam the driver already exposes for building its command; if none, a minimal exported pure function with no behaviour change). Red first, then green.
4. If ANY existing test (any file under server/scripts/, including driver tests that assert the runner's exact command line) would need an assertion changed, STOP and report FAIL with the exact test names and lines; do not edit any existing test file.

Relevant Requirements: .harness/requirements.md FR228 (3) lines 4615-4619, (4) 4620-4621; criterion M63zzzzzl-AC3 (milestones.md line 3999).

Files Allowed To Change:
- server/scripts/e2e-runner.ts
- server/scripts/e2e-driver.ts
- server/scripts/e2e-runner-queue-check.test.ts
- .harness/evidence/M63zzzzzl-T3b-*.log

Constraints:
- Unattended run: never ask questions; never push; never commit; never git stash, reset --hard, checkout -- <path>, restore, clean. Never restart com.harness.server, never use launchctl; 127.0.0.1:7789 GET only (tests never contact it or 7799; stand-ins on port 0 only). Never start the fix-loop driver for real. No shell while/until polling loops or sleep-and-check. Never copy tokens into any file/log/message.
- Tests from server/, foreground only, at most ~8 files per bun test run.
- Known pre-existing failures, not yours: 2 tests in scripts/e2e-runner-busy.test.ts ('M63zk-AC4: before a run it sends the fake real server GET requests only...' and 'M63zk-AC4: the report says when the real server became busy...') fail at baseline. No other test may start failing.
- Another worker is concurrently editing server/src/jobs/*.ts and server/src/http/jobsRestart.test.ts / jobsQueueWaitReason.test.ts; do not touch server/src or shared; a typecheck error only there is not yours.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test scripts/e2e-runner-queue-check.test.ts scripts/e2e-runner.test.ts scripts/e2e-runner-leftover.test.ts scripts/e2e-runner-failures.test.ts scripts/e2e-runner-busy.test.ts scripts/e2e-runner-resume.test.ts ; bun test scripts/e2e-driver*.test.ts ; bun run typecheck && bun test src/jobs/planReplay.test.ts && bun test src/jobs/redReplay.test.ts
(e2e-runner-busy shows exactly the 2 known baseline failures; everything else passes. If scripts/e2e-driver*.test.ts matches more than ~8 files, split it into groups.)

Return: Summary (exact flag name and reason strings); Files changed; Tests run (counts per group); Test result; Unresolved issues.
