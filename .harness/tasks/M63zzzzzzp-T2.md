TASK (M63zzzzzzp T2, Mid / sonnet, reason_code ORDINARY_IMPLEMENTATION: a narrow widening of one condition in checkRed's passed-at-once branch plus a new route test; ordinary implementation)

Read first: .harness/tasks/_M63zzzzzzp-rules.txt.

Goal:
In a feature's later job (job.feature.index > 0), a task whose red test passes at once and one of whose task.files is already present in the job's base commit runs the existing already-done check; if its checks pass, it ends task_already_done (no passed-at-once check_failed, no attempt used), exactly as the same job's earlier-task case does today.

Relevant Requirements:
FR253 (2), (4) — .harness/requirements.md from line 5491; AC252 line 7522; milestone Outcome fix item (2) (.harness/milestones.md ~4420). FR205/FR224/FR233/FR251 for the surrounding branch.

Acceptance Criteria (verbatim, the parts this task covers):
- M63zzzzzzp-AC2: Earlier jobs' work counts as done: a feature's second job whose passed-at-once task has a file present in the base commit and whose checks pass ends task_already_done with no passed-at-once check_failed and no attempt used; ... jobs that are not feature jobs and a feature's first job keep today's turn-down and split (AC252, FR253 (2), (3), (4)).

Required design (decided):
- server/src/jobs/jobs.ts, checkRed's passed-at-once branch (~5853-5865, `let earlier = earlierTaskListsFile(...)`): after the existing FR224 diff block, add: if `!earlier && job.feature && job.feature.index > 0 && job.worktree`, run `git ls-tree --name-only -r <job.worktree.base_commit> -- <task.files...>` (via the same `git(worktree, [...])` helper) and set `earlier = true` when exit 0 and any task.files path is listed. Add a one-line `// FR253 (2): ...` comment. Check the Job type for the exact field names of feature and its index (grep `feature` in server/src/jobs/types or wherever Job is declared) and use them. Everything else in the branch (FR251 re-lock, guardAndCommit, task_already_done event, FR233 partly-done, extra line) stays unchanged.
- New route test server/src/http/jobsFeatureEarlierJobDone.test.ts. Base it on server/src/http/jobsRedAlreadyDone.test.ts (the non-feature already-done route test) and on how feature jobs are created in a feature route test (e.g. server/src/http/featureAlreadyDoneTryAgain.test.ts). Cases:
  (a) feature's second job (feature.index 1): base commit already has the task's file (e.g. src/App.tsx) built by job 1, the red test passes at once and the task's checks pass -> event task_already_done, no check_failed event about passing at once, no attempt counted (compare to how jobsRedAlreadyDone.test.ts asserts this).
  (b) the same set-up but as a standalone (non-feature) job with no earlier task -> today's passed-at-once turn-down (check_failed) unchanged.
  (c) the same set-up as a feature's first job (index 0) -> today's turn-down unchanged.
  Red first: (a) must fail before the jobs.ts change.

Relevant Files:
- server/src/jobs/jobs.ts (~5853-5900 only)
- server/src/http/jobsRedAlreadyDone.test.ts, server/src/http/jobsRedPartlyDone.test.ts, server/src/jobs/earlierTasksChanged.test.ts (must pass unchanged)

Files Allowed To Change:
- server/src/jobs/jobs.ts (the passed-at-once branch only)
- server/src/http/jobsFeatureEarlierJobDone.test.ts (new)

Constraints:
- No existing expect line changes; see the rules file.

Tests:
cd server && bun test src/http/jobsFeatureEarlierJobDone.test.ts src/http/jobsRedAlreadyDone.test.ts src/http/jobsRedPartlyDone.test.ts src/jobs/earlierTasksChanged.test.ts
(once at the end: cd server && bun run typecheck ; cd server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts ; cd server && bun test src/http/jobsRedGreen.test.ts)

Return:
- Summary
- Files changed
- Tests run
- Test result
- Unresolved issues
