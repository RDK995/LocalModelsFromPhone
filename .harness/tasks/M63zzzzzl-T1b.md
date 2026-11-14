TASK M63zzzzzl-T1b — Owner-approved edit of the jobsRestart M42-AC3/AC4 test so its queued-job comparison ignores the new computed waiting_to_start_because field and waiting_to_start events, plus a check that q1 waits behind interrupted x

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: one existing test edited exactly as the owner approved; assertion shapes stated below.

Goal:
T1 (already in the working tree, uncommitted: server/src/jobs/jobQueue.ts, jobs.ts, server/src/http/jobRoutes.ts, shared/api.ts, new server/src/http/jobsQueueWaitReason.test.ts) adds a computed `waiting_to_start_because` field to the job reply and records `waiting_to_start` events on a queued job. The existing test server/src/http/jobsRestart.test.ts
'M42-AC3 and M42-AC4: every job keeps its state and record across a restart; run on my word waits for Run queue after a throw-away' (starts line 351) now fails only because q1's (and possibly q2's) reply differs across the restart in that field and those events. The owner approved (2026-11-14, "Adjust test (Recommended)") exactly this change:
- the test's queued-job comparison (line ~397 `for (const id of kept) expect(await b.get(`/v1/jobs/${id}`)).toEqual(bodiesBefore[id]);`, and, only if it also fails for the same reason, the list comparison at line ~401 `expect(listAfter.filter((j) => j.id !== x)).toEqual(listBefore.filter((j) => j.id !== x));`) ignores the new computed `waiting_to_start_because` field and any event whose kind is `waiting_to_start`; every other field and every other event is still compared exactly as before. Do it with a small local helper in the test file (e.g. `withoutWaitReason(body)` returning a copy without `waiting_to_start_because` and with `events` filtered to drop `waiting_to_start` kind entries — read jobsQueueWaitReason.test.ts / server/src/jobs/jobStore.ts JobEvent to find the event kind field name) applied to BOTH sides of the comparison.
- add one new check after the restart: q1's reply `waiting_to_start_because` names the interrupted job x, i.e. it equals the exact reason text T1 produces for an interrupted holder (read server/src/jobs/jobQueue.ts for the exact shape, "job <id> (<project>) is <state>"; expect it to contain x and "interrupted", or equal the exact string if the project name is known in the test).

Relevant Requirements:
.harness/requirements.md FR228 (1) (lines 4606-4610). .harness/milestones.md `## M63zzzzzl` Follow-ups "Owner decision 2026-11-14" (line ~4033). Criterion M63zzzzzl-AC4 (owner-approved exception to "changes no expect line").

Acceptance Criteria:
- The jobsRestart.test.ts test above passes, and every other test in that file passes.
- Only that one test is edited; only the comparison line(s) named above change, plus the new q1 check and the helper. No other expect line in any file changes. No other test file is edited.
- Your return lists every changed or added expect line as `server/src/http/jobsRestart.test.ts:<line>: <old> -> <new>` (use `(new)` for an added one).
- Do NOT edit any production file (T1's code is fixed for this task). If the test still fails for a reason other than the new field/events, stop and report it (FAIL) rather than changing anything else.

Relevant Files:
- server/src/http/jobsRestart.test.ts (351-426)
- server/src/jobs/jobQueue.ts (read only: reason texts)
- server/src/jobs/jobStore.ts (read only: JobEvent shape)
- server/src/http/jobsQueueWaitReason.test.ts (read only: how events are read)

Files Allowed To Change:
- server/src/http/jobsRestart.test.ts
- .harness/evidence/M63zzzzzl-T1b-*.log

Constraints:
- Unattended run: never ask questions; never push; never commit; never git stash, reset --hard, checkout -- <path>, restore, clean. Never restart com.harness.server, never use launchctl; 127.0.0.1:7789 GET only (tests must not contact it). No shell while/until polling loops or sleep-and-check. Never copy tokens into any file/log/message.
- Run tests from server/, in the foreground, at most ~8 files per bun test run, never backgrounded.
- Another worker may be editing server/scripts/e2e-runner.ts and server/scripts/e2e-runner-queue-check.test.ts at the same time; do not touch those; a typecheck error only there is not yours.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsRestart.test.ts src/http/jobsQueueWaitReason.test.ts src/http/jobsQueue.test.ts src/http/jobsOllamaVersion.test.ts src/http/jobsModelConfig.test.ts src/http/jobsPackages.test.ts src/http/jobsStop.test.ts && bun run typecheck && bun test src/jobs/planReplay.test.ts && bun test src/jobs/redReplay.test.ts

Return:
- Summary
- Files changed
- Changed expect lines (file:line, old -> new)
- Tests run (with pass/fail counts)
- Test result
- Unresolved issues
