# M63zzzzzf review, cycle 2

Verdict: CHANGES REQUIRED. Diff: `git diff 5695983c HEAD`. Log: .harness/evidence/M63zzzzzf-cycle2-review.log

Cycle-1 F1 (4 HTTP tests + M63zzzg (d) updated, listed in inventory B), F2 (split job files exclude failing task's files; M51zzn-AC1 passes unchanged) and F3 (movedDetail removed) are corrected. But a new sweep of ALL HTTP plan/split files finds one more failing test of the same class.

Validation: typecheck exit 0. HTTP group A (jobsPlanJobWideChecks, ScenarioFiles, SharedScenario, SplitNoScenarios, SplitNewTest, PlanDerive, PlanFillTestFile, SplitReplay04): 42 pass, 0 fail. Group B (PlanPlaceholderTsconfig, Plan, AllowList, CheckedFiles, ProjectCommand, RedGreen, Replay01, RequestFiles): 28 pass, **1 fail**. Group C (PlanTestFile, TestOnlyTask, ThirdAttempt, SplitFreshLadder, SplitReset, gateCorpus, planReplay): 183 pass, 0 fail; replay "accepted 40 of 180", gateLost empty.

| Criterion | Result |
|---|---|
| M63zzzzzf-AC1 (HTTP tests show job-wide plan/split accepted, no move; sites listed) | PASS: planAccept.ts / jobs.ts; jobsPlanJobWideChecks.test.ts:125-175 pass |
| M63zzzzzf-AC2 (file outside job still refused) | PASS: planAccept.ts:220 split check, jobs.ts:3544 jobFiles excludes failing task; jobsPlanJobWideChecks.test.ts:194,208,219 and new split case, M51zzn-AC1 pass |
| M63zzzzzf-AC3 (only per-task-ownership assertions changed and listed; corpus and replay pass; focused tests pass) | FAIL: jobsPlanCheckedFiles.test.ts:96 fails and is unlisted (F1) |

## Findings

Severity:
IMPORTANT

Problem:
server/src/http/jobsPlanCheckedFiles.test.ts:96 (M63zzzv-AC3, run j39xin) expects exactly one task to hold the dev-script scenario (`holders.length` 1); it now gets 2 because the FR170 shared-scenario move to the later task is removed. This is the HTTP counterpart of the already-updated unit test planAcceptCheckedFilesReplay.test.ts (inventory B, j39xin: now two holders). It passes at baseline and is neither updated nor in inventory B.

Evidence:
`bun test src/http/jobsPlanCheckedFiles.test.ts` -> 1 fail at line 96 (Expected 1, Received 2); cycle2-review.log.

Why it matters:
AC3 requires the focused tests to pass and every changed per-task-ownership assertion listed. The cycle-1 sweep missed this file because it was not in the grep set/groups.

Suggested correction:
Update the assertion as the same per-task-ownership class (two holders, task 1 first and listing package.json, no "package.json added" event, mirroring planAcceptCheckedFilesReplay.test.ts:50-59), list it in inventory B, and re-run every HTTP file matching `acceptPlanReply|task_splits|plan_normalised|plan_scenarios_moved|plan_files_added` (also check src/http/*.test.ts files beyond jobsPlan*/jobsSplit*) with counts recorded.
