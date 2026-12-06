TASK M63zzzzzzd-T2 — act on an "allow" decision: a locked red test is unlocked and rewritten through the red gate (FR223's path); any other off-limits file may be changed by the task's next attempts, only that one file, shown in the task's commit and job events

Tier: Top (opus). Routing: reason_code CROSS_CUTTING — changes the file guard's allowed set per task (applyEdit, guardAndCommit, the off-limits context, the attempt prompt's file list) and the attempt lifecycle (go back to red mid-ladder); a mistake lets the worker change files it must not, which is expensive and hard to detect.

FIRST read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzzzd-rules.txt and follow it exactly.

State at start (T1, committed 4b5f9d04): server/src/jobs/jobs.ts `decideOffLimits(job, index, worktree, ctx)` (~:3501) is called in the attempt-failure handling (~:3250) just before `disputeRedTest`. It records one `off_limits_decision` event per task (detail from `offLimitsDecisionDetail` in server/src/jobs/offLimitsDecision.ts, format `task <n>: decided by the review model on <file> (<check> check): <allow|keep>: <reason>`) and today treats allow like keep. The file decided on is the task's locked red test when it is among the blocked files, else the first blocked file. Blocks are remembered only at the green check sites (~:4306, ~:4391) when known repairs did not clear them; the attempt-end site (~:3921) is deliberately NOT remembered (an ordinary assertion mismatch in the locked red test stays FR223's dispute; do not change that).

