TASK M63zzp-T1b (tier Mid, sonnet, ORDINARY_IMPLEMENTATION) — follow-on to M63zzp-T1 (packet M63zzp-T1.md, same hard rules file)

Read and obey /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzp-HARD-RULES.txt first. Read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzp-T1.md for the context.

State on disk (uncommitted, from T1, keep it): server/src/jobs/jobs.ts has `await resetJobWorktree(worktree);` (FR162 comment) inside `if (into) {` after a usable split; server/src/http/jobsSplitReset.test.ts drives a red/green job (redGreen: true, taskTurnCap 3) whose attempt 3 passes red on src/shout.test.ts (so it is added to job.protected_tests), then leaves src/greet.ts modified and src/shout.test.ts untracked; the planner splits into 2 sub-tasks; the test asserts a clean worktree at sub-task 1's first worker call and that sub-task 1's red stage passes.

Goal:
Defect found in T1's design: the split reset deletes the original task's uncommitted red test (src/shout.test.ts), but job.protected_tests still lists it, so the commit guard (server/src/jobs/taskGuards.ts ~line 93-101, check(input.protectedTests, "Protected test")) would reject sub-task 1's commit with "Protected test file src/shout.test.ts was deleted; it was restored." — every sub-task would be blocked. Fix: right after the split reset, keep only the protected tests that are still present and unchanged at the last commit, exactly as the existing code does at ~line 2181:
  job.protected_tests = (job.protected_tests ?? []).filter((t) => existsSync(join(worktree, t.path)) && sha256Of(join(worktree, t.path)) === t.sha256);
(one short FR162 comment). Protected tests of earlier committed tasks stay protected. Nothing else in the ladder changes.

Acceptance Criteria:
- M63zzp-AC1 (see T1 packet), now including: after the split the first sub-task's work is committed (the task reaches a commit / done state, and no guard violation naming src/shout.test.ts is recorded).
- No existing test's expect line changes.

Red -> Green: first extend server/src/http/jobsSplitReset.test.ts so sub-task 1 goes on to green and commits (script its green turns and finish; sub-task 2 likewise or let the job end in a way you can assert sub-task 1's commit, e.g. a commit on the job branch holding src/loud.test.ts, or a task-committed event), and assert no event/check names "Protected test file src/shout.test.ts". Show it fails with only the T1 reset (the guard rejects), then add the prune and show it passes. Keep the existing assertions in jobsSplitReset.test.ts (you may add to them) and the skipped-split case.

Relevant Files:
- server/src/jobs/jobs.ts (~2648-2662 split; ~2181 the existing prune; ~3205-3220 red pass protecting the test; ~3584-3595 guardAndCommit)
- server/src/jobs/taskGuards.ts (~85-112)
- server/src/http/jobsSplitReset.test.ts

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsSplitReset.test.ts (new in this milestone)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. Do not edit any existing test file. Do not commit.
- For red evidence never git stash/restore/checkout in the repository; edit a copy or temporarily comment out your own new line and put it back.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsSplitReset.test.ts src/http/jobsSplitNewTest.test.ts src/http/jobsSplitReplay04.test.ts src/http/jobsLadder.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Red evidence
- Unresolved issues
