RETRY of task M63zzp-T1. The task packet is /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/M63zzp-T1.md (read it and the hard rules file it names; they still apply in full).

Escalated: tier (Top, opus; attempt 4)

Previous Attempt(s):
- Attempt 3 (Mid, sonnet): added `await resetJobWorktree(worktree);` (FR162 comment) inside `if (into) {` in server/src/jobs/jobs.ts before step("task_split"), and a new server/src/http/jobsSplitReset.test.ts (two cases). Tests 16/0, typecheck 0. The clean-worktree assertion (line ~151, `expect(atStart!).toBe("")`) is red on baseline ("?? src/shout.test.ts") and green after — good, keep it. Independent verifier FAILED the attempt because:
  (a) the "red stage does not name the leftover files" assertion (line ~155, `not.toContain(NEW_TEST)`) also passes on the UNCHANGED code: the leftover src/shout.test.ts passes, so no check output names it — the assertion cannot fail and demonstrates nothing;
  (b) the failed attempt leaves only one untracked new test file; no modified tracked source file, so the `git reset --hard` half is not exercised. The worker said the turn cap of 1 allows only one edit per attempt.
  The jobs.ts change itself was judged correct; it is still in the working tree (uncommitted). Do not remove it.

What this attempt must do (only the test needs work; Files Allowed To Change unchanged):
- Make the leftover from the failed attempt something the first sub-task's red stage WOULD name on the unchanged code: e.g. the leftover new test file fails (or does not compile / fails lint), so the sub-task's red-stage check output (or its rejection reason / red_gate events / check outputs) names it on baseline. Show the assertion is red on baseline (use a temp copy with `git show HEAD:server/src/jobs/jobs.ts`; never git stash/restore/checkout in the repo) and green with the change.
- Also leave a modified TRACKED file uncommitted at the split (e.g. raise the turn cap for the job, or have an attempt write more than one file, or use an action that edits a tracked file across attempts — find what the scripted-model pattern allows; jobsLadder.test.ts / jobsSplitNewTest.test.ts show the knobs), and assert the worktree is clean at the first sub-task's start.
- Keep the skipped-split case.
