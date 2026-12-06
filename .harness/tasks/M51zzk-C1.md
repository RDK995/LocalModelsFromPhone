TASK M51zzk-C1 (review cycle 1, finding 1)

Routing: tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION, detail: one added limit check in the passing-red-gate path plus one new stage label, but the new test must push a fake clock past the limit during non-model setup work (tidy / red gate), which needs some test design.

Goal:
FR87's setup limit must also stop a job whose limit is passed during setup work that is not a model call (lint/typecheck tidy, the red gate, the frozen-checks hash/commit). Today, if the red gate PASSES after the limit has been passed, the job goes straight on to planning and makes the planning model call. It must instead become stuck with the setup reason and the stage "the red gate", and make no further model call.

Review finding (read it in full): .harness/reviews/M51zzk-cycle1.md, "## Findings" -> "### 1" (lines 61-76). Also its AC1 row (lines 11-21).

Relevant Requirements:
- .harness/requirements.md FR87 (read it; locate with `grep -n 'FR87' .harness/requirements.md`). Setup is "from creation until planning starts ... step definitions and FR67's red gate". "Once passed - at the latest when the model call in flight returns - the job makes no further model call and becomes stuck ... and the stage it was in".

Acceptance Criteria (verbatim):
- M51zzk-AC1: Through the server API with a fake clock and a scripted fake Ollama, a job whose setup passes 30 minutes (server setting, default 30) becomes *stuck* with the reason "Setup took longer than 30 minutes" and the stage it was in, and makes no further model call once the call in flight returns.

Current state of the tree (all committed on branch m51zzk-setup-time-limit):
- server/src/jobs/jobs.ts: `SETUP_STAGE` (~:251-257) holds the plain-words stage labels; `setupLimitPassed(job, stage)` (~:479-491) makes the job stuck with reason "Setup took longer than N minutes" and output "<reason>, during <stage>." and returns true. It is called around every setup model call. In `writeAndProveChecks`, the `if (passed) { ... }` block (~:1546-1562) goes hashChecks -> commitUnlessStopped -> state running / stage planning -> `this.pauseSetupClock(job)` -> `runJob(id)` with no limit check.
- The setup clock reads `this.limits.clock ?? Date.now` (TaskLimits.clock, injected by tests).

Decision already taken (do this):
1. Add `redGate: "the red gate"` to `SETUP_STAGE`.
2. In the `if (passed)` block, BEFORE `job.frozen_checks = hashChecks(...)`, add `if (this.setupLimitPassed(job, SETUP_STAGE.redGate)) return;` with a short FR87 comment. Leave the step files in the worktree (do not delete them; FR87 keeps the worktree). Do not change the failing-red-gate path or any other check.
3. Add ONE new test to server/src/http/jobsSetupLimit.test.ts in the existing `describe` block, named starting "M51zzk-AC1:", e.g. "M51zzk-AC1: the limit passed during the red gate (no model call in flight) -> stuck during the red gate, no plan call". It must: get a job through questions/proposal/approval and step definitions + step-definition review with setup still UNDER the limit at the post-review check, then have the fake clock pass the limit before the passing red gate's result is acted on; assert state "stuck", `stuck.reason` exactly "Setup took longer than 30 minutes" (default limit, or use an explicit setupLimitMs and the matching text), `stuck.output` contains "during the red gate.", no `plan` (and no worker) call was made (use the file's `chatsSince`/`noFurtherCalls` helpers), and the worktree is still on disk.
   How to move the clock during non-model work is your design. The file's fake clock is `clockMs` read via `taskLimits.clock: () => clockMs`; replies advance it via `advance`. Options: (a) give that one server (serverWith(name, { clock: ... })) a clock closure that, once armed by the step_definition_review reply, adds time per read or per real elapsed ms so the post-review check stays under and the next read (after the red gate) is over; (b) any other deterministic approach that does not touch production code beyond steps 1-2. Do NOT add test-only hooks to production code. Prefer deterministic over real-time-dependent; if you rely on real elapsed time, keep a wide margin and explain it in a comment.
   The test must FAIL (red) on the current code (job reaches planning / makes a plan call) and PASS after steps 1-2. Write the test first and record the red run.

Relevant Files:
- server/src/jobs/jobs.ts (SETUP_STAGE ~:251; setupLimitPassed ~:479; writeAndProveChecks passed block ~:1546)
- server/src/http/jobsSetupLimit.test.ts (harness at :1-200; existing AC1 tests ~:201-265 show the pattern)
- server/src/http/jobsRedGate.test.ts (regression only)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsSetupLimit.test.ts
- .harness/evidence/M51zzk/C1-red.log (new: the failing run of the new test before the production change)

Constraints:
- Follow existing patterns. Do not change unrelated behaviour. Do not edit, weaken or delete any existing test (add only the new one).
- Fake clock / fake Ollama tests only; nothing live; no action on the Mac's running server.
- Focused tests only, in the FOREGROUND. NEVER run the full server suite (`bun test` with no file list); never run anything in the background.
- Do not commit; do not git stash/reset/checkout.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsSetupLimit.test.ts src/http/jobsRedGate.test.ts src/http/jobsChecks.test.ts src/http/jobsReviewModel.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (pass/fail counts and exit status)
- Unresolved issues
