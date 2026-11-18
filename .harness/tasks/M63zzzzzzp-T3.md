TASK (M63zzzzzzp T3, Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: one added step in splitTask that runs each accepted sub-task's checks once and refuses a split whose sub-task is already done, plus tests; ordinary implementation with a clear oracle)

Read first: .harness/tasks/_M63zzzzzzp-rules.txt.

Goal:
In a feature's later job, a split that keeps a sub-task whose work earlier jobs already built (its checks already pass at HEAD) is refused with a plain reason naming that sub-task, and the model is asked again within MAX_SPLIT_ATTEMPTS; standalone jobs and a feature's first job keep today's split exactly.

Relevant Requirements:
FR253 (3), (4) — .harness/requirements.md from line 5491; AC252 line 7522; milestone Outcome fix item (3) (.harness/milestones.md ~4420).

Acceptance Criteria (verbatim, the part this task covers):
- M63zzzzzzp-AC2: ... a feature job's split whose first sub-task's checks already pass is refused with a reason naming it and the next split reply is accepted; jobs that are not feature jobs and a feature's first job keep today's turn-down and split (AC252, FR253 (2), (3), (4)).

IMPORTANT decision from T2 (committed d565b619): job.feature.index is 1-BASED (server/src/jobs/featureJobs.ts lines 2, 21, 104-129: a feature's first job has index 1). "A feature's later job" therefore means `job.feature && job.feature.index > 1`. Use the same condition T2 used in checkRed's passed-at-once branch (jobs.ts ~5862-5866; read it).

Required design (decided):
- server/src/jobs/jobs.ts splitTask (~3885-3990): only when `job.feature && job.feature.index > 1`, after `checked.ok` (acceptPlanReply ok), run each sub-task's checks once on the worktree at HEAD with no worker turn, the same way the job's existing check-only run does (find runOnlyTaskChecks / checkOnlyTaskPasses in jobs.ts and reuse it; if it takes a plan index, add a small variant or parameter that takes a PlannedTask, without changing its behaviour for existing callers). A sub-task whose checks all pass is dropped, with a job event naming it (reuse an existing event kind if one fits, e.g. the kind used for split steps; do not add a new check name). If fewer than 2 sub-tasks are left, the split is refused: set outcome "invalid", push a plain reason naming the dropped sub-task's goal (e.g. `Sub-task "<goal>" is already done: its checks already pass, because earlier jobs built it. Leave it out and split only the work that is left.`) into `reasons`, so the next loop iteration asks the model again with it (the existing "Your previous split was rejected" part). If 2 or more remain, the split is accepted with only the remaining sub-tasks.
- acceptPlanReply, MAX_SPLIT_ATTEMPTS, the split prompt's system text and PLAN_FORM_SCHEMA unchanged.
- Tests in a new file server/src/http/jobsFeatureSplitDone.test.ts. Prefer driving the split through the real job route with a fake model (see server/src/http/jobsSplitReset.test.ts for how a split is reached and replies are scripted); if a feature-linked job cannot be built that way cheaply, set job.feature on a hand-built job and call the service method as server/src/http/jobsFeatureEarlierJobDone.test.ts does, and say which in your return. Cases:
  (a) feature job with index 2: first split reply's first sub-task's checks already pass at HEAD -> that split is refused with a reason naming the sub-task's goal, the second split reply (both sub-tasks still failing) is accepted, and the plan ends with the second reply's sub-tasks.
  (b) the same first reply in a standalone (non-feature) job -> accepted at once, as today.
  (c) the same first reply in a feature's first job (index 1) -> accepted at once, as today.
  If the route-level form is used, also assert on (a) that no extra attempt was counted for the refused split beyond today's split bookkeeping.
  Red first: (a) fails before the jobs.ts change.

Relevant Files:
- server/src/jobs/jobs.ts (splitTask ~3885-3990; the check-only run helper; T2's condition ~5862)
- server/src/http/jobsSplitReset.test.ts (must pass unchanged)

Files Allowed To Change:
- server/src/jobs/jobs.ts (splitTask and, only if needed, the check-only helper's signature)
- server/src/http/jobsFeatureSplitDone.test.ts (new)

Constraints:
- No existing expect line changes; see the rules file.

Tests:
cd server && bun test src/http/jobsFeatureSplitDone.test.ts src/http/jobsSplitReset.test.ts src/http/jobsFeatureEarlierJobDone.test.ts
(once at the end: cd server && bun run typecheck ; cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts ; cd server && bun test src/http/jobsRedGreen.test.ts src/http/jobsRedAlreadyDone.test.ts)

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
