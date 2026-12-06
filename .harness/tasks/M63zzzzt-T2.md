TASK M63zzzzt-T2 (tier Top, model opus, reason_code CROSS_CUTTING: a new job end path in the red gate of server/src/jobs/jobs.ts that must reach the feature store and the feature move-on in server/src/jobs/featureJobs.ts, with a job end-state and feature outcome choice; lifecycle across two components)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzt-rules.txt first and follow it exactly.

Goal:
FR216 part (2), the run-time safety net. When a FEATURE job's red gate finds that every scenario marked new passed before the work (the case that today leads to a mislabel send-back, and after MAX_MISLABEL_SEND_BACKS to stuck at red_gate), and the feature's check run recorded for the previous job (a check_runs entry with after_job === job.feature.index - 1; if several, the latest) shows EVERY feature check planned for this job (feature.checks entries whose `job` === job.feature.index) with result "pass", the job is NOT sent back and does NOT become stuck. Instead it ends as already done by earlier work:
- an event on the job names the check run (its after_job and commit) and the checks that already passed (scenario names);
- the job leaves the run with no commit and no sign-off asked; its ended state is an existing non-stuck JobState (suggested "stopped", with the already-done event explaining it) unless the store genuinely needs a new one — choose, keep it minimal, and record the choice in your return;
- the feature records the job's outcome as "already_done" (extend the outcome union at server/src/jobs/featureStore.ts:128-129, and the matching @shared/api type if the union is mirrored there — that is a data type, not a model prompt/schema);
- the feature moves on exactly as after an approval: next job made (deps.makeJob / startFeatureJob as in moveOnFromApprovedJob), or the feature "done" after the last job; with NO fast-forward (the job added no commit). Do not re-run the feature checks for this job (no new commit). Prefer reusing moveOnFromApprovedJob's tail (e.g. factor out the after-fast-forward part, or add an option) over duplicating it; moveOnFromApprovedJob's behaviour for approvals must stay byte-for-byte the same.
When the check run is missing (not yet recorded — it is written in the background after an approval), was recorded for another job, shows any of this job's planned checks not "pass", the job has no planned checks in feature.checks, or the job is not a feature job (job.feature undefined), today's send-back and stuck behaviour is unchanged.
This is FR216 part (2) only. Part (1) (plan-step refusal in featurePlan.ts) is task T1 being done by another worker in the same tree; do NOT touch featurePlan.ts.

Relevant Requirements (read in full):
- FR216 in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md lines 4355-4395; AC215 lines 6155-6162.
- Milestone: /Users/ryankenny/Projects/CodingHarnessv2/.harness/milestones.md section "## M63zzzzt" (lines 3824-3871): Outcome, Acceptance Criteria, Follow-ups (incl. "Interpretation (recorded)").
- Diagnosis: /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/e2e/2026-11-12T12-36-19-678Z-572c8x/diagnosis.md (layer 2) and that run's feature.json (check_runs[0], after_job 1, commit 595875c; checks with job 1,1,2,2).

Acceptance Criteria (M63zzzzt-AC4, AC5, plus your share of AC6):
- AC4: With a scripted model, a feature job 2 whose feature has a check run with after_job 1 showing every one of job 2's planned feature checks as "pass", and whose red gate finds every new scenario passing before the work, is not sent back and does not become stuck: it ends as already done by earlier work with an event naming the check run, adds no commit (feature branch / job branch tip unchanged), the feature records outcome "already_done" for it and moves on (to done when it is the last job; to making job 3 when there is one). Test both: a 2-job feature (→ done) and a 3-job feature (→ job 3 made).
- AC5: The same red gate case with no check run recorded, with a check run for another job (e.g. after_job 0 or 2), with one of job 2's planned checks not "pass", or for a job that is not a feature job, sends the checks back and after MAX_MISLABEL_SEND_BACKS becomes stuck exactly as today (assert stuck.failing_check "red_gate" and the send-back requests as the existing mislabel tests do).
- AC6 (your share): no changed or removed expect line in any existing test file; no prompt or model-reply schema change; plan replay keeps every accepted id and red replay gets none wrong outside known-wrong.json (report the summary lines); typecheck passes.

