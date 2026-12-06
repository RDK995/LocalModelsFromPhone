TASK M63zzp-T1 (tier Mid, sonnet, ORDINARY_IMPLEMENTATION)

Read and obey /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzp-HARD-RULES.txt first.

Goal:
After a usable FR71 task split, the job worktree is reset to the last commit, so the first sub-task starts clean and its red stage is not blamed for files a failed attempt left behind.

Relevant Requirements:
FR162 (1), AC160 (a), in /Users/ryankenny/Projects/CodingHarnessv2/.harness/requirements.md (FR162 at ~line 2338, AC160 at ~line 3637).

Acceptance Criteria:
- M63zzp-AC1: With a scripted model, a task whose failed attempt leaves uncommitted files (including a new test file) and then splits has no uncommitted changes at the first sub-task's start, and that sub-task's red stage does not name those files; a skipped split behaves as today.
- No existing test's expect line changes (part of M63zzp-AC3).

Design (decided; follow it):
- In server/src/jobs/jobs.ts, in the task ladder (~line 2648-2661), inside `if (into) { ... }`, after the plan splice and ladder bookkeeping and before `step("task_split", ...)` / `continue`, add `await resetJobWorktree(worktree);` with a one-line FR162 comment. resetJobWorktree is already imported (git reset --hard HEAD + git clean -fd in the job worktree). The skipped-split path (`task_split_skipped`) is unchanged. Nothing else in the ladder changes.

Red -> Green -> Refactor: write the new test first and show it fails on the unchanged code (the first sub-task's red-stage check / worktree status names the leftover files), then make the change.

New test: server/src/http/jobsSplitReset.test.ts. Model it on server/src/http/jobsSplitNewTest.test.ts (read it in full: its scripted fake model, project setup, how it drives a task to the split). Scripted model: the task's attempts fail (as needed to reach the split rung) and the last failed attempt writes uncommitted files including a new test file (e.g. a new *.test.ts) and a source file; the planner returns a usable split into 2 sub-tasks; then observe the first sub-task's start. Assert: at the first sub-task's first worker call (or its red-stage check), `git status --porcelain` in the job worktree is empty (capture it from inside the scripted model reply function, as a function reply runs at call time), and no red check recorded for the sub-task names the leftover file paths in its output. A second case: a skipped split (planner gives no usable split) behaves as today — the task_split_skipped event is recorded and the ladder carries on as before (assert what the existing code does today; do not assert a reset there).

Relevant Files:
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/jobs.ts (~2600-2670 ladder, splitTask ~2831)
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/jobs/worktree.ts (resetJobWorktree ~123)
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/http/jobsSplitNewTest.test.ts (pattern to copy)
- /Users/ryankenny/Projects/CodingHarnessv2/server/src/http/jobsSplitReplay04.test.ts, jobsLadder.test.ts (existing ladder tests that must keep passing)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsSplitReset.test.ts (new)

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Do not edit any existing test file.
- Do not commit.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/http/jobsSplitReset.test.ts src/http/jobsSplitNewTest.test.ts src/http/jobsSplitReplay04.test.ts src/http/jobsLadder.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (with pass/fail counts)
- Test result
- Red evidence (the new test's failure on the unchanged code)
- Unresolved issues
