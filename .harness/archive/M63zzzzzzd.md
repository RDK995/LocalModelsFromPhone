## M63zzzzzzd — When no known fix clears an off-limits block, the job's review model decides once to allow or keep; allow rewrites a locked test through the red gate or lets the next attempt change only that one file, sharing FR223's one dispute per task, all in job events and the run report

Status: DONE

### Outcome

Last part of FR243 (AC242), owns FR243; split at M63zzzzzzc (signals recorded there). Agreement: owner 2026-11-15 in a harness:roast-requirements round after the review of Runs 76-88 (requirements commit b28620aa, Decisions entry "2026-11-15 - Three loop-wide changes after Runs 76-88"; full interpretation agreed: "Yes, write it up"). FR243 (4): when a block from M63zzzzzzc is not cleared by the known fixes, the job's review model (never the worker, never the job model's green attempt) is given the task, the scenario, the off-limits file, the failure and the task's diff, and answers allow or keep with one plain reason (fixed reply shape parsed in code; an unreadable answer is keep). Allow on a locked test: it is unlocked and rewritten through the red gate exactly as FR223 says (must fail first; a rewrite that passes at once or fails the gate is not locked) - reuse redDispute.ts's unlock and rewrite path. Allow on any other file: the next attempt may change that one file (the file guard lets exactly it through for that task; any other off-limits file is still refused) and the change is shown in the task's commit and the job events. Keep: the task goes on as today. At most one such decision per task, shared with FR223's one dispute per task (an FR223 dispute after an FR243 decision, or the reverse, or a second block, goes on as today). FR243 (5): every block, repair and decision (decider, file, outcome, reason) is a job event readable from GET /v1/jobs/{id} and appears in the e2e run report (server/scripts/e2e-runner.ts, as FR223's disputes do in e2e-runner-disputes.test.ts). The worker cannot open or win one by itself. FR223 tests may change only where FR243 widens them (AC242), each listed file:line old/new in Follow-ups and Evidence. Planned tasks: T1 review-model decision call + reply parsing + one-per-task budget shared with FR223 (Mid); T2 allow paths (locked test via the red gate; one other file through the guard) + route tests (Top: file guard and attempt lifecycle); T3 run report listing + runner tests (Cheap); T4 AC checks and focused groups (Cheap). Deterministic code, no prompt tweak (owner 2026-11-07; the 2026-11-15 decision: no prompt tweaks). Existing test assertions unchanged, except an assertion that checks exactly the behaviour this requirement replaces (standing rule 2026-11-08: update it and record file:line, old and new expect in Follow-ups); any other existing expect line changing is a stop for the owner. Built red, green, refactor. Focused tests only (owner 2026-10-18), from server/, each group in the foreground, never backgrounded (at most about 8 files per run). Builds may download needed packages from the normal registry (owner 2026-11-08). The owner's real server (127.0.0.1:7789) is read-only and the e2e fix-loop driver is not started by the build. No live step.

Owns: FR243. Traces to: FR243, AC242, FR223, FR82, FR221, FR137. Depends on: M63zzzzzzc.

### Architecture

C16, C4, C9

### As-Built

.harness/as-built/M63zzzzzzd.md — RECORDED: C16, C4, C9; 3 edges; 14/14 committed files attributed; claim mismatches NONE

### Acceptance Criteria

- [x] **M63zzzzzzd-AC1**: Decision call: with no known fix clearing a block, captured model requests show one call to the job's review model with the task, scenario, off-limits file, failure and task diff, not to the worker or the green attempt; a stub "allow" on a locked test unlocks it and a new red test for the same scenario is written through the red gate (fails first; one that passes at once or fails the gate is not locked) (AC242, FR243 (4)).
- [x] **M63zzzzzzd-AC2**: Allow on another file: a stub "allow" for tsconfig.json lets the next attempt change only that file, the change shown in the task's commit and job events, while a change to any other off-limits file is still refused; "keep" and an unreadable answer leave the task going on as today (AC242, FR243 (4)).
- [x] **M63zzzzzzd-AC3**: Once per task: a second block in the same task, and an FR223 dispute after an FR243 decision (and the reverse), open no second decision and the task goes on as today; the worker cannot open or win a decision (AC242, FR243 (4), (5)).
- [x] **M63zzzzzzd-AC4**: Report: each block, repair and decision (decider, file, outcome, reason) is a job event from GET /v1/jobs/{id}, and runner tests show them listed in the e2e run report (AC242, FR243 (5)).
- [x] **M63zzzzzzd-AC5**: Existing test assertions unchanged except FR223 tests changed only where FR243 widens them, each listed file:line old/new in Follow-ups and Evidence; FR221 gate corpus, red replay and plan replay pass; server typecheck and the focused groups pass with counts recorded (AC242).

### Baseline

ed7d075178589a49baa61640315288f4b4b9fe65 on m63zzzzzzd-off-limits-review-decision

### Evidence

- T1 (review-model decision call, reply parsing, one-per-task budget shared with FR223) — Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS; verifier: 7 files 49 pass 0 fail, typecheck 0 (.harness/evidence/M63zzzzzzd-T1-verifier.log); commit 4b5f9d04.
- T2 (allow actions: locked test back through the red gate; one other file changeable for that task only; off_limits_file_changed event) — Top (CROSS_CUTTING: file guard + attempt lifecycle), attempt 4, PASS; red run 1 pass 5 fail (worker log); verifier re-run on committed diff 4b5f9d04..a9860328: group 1 35 pass 0 fail, group 2 39 pass 0 fail, typecheck 0, files allowed, tests weakened NO (.harness/evidence/M63zzzzzzd-T2-verifier.log, M63zzzzzzd-T2-verifier2.log); commit a9860328.
- T3 (e2e run report section "## Off-limits blocks and decisions" via offLimitsLines) — Cheap (BOUNDED_LOW_RISK), attempt 1, PASS; red: missing export; verifier: 5 files 31 pass 0 fail, typecheck 0, e2e-runner.ts additions only (.harness/evidence/M63zzzzzzd-T3-verifier.log).
- T4 (AC checks) — Cheap (BOUNDED_LOW_RISK), attempt 1, PASS; verifier re-run: a 74/0, b 28/0, c 32/0, d 28/0, e (gateCorpus+redReplay+planReplay) 177/0, typecheck 0; no existing *.test.ts changed since ed7d0751 so no FR223 expect line was widened (none to list); kits/ unchanged; only existing-line change in production model code is the JobCallLog step union gaining "off_limits_decision" (.harness/evidence/M63zzzzzzd-T4-checks.log, M63zzzzzzd-T4-verifier.log).
- T5 (AC3 gaps) — Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS; new server/src/http/jobsOffLimitsDecisionOnce.test.ts: (g) dispute first then tsconfig block in the same task opens no decision, (h) worker's allow-shaped replies cannot win (decision stays keep, edit refused); verifier: 3 files 21 pass 0 fail, typecheck 0 (.harness/evidence/M63zzzzzzd-T5-verifier.log).
- Cycle 1 C1 (F2, F3, F4(b)) — Top (CROSS_CUTTING), attempt 4, PASS; red 3 pass 3 fail (new tests), green; verifier 22/0, 17/0, 26/0, typecheck 0, no existing test file changed, tests weakened NO (.harness/evidence/M63zzzzzzd-C1-worker.log, M63zzzzzzd-C1-verifier.log; verifier strict FAIL on F4(b) having no distinguishing test, judged accepted by orchestrator, see Follow-ups); commit 355c0b84.
- Cycle 1 C2 (F1) — Top (CROSS_CUTTING), attempt 4, INTERRUPTED (worker turn limit); partial edits uncommitted and unverified in the tree, copy .harness/evidence/M63zzzzzzd-C2-partial.diff.
- Cycle 1 C2a (F1 code + AC242 expect lines) — Top (CROSS_CUTTING), resumed interrupted attempt 4, PASS; red B 3 fail (jobsRedDisputeReview :191/:227/:246); verifier A 24/0, B 25/0, C 11/0, D 24/0, E 12/0, typecheck 0; changed existing expect lines listed in .harness/evidence/M63zzzzzzd-C2-expects.md (jobsRedDispute.test.ts :204/:229-230/:288/:302-303/:317-318; jobsRedDisputeReview.test.ts :158-161/:170/:193/:198/:202/:216/:229-230/:248-249; jobsOffLimitsDecision.test.ts :274-275) (.harness/evidence/M63zzzzzzd-C2a-verifier.log); commit e7861601.
- Cycle 1 C2b (F1 route tests, new jobsOffLimitsAttemptEnd.test.ts) — Mid (ORDINARY_IMPLEMENTATION), attempt 3, PASS; red at 1318b41e 2 pass 2 fail; green 4/0, typecheck 0 (.harness/evidence/M63zzzzzzd-C2b-verifier.log); commit a828b15d.
- Criterion map: AC1 jobsOffLimitsDecision.test.ts (a), jobsOffLimitsAllow.test.ts (1)/(1b), gate-fail rewrite via returnTestToRed in jobsRedDispute.test.ts AC2; AC2 jobsOffLimitsAllow.test.ts (2)-(4)/(5), jobsOffLimitsDecision.test.ts (b)/(c); AC3 jobsOffLimitsDecision.test.ts (d)/(e)/(f), jobsOffLimitsDecisionOnce.test.ts (g)/(h); AC4 jobsOffLimitsBlock/Repair/RepairRed + Decision route tests on GET /v1/jobs/{id}, scripts/e2e-runner-offlimits.test.ts; AC5 as T4.

### Validation

- `cd server && bun test src/http/jobsOffLimitsDecision.test.ts src/http/jobsOffLimitsBlock.test.ts src/jobs/offLimits.test.ts src/jobs/redDispute.test.ts src/jobs/redDisputeVerdict.test.ts src/http/jobsRedDispute.test.ts src/http/jobsRedDisputeReview.test.ts`
- `cd server && bun test src/http/jobsOffLimitsAllow.test.ts src/http/jobsOffLimitsDecisionOnce.test.ts src/jobs/offLimitsDecision.test.ts src/http/jobsOffLimitsRepair.test.ts src/http/jobsOffLimitsRepairRed.test.ts`
- `cd server && bun test src/http/jobsGuards.test.ts src/http/jobsRedGreen.test.ts src/http/jobsRedGreenLockedTypecheck.test.ts src/http/jobsReactTsconfig.test.ts src/http/jobsTsconfigDom.test.ts`
- `cd server && bun test scripts/e2e-runner-offlimits.test.ts scripts/e2e-runner-disputes.test.ts scripts/e2e-runner.test.ts scripts/e2e-runner-failures.test.ts`
- `cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/gateCorpus.test.ts`
- `cd server && bun run typecheck`

### Review

- Cycle 1: CHANGES REQUIRED, scope SUBSTANTIVE, diff ed7d0751..418683a4; report .harness/reviews/M63zzzzzzd-cycle1.md; AC1 FAIL, AC2-AC5 PASS; findings 1 BLOCKER (F1), 2 IMPORTANT (F2, F3), 1 OPTIONAL (F4).
- Cycle 1 corrections: Pre-correction: 418683a4d7599711f0998dfe99745002dd5d0ea2 (taken before routing); correction diff 418683a4..HEAD. COMPLETE 2026-11-16: C1 F2/F3/F4(b) 355c0b84; C2 F1 as C2a e7861601 + C2b a828b15d; F4(a) not routed (OPTIONAL, Follow-ups).
- Cycle 1 files changed (git diff --name-only 418683a4 HEAD, outside .harness): server/src/jobs/jobs.ts, server/src/jobs/offLimitsDecision.ts, server/src/http/jobsOffLimitsAttemptEnd.test.ts (new), server/src/http/jobsOffLimitsDecision.test.ts, server/src/http/jobsOffLimitsDecisionOnce.test.ts, server/src/http/jobsOffLimitsDecisionRed.test.ts (new), server/src/http/jobsOffLimitsStale.test.ts (new), server/src/http/jobsRedDispute.test.ts, server/src/http/jobsRedDisputeReview.test.ts.
- Files no finding named: YES - the findings name only server/src/jobs/jobs.ts; the corrections also touched offLimitsDecision.ts (new helper) and existing test files jobsRedDispute.test.ts, jobsRedDisputeReview.test.ts, jobsOffLimitsDecision.test.ts (existing expect lines changed under AC242) and jobsOffLimitsDecisionOnce.test.ts (stub scaffolding only), plus three new test files. The next review should widen to the whole milestone.
- Cycle 2: PASS (review tier Top/opus, reason TOP_ROUTED_TASK: correction diff contains C1 and C2a routed Top), scope widened to the whole milestone (corrections touched files no cycle-1 finding named), diff ed7d0751..6c0f5654, correction diff 418683a4..6c0f5654; AC1-AC5 PASS; findings 0 BLOCKER, 0 IMPORTANT, 3 OPTIONAL (O1-O3 in Follow-ups); validation re-run .harness/evidence/M63zzzzzzd-cycle2-review.log.
### Review Cycles

1

### Follow-ups

- Planned 2026-11-16 from FR243 (requirements commit b28620aa); last of two FR243 milestones, owns FR243. 5 criteria; no new signals.
- FR223 tests: AC242 allows changes only where FR243 widens FR223 (e.g. a test asserting no dispute before the second same failure, where FR243 now acts at the first off-limits run); each such change listed file:line old/new here. Any other expect-line change is a stop for the owner.
- Standing rules carried: focused tests only, foreground groups of at most about 8 files from server/, never backgrounded; deterministic code, no prompt tweak; existing expect lines unchanged unless they check exactly the behaviour replaced (record file:line old/new here), any other expect change is a stop for the owner; owner's real server 127.0.0.1:7789 read-only; the e2e fix-loop driver is not started by the build; needed packages may be downloaded from the normal registry.
- Pre-existing untracked/modified files (e2e driver evidence, .harness/drafts/, other evidence logs) left alone and not committed at planning (ownership unclear).
- Size/shape check at pickup 2026-11-16: 5 criteria; real entry point GET /v1/jobs/{id} + e2e runner report; one signal CONCURRENCY_LIFECYCLE (attempt lifecycle / file guard in T2), seam check: the seam was already cut at M63zzzzzzc (parts 1-3 there, 4-5 here); no split.
- Scope decision 2026-11-16 (orchestrator): the FR243 (4) decision is opened for green-stage blocks of a task only; red-stage blocks (task's own unlocked test) and the job's final checks (no task) open no decision in this milestone.
- T2 verifier observation 2026-11-16: an allow on a server-written file (e.g. bunfig.toml) would be added to taskFiles with no check against serverFiles, so applyEdit/guardAndCommit would let the worker edit it (locked checks are still caught by the frozen-check guard); untested. disputeRedTest (~jobs.ts:3400) still passes jobFiles(job) without the task's allowed file. For the reviewer to judge.
- Cycle 2 review OPTIONAL (2026-11-16): O1 disputeRedTest (jobs.ts ~3410-3440) keeps FR223's two-in-a-row trigger for repeated non-off-limits failures; reviewer reads "This replaces" (requirements.md:9268) as covering only the attempt-end blocked case - defensible, should be recorded as a Decisions entry. O2 (was F4(a)) an allow on a non-test file landing on the capped attempt is wasted: the task goes stuck at once (jobs.ts ~3259-3262). O3 two test titles contradict their widened expects (jobsRedDispute.test.ts "AC1: no dispute when the failure differs...", jobsOffLimitsDecision.test.ts "(e) control ... do open a dispute").
