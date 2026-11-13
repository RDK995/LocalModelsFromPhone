TASK M63zzzzze-C2 (fix cycle 2; tier Mid, model sonnet, reason_code ORDINARY_IMPLEMENTATION: change the base commit of one diff at one call site to the existing fixRoundBase helper, plus one new HTTP test in a test file this milestone added; clear HTTP-test oracle)

Session rules: read /Users/ryankenny/Projects/CodingHarnessv2/.harness/tasks/_M63zzzzze-rules.txt first and follow it exactly (never commit; focused tests only, each group its own foreground call from server/; never contact 127.0.0.1:7789; never start the driver; the existing-assertion class).

Review report: /Users/ryankenny/Projects/CodingHarnessv2/.harness/reviews/M63zzzzze-cycle2.md — read finding F3 there.

Goal:
(F3) The FR224 widening of the FR205 (1) already-done trigger ("an earlier task's commit in this job changed one of this task's files") must only count commits made by earlier tasks of the CURRENT round. Today it diffs from job.worktree.base_commit, so in a send-back fix round (FR72) the previous round's work, including this task's own earlier work, counts, and a non-first task whose new red test passes at once ends task_already_done instead of being turned down.

Relevant Requirements:
FR224 / AC223 ("a task's red test still having to fail first"; "a task whose work an earlier task already did goes the existing already-done path"), FR205 (1), FR67/FR72 (fix round starts from the reviewed or stuck head; fixRoundBase). Text: .harness/requirements.md (grep "^.*FR224" and "FR205").

Acceptance Criteria:
- C2-a: In server/src/jobs/jobs.ts at the FR205 (1) block (~4806-4813: `const diff = await git(worktree, ["diff", "--name-only", job.worktree.base_commit, "HEAD"]);`), measure the diff from the commit the current round's tasks started on: `fixRoundBase(job) ?? job.worktree.base_commit` (existing helper at jobs.ts ~363-370). Update the adjacent FR224 comment to say "in this round". Nothing else in the block changes (earlierTaskListsFile path, taskIndex > 0 guard, checkOnlyTaskPasses, guardAndCommit, event detail all unchanged).
- C2-b: New test() block in server/src/http/jobsJobWideFiles.test.ts (name prefixed "M63zzzzze-C2 F3"): drive a job over the HTTP routes to ready_for_sign_off (round 1 builds some file, e.g. src/b.ts, with real content), then send it back with a note (the job send-back route; see server/src/http/jobsLockedCheckFixRound.test.ts and server/src/http/jobsStuckExits.test.ts for how a fix round is driven with the fake model), and in the new round's plan task 2's files include the file round 1 changed while task 1 of the new round does not touch or list it; task 2's red test passes at once against round 1's code. Assert: task 2 is turned down with today's wording "Red stage: the new test passed before any code was written" (as "M63zzzzze-AC2 (c)" asserts it) and there is NO task_already_done event in the new round. Guard the test against passing vacuously: also confirm in the same test (or a sibling) that the fixture would have hit the old behaviour, e.g. assert the file is in `git diff --name-only <job base_commit> HEAD` of the worktree at that point, or otherwise show round 1 changed that file.
- Keep "M63zzzzze-AC2 (a)", "(b)", "(c)" and every other existing test unchanged and passing. No existing assertion that existed at 2c416496 may change; if one fails, STOP and return BLOCKED naming it (owner decision) unless it is strictly in the rules file's per-task-ownership class (then list file, line, old, new, why).

Relevant Files:
- server/src/jobs/jobs.ts (FR205 (1) block ~4800-4825; fixRoundBase ~363-370; send-back ~1222-1240)
- server/src/http/jobsJobWideFiles.test.ts (added by this milestone; its tests may be extended)
- server/src/http/jobsLockedCheckFixRound.test.ts, server/src/http/jobsStuckExits.test.ts (patterns only, read-only)

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/http/jobsJobWideFiles.test.ts
- .harness/evidence/M63zzzzze-C2-worker.log (optional)
- NOTHING else (not redRules.ts, earlierTasksChanged.test.ts, fixtures, other tests).

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests. Never commit/stash/reset/switch branch.
- Red first: write the C2-b test, run it and see it fail against the current code (record that failing output), then make C2-a and see it pass.

Tests (from /Users/ryankenny/Projects/CodingHarnessv2/server, each line its own foreground call; record bun summary lines verbatim):
- bun test src/http/jobsJobWideFiles.test.ts src/jobs/earlierTasksChanged.test.ts
- G7 (rules file; includes jobsRedAlreadyDone.test.ts)
- G5b = bun test src/http/jobsOutOfTaskFault.test.ts src/http/jobsRedCrash.test.ts src/http/jobsRedTestShape.test.ts
- bun test src/http/jobsLockedCheckFixRound.test.ts src/http/jobsStuckExits.test.ts
- G1 (gate count and replay lines must match .harness/evidence/M63zzzzza-review.log verbatim)
- TC: bun run typecheck

Return:
- Summary
- Files changed
- Red evidence (the failing run of the new test before C2-a)
- Tests run (each command and its summary lines verbatim)
- Test result
- Any existing-assertion change (expected: none)
- Unresolved issues