Goal:
Make "allow" act, and nothing else:
A. Allow on the task's locked red test → exactly FR223's "wrong" path: call the existing `returnTestToRed(job, worktree, ctx, ladder, task, red.path, <feedback>, <trimmed failure>)` (~:3349, as disputeRedTest ~:3395 does) and `continue` the ladder loop (no attempt used, as for a dispute). The rewrite must fail first and pass the same red gate before it is locked; a rewrite that passes at once or fails the gate is not locked (returnTestToRed's existing behaviour — reuse, do not re-implement). Feedback text: reuse `ruleFeedback("dispute-review-model", ...)` or an equivalent existing feedback builder with the decision's reason; no new prompt wording beyond that reason.
B. Allow on any other file F → from the task's next attempt on (for the rest of that task), F is one of that task's changeable files: the edit applier (applyEdit ~:4574 `jobFiles(job, task)`), the attempt's listed allowed files (~:3849, ~:4518), the file guard in guardAndCommit (~:5630, `taskFiles`), the check guards' taskFiles (grep `taskFiles: jobFiles(job, task)`), and the off-limits context in offLimitsBlock (so F no longer counts as off-limits for that task). Only F: every other off-limits file (another config such as package.json or bunfig.toml, a locked check, a server-written file) is still refused exactly as today. Other tasks are unaffected.
   - Derive the allowance from the job's events (so it survives a resume): add a pure exported `offLimitsAllowedFile(events, taskNumber): string | null` to server/src/jobs/offLimitsDecision.ts returning F when the task's off_limits_decision says allow on a file that is not the locked red test (store whatever is needed in the event detail to tell; the detail format must stay as above — e.g. compare F with the task's red test path at the call site, or have decideOffLimits return the outcome and file). Unit-test it.
   - When a commit of that task includes F, push one job event `{ kind: "off_limits_file_changed", detail: "task <n>: changed <F>, allowed by the review model's decision" }`, and F is in that task's commit (git show --name-only of the task commit lists F).
C. Keep and unreadable: unchanged (task goes on as today). Make decideOffLimits return the outcome (and file) so the call site can act.
D. Add "off_limits_decision" to the `JobCallLog["step"]` union in server/src/jobs/jobModel.ts and remove T1's cast in jobs.ts.

Relevant Requirements:
FR243 (4), (5); FR223 (red gate rewrite); AC242. Milestone criteria (verbatim):
- M63zzzzzzd-AC1 (second half, this task): "... a stub "allow" on a locked test unlocks it and a new red test for the same scenario is written through the red gate (fails first; one that passes at once or fails the gate is not locked) (AC242, FR243 (4))."
- M63zzzzzzd-AC2 (this task, except the keep/unreadable clause done in T1): "Allow on another file: a stub "allow" for tsconfig.json lets the next attempt change only that file, the change shown in the task's commit and job events, while a change to any other off-limits file is still refused; ..."

Acceptance Criteria:
- New route test file server/src/http/jobsOffLimitsAllow.test.ts (job HTTP routes, stub model; reuse the setups of server/src/http/jobsOffLimitsDecision.test.ts, jobsRedDisputeReview.test.ts (its "wrong" verdict cases show what the red-gate rewrite looks like in events/checks/protected_tests) and jobsOffLimitsBlock.test.ts):
  (1) locked red test that fails only the type check at a green check, no repair clears it, stub decision allow → the test is unlocked (events/protected_tests show it), a new red test for the same scenario is requested and must fail first; when the rewrite fails first and passes the gate it is locked (new sha in protected_tests); (1b) a rewrite that passes at once is not locked; (1c) a rewrite that fails the gate is not locked. (Mirror how jobsRedDisputeReview.test.ts asserts these for FR223; if it already proves 1b/1c generally through returnTestToRed, one route case for 1 plus one for 1b is enough — say so.)
  (2) tsconfig-only green block, stub allow on tsconfig.json → the next attempt's edit of tsconfig.json is applied, the task's checks pass, the task commit lists tsconfig.json, an off_limits_file_changed event names it; the attempt's allowed-file list shown to the worker includes tsconfig.json only after the decision.
  (3) same job, but the next attempt also edits another off-limits file (e.g. package.json or bunfig.toml, or a locked check) → that edit is still refused exactly as today (same refusal event/check text as without the decision).
  (4) another task of the same job cannot change tsconfig.json.
  (5) keep → no change to the allowed files (tsconfig.json edit still refused next attempt).
- Unit tests for offLimitsAllowedFile in server/src/jobs/offLimitsDecision.test.ts (add tests only; this file is new in this milestone, T1's existing expect lines unchanged).
- Red first: write the tests, see them fail, then implement. Record red-run counts.
- Existing focused tests below pass unchanged.

Relevant Files:
- server/src/jobs/jobs.ts (decideOffLimits ~:3501, call site ~:3250, disputeRedTest ~:3365, returnTestToRed ~:3349, attempt prompt file lists ~:3849 / ~:4518, applyEdit ~:4574, guardAndCommit ~:5630, offLimitsBlock, jobFiles ~:264)
- server/src/jobs/offLimitsDecision.ts, server/src/jobs/jobModel.ts
- the file guard module used by runGuard/applyEdit (grep their imports) — read; change only if the allowed set cannot be passed in
- server/src/http/jobsOffLimitsDecision.test.ts, jobsRedDisputeReview.test.ts, jobsGuards.test.ts (read for patterns; do not edit)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/offLimitsDecision.ts
- server/src/jobs/offLimitsDecision.test.ts (add tests only)
- server/src/jobs/jobModel.ts (step union only)
- the guard/edit module file(s) behind runGuard / applyEdit, only if the allowed set cannot be passed in from jobs.ts (say which and why)
- server/src/http/jobsOffLimitsAllow.test.ts (new)

Constraints:
- Follow existing repository patterns; short comments citing FR243 (4).
- With no allow decision, every code path is exactly as before.
- Do not introduce dependencies. Do not weaken tests. No existing expect line changes (see rules file for the STOP).

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsOffLimitsAllow.test.ts src/http/jobsOffLimitsDecision.test.ts src/jobs/offLimitsDecision.test.ts src/http/jobsRedDisputeReview.test.ts src/http/jobsGuards.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsOffLimitsBlock.test.ts src/http/jobsOffLimitsRepair.test.ts src/http/jobsRedDispute.test.ts src/http/jobsRedGreen.test.ts src/http/jobsTsconfigDom.test.ts
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun run typecheck

Return:
- Summary (how allow is acted on for each case, where the allowed file enters each guard, event detail examples, red-run counts)
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Unresolved issues