Pointers (from reconnaissance; verify yourself):
- server/src/jobs/jobs.ts: MAX_MISLABEL_SEND_BACKS = 2 at line 146; sendBacksUsed at 369; settleScenariosByCommand from ~2503 — `if (left.length === 0) {` at 2531, cap check 2532, `await this.sendBackMislabelled(` at 2534 with sign "new_passed"; sendBackMislabelled at 2562 with the stuck branch at 2570-2580 (markStuck, failing_check "red_gate"). Other sendBackMislabelled callers at ~2323 (`if (mislabelled && !rewrite) {`) and ~2455. Find every path where "all new scenarios passed before the work" leads to a send-back or stuck, and apply the safety net to those (the "new_passed" case only — not other mislabel signs, and not a mix where some new scenario failed). Note the cap-reached path at 2532 returns false — understand what the caller then does and make sure the safety net applies before any send-back (on the first occurrence, not only at the cap).
- Job feature link: job.feature?: { id; index; total; branch } (server/src/jobs/jobStore.ts:303). Find how jobs.ts reaches the feature store and how an approval reaches moveOnFromApprovedJob today (likely a deps callback wired in server/src/http/ or server/src/index); wire the already-done path the same way (a new optional dep/callback is fine).
- server/src/jobs/featureJobs.ts: moveOnFromApprovedJob 192-245 (fast-forward 199-208, background runChecks 209-219, done 220-223, next job 224-243); outcome "approved" written at ~178, pausing outcomes at ~285.
- server/src/jobs/featureStore.ts: checks?: Array<{ scenario; job: number }> at 114; jobs?[].outcome at 125-129; check_runs?: FeatureCheckRun[] at 183. FeatureCheckRun built at server/src/jobs/featureChecks.ts:54 ({ at, after_job, commit, results, passed, total, summary }); find its per-result shape in @shared/api (shared/ folder) and how a result maps to a check (by scenario name or index) and what "pass" looks like.
- Test pattern to copy: server/src/http/featureRetryKeepsChecksMislabel.test.ts (featureWithJob 159, runJob(jobId, scripted) 174, pauseAtJob 183, approveThenPause 191; fake.requests). Also server/src/http/featureChecksRewritten.test.ts (red gate + check runs, job 1).

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/featureJobs.ts
- server/src/jobs/featureStore.ts (outcome union only, plus anything strictly needed to record it)
- shared/ type file defining the feature job outcome union, ONLY if the union is mirrored there (list it)
- the http/app wiring file that passes the feature move-on dependency into the job runner, ONLY if needed (list it)
- server/src/http/featureJobAlreadyDone.test.ts (new)
- client code that switches exhaustively over the feature job outcome union, ONLY if typecheck requires it (list it; minimal label)

Constraints:
- Follow existing repository patterns. No new dependencies. Do not weaken tests. Do not change unrelated behaviour.
- Existing tests' assertions unchanged. Made-up model answers in existing tests may be edited with assertions unchanged (class-level OK) — list each (file:line); any existing expect line change is a stop: return BLOCKED naming file:line and received value.
- Unchanged: single-job red gate rules, MAX_MISLABEL_SEND_BACKS, the checks call and fix-up, FR215 harness-folder refusal, every plan check, every prompt and model-reply schema, moveOnFromApprovedJob's behaviour for approvals.
- Red -> Green: write the new tests first and see them fail, then implement.

Tests:
- cd server && bun test src/http/featureJobAlreadyDone.test.ts src/http/featureJobs.test.ts src/http/featureChecksRun.test.ts src/http/featureJobProvesChecks.test.ts src/http/featureRecord.test.ts src/http/featureChecksRewritten.test.ts src/http/featureRetryKeepsChecksMislabel.test.ts
- cd server && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts src/jobs/planReplay.test.ts
- cd server && bun run typecheck
- If you change shared/ or client types, also run any typecheck the repo has for them (check package.json scripts) and report it.

Return:
- Summary
- Files changed
- Tests run (each command, pass/fail counts)
- Test result
- Replay summary lines
- Any edited made-up model answer in an existing test (file:line) — assertions unchanged
- Interpretation choices made (end state, wiring, check-result matching)
- Unresolved issues
- Terminal status: PASS, FAIL, BLOCKED or CONTINUE (with handoff path .harness/tasks/M63zzzzt-T2-handoff.md)
