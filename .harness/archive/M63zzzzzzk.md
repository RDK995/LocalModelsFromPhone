## M63zzzzzzk — Every feature-model call has a length cap and a time limit; a call that hits either is a turned-down attempt that is retried, and the feature pauses with a plain reason after the last attempt instead of hanging

Status: DONE

### Outcome

FR248 (AC247). Fix loop round 4's fix (FR137 steps 3 and 4). Run 2026-11-17T09-09-11-670Z-y3qqdt, diagnosis `.harness/evidence/e2e/2026-11-17T09-09-11-670Z-y3qqdt/diagnosis.md`, the proposed fix as this one milestone (fix_kind "code"; no prompt change). Agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"). FR150's standing rule applies. What failed: feature e2e-list-screen (85d63293) never left planning. Questions answered 09:10:45, enough at 09:12:03, plan call returned 09:13:53 with a good four-job list saved as job_list (updated_at 09:13:53.589Z); the next call, the feature checks call (runFeaturePlan -> runChecksCall -> deps.chat(..., "feature_checks", ...) in server/src/jobs/featurePlan.ts ~908), never returned or threw: no model_calls line, no checks_proposals, no waiting_for_mac, no pause; the runner failed the run under the 45-minute no-change rule at 09:58:56; the owner's real server was idle. Cause: featureModelChat (server/src/jobs/jobs.ts ~7051) sends options { num_ctx } with think: true and no num_predict, and calls chatLogged with no signal, so replyChunks waits on the stream for as long as it stays open. Fix (FR248 (1)): featureModelChat sends options.num_predict = FEATURE_NUM_PREDICT (16384; new export beside REVIEW_NUM_PREDICT) and passes AbortSignal.timeout(this.limits.featureCallWallMs ?? FEATURE_CALL_WALL_MS) (30 min; new TaskLimits field) to chatLogged, created once the call holds the slot (after the job / feature waits), so slot waiting is not counted. Sizing from the record: largest feature call ~19 000 thinking chars / 1 819 eval tokens; slowest successful feature_checks wall 1 122 680 ms; 30 min stays under the runner's 45-minute rule. Fix (FR248 (2)): a call aborted by that timeout, or ending with done_reason "length" (or eval_count == cap), surfaces as a distinct error (e.g. FeatureCallLimitError with kind "timeout" | "length"); JobCallLog outcome gains "timeout" and "length" and the model_calls line is written by featureCallLogger with it. The attempt loops in featureQuestions.ts (question call), featurePlan.ts plan call (~1067), checks call (runChecksCall ~881) and checks fix-up (~715) catch only that error, recordTurnedDown with a plain reason ("The feature model's reply did not finish within 30 minutes." / "The feature model's reply was cut off at the length limit (16384 tokens).") and continue to the next attempt; after the last attempt the feature pauses with that reason, as an ill-formed reply does today. The rewrite call gets the cap and limit but keeps its existing error path. Any other error keeps today's path. Fix (FR248 (3)) tests: a fake chat stream that never sends done (featureCallWallMs shrunk): the checks call gives up, a model_calls line with outcome timeout is written, a turned-down attempt recorded, retried, and after MAX_FEATURE_PLAN_ATTEMPTS the feature is paused with the plain reason; a "length" ending turned down and retried; a valid reply after one timeout used; question and plan calls that time out retried; the feature request carries num_predict. Fixtures: none (the run never reached a job, so there are no plan-replay or red-test fixtures to commit). Existing test assertions: none to change. Checked at planning: featureQuestions.test.ts and featureStream.test.ts check options.num_ctx and toMatchObject({ model, think }), never the whole options object; deepResearchPlanCount's whole-options check is a deep-research call, not a feature call; no existing test makes a feature call that never ends or ends with "length". Known-good replies unchanged (no step's format or order changes). Any existing expect line changing is a stop for the owner. Planned tasks: T1 FR248 (1) cap + time limit in featureModelChat and the distinct outcome in chatLogged / JobCallLog + unit test (Mid); T2 FR248 (2) retry-as-turned-down in the question, plan, checks and fix-up loops, pause after the last attempt + route tests with a never-ending fake stream (Mid); T3 AC checks and focused groups (Cheap). Signals: none. Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group in the foreground, never backgrounded (at most about 8 files per run). The owner's real server (127.0.0.1:7789) is read-only and the fix-loop driver is not started by the build. No live step; the fix loop runs the same test again once this is DONE.

Owns: FR248. Traces to: FR248, AC247, FR41, FR137, FR150. Depends on: M63zzzzzzj.

### Architecture

C16

### As-Built

.harness/as-built/M63zzzzzzk.md — RECORDED: C16 observed (C7, C4 context); 3 edges (C16->C7, C16->C4 test-only, internal C16); 7/7 files attributed; claim mismatches NONE

### Acceptance Criteria

- [x] **M63zzzzzzk-AC1**: Cap and time limit: every feature-model request (question, plan, checks, rewrite) carries options.num_predict = FEATURE_NUM_PREDICT, and with a fake stream that never sends done and a shrunken featureCallWallMs the call ends, writing a model_calls line with outcome timeout; a reply ending with done_reason "length" is reported with outcome length; time spent waiting for the slot is not counted (AC247, FR248 (1), (3)).
- [x] **M63zzzzzzk-AC2**: Retry then pause: a feature checks call that times out is recorded as a turned-down attempt with a plain reason and retried; a valid reply on the next attempt is used; when every attempt up to MAX_FEATURE_PLAN_ATTEMPTS times out the feature is paused with that plain reason instead of hanging; question, plan and fix-up calls that time out or hit the length cap are retried the same way; any other error keeps today's path (AC247, FR248 (2), (3)).
- [x] **M63zzzzzzk-AC3**: Git diff of existing test files from Baseline changes no expect line; no prompt, reply schema or menu phrase changed and no known-good reply changed; server typecheck and the focused test groups pass with counts recorded (AC247).

### Baseline

cc479017b5d63279a7f6a22ac6a7a1e19e8966b8 on m63zzzzzzk-feature-call-limits

### Evidence

- T1 — FR248 (1) cap + time limit, FeatureCallLimitError, outcome timeout/length   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS — commit 58bdb2d5; verifier .harness/evidence/M63zzzzzzk-T1-verifier.log (32 pass 0 fail, typecheck 0); red .harness/evidence/M63zzzzzzk-T1-red.log
- T2 — FR248 (2) limit hits retried as turned-down attempts in question/plan/checks/fix-up loops, pause after last; JobCallLog outcome widened; caller signal combined   Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS — commit 9c553db7; verifier .harness/evidence/M63zzzzzzk-T2-verifier.log (65 pass 0 fail, typecheck 0, replay 16 pass); red .harness/evidence/M63zzzzzzk-T2-red.log (3 pass 6 fail)
- T3 — AC3 checks and focused groups   Cheap, attempt 1, PASS — .harness/evidence/M63zzzzzzk-T3-validation.log (no existing test file modified from baseline; no check-menu/known-good/fixtures diff; groups 33/0, 60/0, 9/0, replay 16/0, typecheck 0); verifier .harness/evidence/M63zzzzzzk-T3-verifier.log
- AC1: server/src/jobs/featureCallLimit.test.ts (a)-(e). AC2: server/src/http/featureCallLimit.test.ts (a)-(g), (d2). AC3: T3 log.

### Validation

- `cd server && bun test src/jobs/featureSlot.test.ts src/jobs/featureLiveWords.test.ts src/jobs/featureChecksCall.test.ts src/jobs/featurePlan.test.ts src/jobs/featureQuestions.test.ts src/jobs/featureStore.test.ts`
- `cd server && bun test src/http/featureQuestions.test.ts src/http/featureStream.test.ts src/http/featurePlan.test.ts src/http/featurePlanChecks.test.ts src/http/featureTurnedDown.test.ts src/http/featurePause.test.ts src/http/featureChecksFixUpPause.test.ts src/http/featureChecksResume.test.ts`
- `cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts`
- `cd server && bun run typecheck`
- `cd server && bun test src/jobs/featureCallLimit.test.ts src/http/featureCallLimit.test.ts`

### Review

- Cycle 1 (2026-11-17): PASS; tier Mid, model sonnet, reason_code MID_TASKS_IN_DIFF (T1-T2 Mid/sonnet, T3 Cheap/haiku); diff cc479017..647ea0c3 (whole milestone). Per-criterion: AC1 PASS, AC2 PASS, AC3 PASS. Findings: 0 BLOCKER, 0 IMPORTANT, 0 OPTIONAL. Reviewer re-ran jobs group 28/0, http group 60/0, planReplay+redReplay 16/0, featureCallLimit tests 14/0, typecheck clean; judged the last-attempt checks limit hit pausing directly as matching FR248 (2). Log .harness/evidence/M63zzzzzzk-review.log.

### Review Cycles

0

### Follow-ups

- Planned 2026-11-17 from fix loop round 4 (FR137 steps 3 and 4), run 2026-11-17T09-09-11-670Z-y3qqdt, diagnosis fix_kind "code"; agreement: FR137 standing OK (owner, 2026-11-06: "Fully on its own (Recommended)"); the proposed fix (cap + time limit on feature-model calls, limit hits retried as turned-down attempts then paused) with its regression tests, as one milestone. 3 criteria; no complexity signals.
- Existing test assertions: none to change (checked at planning; see Outcome). Any existing expect line changing is a stop for the owner.
- Interpretation (recorded): the diagnosis's "for example 10 minutes" is raised to 30 minutes (a successful feature_checks call on record took 1 122 680 ms); FEATURE_NUM_PREDICT 16384; the limit starts once the call holds the slot; the rewrite call gets the limits but keeps its own error path. No known-good reply is out of date.
- Fixtures: none for this run (it never reached a job); pre-existing untracked/modified files left alone (ownership unclear).
- T2 note for review: in the checks loop, a limit hit on the last attempt pauses with the plain limit reason directly, whereas an ill-formed last checks reply still goes on to the checks fix-up today; AC2 says pause, so this was accepted, but the reviewer should judge it against FR248 (2).
- At the shrunken test limit the timeout message reads "within 1 second(s)"; the default (30 min) wording is exact.
