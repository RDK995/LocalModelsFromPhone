TASK M63zzzzzzd-T5 — two route tests closing AC3 gaps: the worker cannot win a decision; an FR223 dispute first, then an off-limits block in the same task, opens no decision

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — test-only, but building the job scenario (stub model scripts across red/green attempts) needs judgement about the existing route-test harness.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzd-rules.txt and follow it exactly. This is a TEST-ONLY task: no production file changes. If a test cannot pass without a production change, do NOT change production code: return FAIL naming the behaviour the code shows (that is a real defect for the orchestrator).

Context: T1 (4b5f9d04) added the FR243 (4) review-model off-limits decision (server/src/jobs/jobs.ts decideOffLimits, server/src/jobs/offLimitsDecision.ts; event kind off_limits_decision, detail `task <n>: decided by the review model on <file> (<check> check): <allow|keep|unreadable>: <reason>`), one per task, sharing FR223's one-dispute-per-task budget (offLimitsDecisionOpenedFor). T2 (a9860328) made allow act (server/src/http/jobsOffLimitsAllow.test.ts). Existing route tests in server/src/http/jobsOffLimitsDecision.test.ts cover: (d) a repeated block gives one decision, (e) forward (decision then dispute: no dispute), (f) the worker cannot open one. The reverse direction (dispute first, then block) is today only a unit test of offLimitsDecisionOpenedFor in server/src/jobs/offLimitsDecision.test.ts. T1 decided: blocks are remembered at the green check sites only; plain assertion mismatches in the locked red test stay FR223's dispute (see server/src/http/jobsRedDisputeReview.test.ts for how a dispute is produced).

Goal: add a NEW test file server/src/http/jobsOffLimitsDecisionOnce.test.ts (reuse helpers/setups by copying patterns from jobsOffLimitsDecision.test.ts, jobsOffLimitsAllow.test.ts and jobsRedDisputeReview.test.ts; do not edit those files) with:
 (g) reverse: in one task, an FR223 red-test dispute is opened and decided first (any verdict the stub gives, e.g. "right"), then a later attempt of the same task hits a tsconfig-only green block that no known repair clears → no off_limits_decision event for that task, no review-model call with the off-limits decision step (captured model requests / job model_calls show none), and the task goes on as today (the tsconfig.json edit is still refused).
 (h) the worker cannot win: with a tsconfig-only green block, the worker's attempt replies include text that looks like an allow verdict (e.g. the same JSON shape the decider replies with, saying allow for tsconfig.json) while the stubbed review-model decision says keep → the single off_limits_decision event says keep (decided by the review model), and the worker's next tsconfig.json edit is still refused.
Red first is not meaningful for tests of existing behaviour; instead record that each new test fails if its key expectation is inverted (run once with the key expect inverted, then restore — in your own new file only) and record those counts.

Relevant Requirements: FR243 (4) "At most one such decision per task, shared with FR223's one dispute per task (an FR223 dispute after an FR243 decision, or the reverse, or a second block, goes on as today)"; FR243 (5) "The worker cannot open or win one by itself." Criterion M63zzzzzzd-AC3 (verbatim): "Once per task: a second block in the same task, and an FR223 dispute after an FR243 decision (and the reverse), open no second decision and the task goes on as today; the worker cannot open or win a decision (AC242, FR243 (4), (5))."

Files Allowed To Change:
- server/src/http/jobsOffLimitsDecisionOnce.test.ts (new) — nothing else
- .harness/evidence/M63zzzzzzd-T5-worker.log (your raw outputs)

Constraints: no production change; no existing test file edited; no new dependencies.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsOffLimitsDecisionOnce.test.ts src/http/jobsOffLimitsDecision.test.ts src/jobs/offLimitsDecision.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary (how each scenario is built; inverted-expect counts)
- Files changed
- Tests run (with pass/fail counts)
- Test result (PASS / FAIL / BLOCKED)
- Unresolved issues
