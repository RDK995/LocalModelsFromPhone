TASK M63zzzzzl-T2b — Tighten the new AC2 test so the second queued job is shown to START, not merely leave the queue

Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail: test written from an assertion this packet states; one new test file of this milestone.

Goal:
T2 (packet .harness/tasks/M63zzzzzl-T2.md; its code is uncommitted in the working tree: server/src/jobs/jobs.ts and the new server/src/http/jobsStartCheckTimeout.test.ts) added the start check limit. In jobsStartCheckTimeout.test.ts, the two "never-answering ..." tests (loop over `which` of "version" / "tags", ~lines 123-145) switch `c.mode[which] = "answer"` only after the first job is stuck — but the scheduler starts the second job's check at once after the first is refused, while the mode is still "hang", so the second job may also be refused. The test therefore accepts `stuck` for the second job (~lines 139-143). Criterion M63zzzzzl-AC2 says "the next queued job then starts".

Change the test only:
1. Make the hang one-shot: the first call of the hanging check (version or tags, per `which`) never answers; every later call answers normally. Implement it in the test's fake (in `setup`, earlier in the same file) — e.g. a "hang_once" mode or a counter — so it is deterministic and does not depend on when the test flips the mode. Remove the late `c.mode[which] = "answer"` switch if no longer needed.
2. Replace the second-job assertion with: the second job reaches `running` (wait with the file's `until` helper for `j.state === "running"`, or for a state past running if the fake pipeline can move it on quickly — but it must not be `stuck` and must have no `start_refused` event). Assert `c.refusals(second)` is `[]`.
3. Keep the first-job assertions (stuck reason equals the exact refusal text; start_refused details equal `[stuck.reason]`) unchanged. Keep test (c) unchanged.
Do not change server/src/jobs/jobs.ts. If the second job cannot reach running with a one-shot hang, return FAIL with what you observed; do not loosen the assertion.

Relevant Requirements: .harness/requirements.md FR228 (2) lines 4611-4614. Criterion M63zzzzzl-AC2.

Acceptance Criteria:
- Both "never-answering" tests assert the second job reaches running with no start_refused event; no assertion accepts stuck for the second job.
- Every test in the Tests line passes; typecheck exit 0.
- Only server/src/http/jobsStartCheckTimeout.test.ts changes.

Files Allowed To Change:
- server/src/http/jobsStartCheckTimeout.test.ts
- .harness/evidence/M63zzzzzl-T2b-*.log

Constraints:
- Unattended run: never ask questions — if blocked, return FAIL with the reason. Never push; never commit. Never git stash, reset --hard, checkout -- <path>, restore, clean. Never restart com.harness.server, never use launchctl; 127.0.0.1:7789 GET only (tests never contact it). No shell while/until polling loops or sleep-and-check. Never copy tokens into any file/log/message.
- Tests from server/, foreground only, never backgrounded, at most ~8 files per bun test run.
- Do not touch any other file.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsStartCheckTimeout.test.ts && bun run typecheck && bun test src/jobs/planReplay.test.ts && bun test src/jobs/redReplay.test.ts

Return: Summary; Files changed; Tests run (counts per command); Test result (PASS/FAIL); Unresolved issues.
