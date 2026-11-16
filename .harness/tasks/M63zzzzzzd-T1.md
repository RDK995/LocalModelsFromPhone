TASK M63zzzzzzd-T1 — one review-model decision (allow/keep) for a green-stage off-limits block the known repairs did not clear; reply parsing; one decision per task shared with FR223's dispute

Tier: Mid (sonnet). Routing: reason_code ORDINARY_IMPLEMENTATION — a new review-model call that mirrors the existing FR223 judgeDispute/disputeReviewRequest/parseDisputeVerdict pattern, a pure parser with a unit-test oracle, an event, and a budget check. The ALLOW actions (unlock + rewrite a locked test; let the next attempt change one other file) are NOT in this task — they are T2. In this task an "allow" outcome is recorded in the event and otherwise behaves exactly like keep.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzd-rules.txt and follow it exactly.

Goal:
When a GREEN-stage check run of a task is off-limits-blocked (offLimitsBlock returned a decision with blocked true) and knownRepairsFirst did not clear it (returned null), then at the point where that failed green attempt is handled (jobs.ts ~:3236-3240, just BEFORE `if (await this.disputeRedTest(...)) continue;`), the server — never the worker — makes ONE call to the job's review model asking allow or keep for one off-limits file, parses the reply in code, records the decision as a job event and a model_calls entry, and the task then goes on exactly as today.

Decisions (taken by the orchestrator; implement them, do not re-decide):
1. Where blocks come from: remember, per task, the latest uncleared green-stage block in the RunContext (e.g. a new `ctx.unclearedBlocks: Map<PlannedTask, { decision: BlockDecision; check: string; output: string }>`), set when (a) knownRepairsFirst returns null for a blocked decision at the green sites (~:4188 and ~:4271), or (b) the attempt-end observation at ~:3921 returns a blocked decision. Consume (read and delete) it at the attempt-failure point before disputeRedTest. Red-stage blocks (~:5376) and the job's final checks (~:2984, taskIndex null) open NO decision in this milestone.
2. Which file: if the task's locked red test is among decision.files, that file; otherwise decision.files[0].
3. Budget, shared with FR223 (at most one per task): no decision is opened if the job's events already hold an off_limits_decision for this task, OR any red_test_dispute for this task (detail starts `task <n>: `). And FR223's disputeRedTest must not open a dispute for a task that already has an off_limits_decision event (add that check next to `disputeOpenedFor(...)` at ~:3374). When skipped, nothing is recorded and the task goes on as today.
4. Switch: the call is made only when `this.models.disputeReview !== false` (the same switch that gates FR223's review-model judgement). With it false, no decision, task goes on as today.
5. The call: copy judgeDispute's shape (~:3411): ensureReviewModel, a fresh messages array via chatLogged with a NEW step name "off_limits_decision", signalFor(job.id), restoreJobModel in finally, a stop of the job propagates, push a model_calls entry with step "off_limits_decision" and model this.reviewModelName. Request (new method, like disputeReviewRequest ~:3444): system prompt (new text, yours to write, plain) saying it decides whether one file the task may not change should be changed/rewritten, and to reply with JSON only {"verdict": "allow" or "keep", "reason": one plain sentence}; user message with the task's goal and files, the scenario text (reuse the scenario rendering in disputeReviewRequest), the off-limits file path and its current content (trimmed, e.g. first 200 lines), the failure output (trimmed, first 40 lines), and the task's diff so far (`git diff` in the worktree of the task's changes against the commit the task started from, including uncommitted changes; trimmed, e.g. first 200 lines; empty diff says "(no changes yet)").
6. Parsing: a pure exported function in a NEW module server/src/jobs/offLimitsDecision.ts, e.g. `parseOffLimitsVerdict(content: string): { verdict: "allow" | "keep"; reason: string } | null` — accepts the JSON object (optionally inside a ```json fence, like parseDisputeVerdict in redRules.ts does — read it and follow its tolerance exactly), verdict exactly "allow" or "keep" (case-insensitive ok), non-empty string reason; anything else null. Null, or a call that throws (not a stop), is treated as keep with reason "the reply is not a readable verdict" / the error.
7. Event: one job event `{ kind: "off_limits_decision", detail }` with detail built by an exported pure function in offLimitsDecision.ts, format exactly:
   `task <n>: decided by the review model on <file> (<check> check): <allow|keep>: <reason>`
   and for an unreadable reply: `task <n>: decided by the review model on <file> (<check> check): keep (unreadable answer): <why>`.
   Also export a pure `offLimitsDecisionOpenedFor(events, taskNumber): boolean` used by decision 3.
8. The worker cannot open or win a decision: nothing the worker writes or replies creates an off_limits_decision event or changes the decision (no new tool, no reply field).

Relevant Requirements:
FR243 (4), (5); FR223 (shared budget); AC242. Milestone criteria (verbatim):
- M63zzzzzzd-AC1 (first half, this task): "Decision call: with no known fix clearing a block, captured model requests show one call to the job's review model with the task, scenario, off-limits file, failure and task diff, not to the worker or the green attempt; ..."
- M63zzzzzzd-AC2 (last clause, this task): "... "keep" and an unreadable answer leave the task going on as today (AC242, FR243 (4))."
- M63zzzzzzd-AC3: "Once per task: a second block in the same task, and an FR223 dispute after an FR243 decision (and the reverse), open no second decision and the task goes on as today; the worker cannot open or win a decision (AC242, FR243 (4), (5))."

Acceptance Criteria:
- New unit test file server/src/jobs/offLimitsDecision.test.ts: parser accepts allow/keep with reason (plain and fenced), rejects missing reason, other verdicts, non-JSON, empty; detail formats (both shapes); offLimitsDecisionOpenedFor true/false cases.
- New route test file server/src/http/jobsOffLimitsDecision.test.ts (job HTTP routes, stub model; follow the setup of server/src/http/jobsOffLimitsBlock.test.ts and jobsOffLimitsRepair.test.ts for the blocked scenarios and server/src/http/jobsRedDisputeReview.test.ts for capturing review-model requests and the stub review reply):
  (a) a tsconfig-only green block that no known repair clears → captured requests show exactly ONE request with the off_limits_decision system prompt, sent to the review model name, whose user message contains the task goal, the scenario, "tsconfig.json", the failure text and the task's diff; no worker/green-attempt request contains it; GET /v1/jobs/{id} events contain one off_limits_decision with the detail format above; model_calls has one step "off_limits_decision".
  (b) stub reply keep → same final status / attempt count as the same job with disputeReview false (task goes on as today).
  (c) stub reply unreadable (e.g. "sure") → detail says "keep (unreadable answer)", task goes on as today.
  (d) a second block in the same task (block repeats on the next attempt) → still exactly one off_limits_decision.
  (e) decision then FR223: a locked red test whose green attempts fail the same way twice after an off_limits_decision for that task → no red_test_dispute event (budget shared). And the reverse: a task with a red_test_dispute already recorded, then an off-limits block → no off_limits_decision. If (e)-reverse is not reachable through routes in a reasonable setup, cover it with a unit-level check on the budget helper plus a route test of the forward direction, and say so in Unresolved issues.
  (f) the worker cannot open one: a stub worker reply whose text contains "off_limits_decision" / "verdict: allow" on a run with NO block → no off_limits_decision event and no off_limits_decision request.
- Red first: write the tests, run them, see the new assertions fail, then implement. Record red-run counts.
- Existing focused tests below still pass unchanged.

Relevant Files:
- server/src/jobs/jobs.ts (disputeRedTest ~:3365, judgeDispute ~:3411, disputeReviewRequest ~:3444, attempt-failure handling ~:3236-3240, attempt-end hook ~:3921, green sites ~:4188/~:4271, offLimitsBlock ~:5168, knownRepairsFirst ~:5214; RunContext definition — grep `offLimitsSeen`)
- server/src/jobs/redRules.ts (parseDisputeVerdict, disputeOpenedFor ~:146 — read for patterns)
- server/src/jobs/offLimits.ts (BlockDecision)
- server/src/http/jobsOffLimitsBlock.test.ts, jobsOffLimitsRepair.test.ts, jobsRedDisputeReview.test.ts, jobsRedDispute.test.ts (read for patterns; do not edit)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/offLimitsDecision.ts (new)
- server/src/jobs/offLimitsDecision.test.ts (new)
- server/src/http/jobsOffLimitsDecision.test.ts (new)

Constraints:
- Follow existing repository patterns; short comments citing FR243 (4).
- Do not change unrelated behaviour; with no uncleared green block, every code path is exactly as before.
- Do not introduce dependencies. Do not weaken tests. No existing expect line changes (see rules file for the STOP).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/offLimitsDecision.test.ts src/http/jobsOffLimitsDecision.test.ts src/http/jobsOffLimitsBlock.test.ts src/http/jobsOffLimitsRepair.test.ts src/http/jobsOffLimitsRepairRed.test.ts src/http/jobsRedDispute.test.ts src/http/jobsRedDisputeReview.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary (method names/signatures, where the block is remembered and consumed, request contents, event detail examples, red-run counts)
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Unresolved issues
