TASK — M63zzzzzf C1 (fix cycle 1; Mid tier: sonnet; reason_code ORDINARY_IMPLEMENTATION — a stated production change with a fixed test oracle plus listed test updates in an allowed class)

Goal:
Answer the three findings in `.harness/reviews/M63zzzzzf-cycle1.md` (read it first, all of it):
- F2 (IMPORTANT): in SPLIT mode, the files counted as "the job's" for the job-wide relaxation must be the files the job will have AFTER the split replaces the failing task: every other task's files (`job.plan.tasks` except the failing task's `index`) plus the sub-tasks' own files (already in the union). The failing task's own files (`parentTaskFiles`) must stay ONLY in the existing listing check ('Task N names the file "...", which is not one of the failing task's files.'). They must no longer count as job files for validatePlan's `jobFiles`, derive's `commandUsable`/`jobFiles`, or the split goal check. Sites: server/src/jobs/jobs.ts:3544 (`jobFiles: jobFiles(job)` taken before the splice at :3151-3152; see jobFiles at :259-261), server/src/jobs/planAccept.ts split block (`const job = [...(ctx.parentTaskFiles ?? []), ...(ctx.jobFiles ?? [])]`), server/src/jobs/taskPlan.ts validatePlan `jobFiles`, server/src/jobs/taskPlanDerive.ts derivePlanFields `jobFiles`. Job plan mode (no split) is unchanged.
  Oracle: server/src/http/jobsSplitNewTest.test.ts:151 (M51zzn-AC1) must pass with its assertions UNCHANGED. Do not edit that file.
  Also add one case to server/src/http/jobsPlanJobWideChecks.test.ts: in a split, a test file only the failing task listed and that no sub-task lists is still replaced/turned down (red first: it must fail before your production change; save that output to `.harness/evidence/M63zzzzzf-C1-red.log`).
- F1 (BLOCKER): these existing tests assert the FR170 / FR177 / FR218 (2) scenario moves that this milestone removed (per-task ownership). Update each to the new behaviour (scenario stays where the plan put it; no move event), exactly as the unit-test counterparts were updated in commit 9bd2780e (see `.harness/evidence/M63zzzzzf-T1-inventory.md` section B for how):
  - server/src/http/jobsPlanSharedScenario.test.ts:127 (M63zzz-AC3 (a))
  - server/src/http/jobsPlanSharedScenario.test.ts:150 (M63zzz-AC3 (b))
  - server/src/http/jobsPlanScenarioFiles.test.ts:134 (M63zzzg-AC3 (a))
  - server/src/http/jobsSplitNoScenarios.test.ts:175 (M63zzzzv-T2 FR218 (2))
  - server/src/http/jobsPlanScenarioFiles.test.ts:176 (M63zzzg-AC3 (d)) — it ALREADY fails at baseline dfb634b3. If its failing expectation is the ownership move, update it the same way; if after that it still fails for some other reason, leave the rest of it alone and report exactly why under Unresolved Issues. Do not change any assertion that is not a per-task-ownership move/strip/refusal.
  Append each changed assertion to `.harness/evidence/M63zzzzzf-T1-inventory.md` section B as file:line, old expect, new expect, reason (continue its format; mark M63zzzg-AC3 (d) "already failing at baseline dfb634b3").
- F3 (OPTIONAL): delete the now-unused `movedDetail` in server/src/jobs/planAccept.ts:70 (confirm no other caller with grep first).

STOP rule (owner): any change to an existing test assertion that is NOT a per-task-ownership one (scenario move to another/last task, other-task path strip, other-task file refusal) is forbidden — return BLOCKED and name it instead. Never weaken, skip or delete a test.

Relevant Requirements:
FR224, AC223 (.harness/requirements.md; grep -n 'FR224\|AC223'). M63zzzzzf-AC2: a plan check needing a file outside the job is still turned down as today.

Acceptance Criteria:
- jobsSplitNewTest.test.ts passes with no edit to it.
- The five F1 tests pass (or (d) is reported as above), and every changed assertion is listed in inventory section B.
- New jobsPlanJobWideChecks case for the F2 split case, red first, then passes.
- All four validation groups below exit 0 (report pass/fail/expect counts of each), and `bun run typecheck` exits 0.

Relevant Files:
- server/src/jobs/jobs.ts, planAccept.ts, taskPlan.ts, taskPlanDerive.ts
- server/src/http/jobsPlanJobWideChecks.test.ts, jobsPlanSharedScenario.test.ts, jobsPlanScenarioFiles.test.ts, jobsSplitNoScenarios.test.ts, jobsSplitNewTest.test.ts (read-only)
- .harness/evidence/M63zzzzzf-T1-inventory.md

Files Allowed To Change:
- server/src/jobs/jobs.ts
- server/src/jobs/planAccept.ts
- server/src/jobs/taskPlan.ts
- server/src/jobs/taskPlanDerive.ts
- server/src/http/jobsPlanJobWideChecks.test.ts
- server/src/http/jobsPlanSharedScenario.test.ts
- server/src/http/jobsPlanScenarioFiles.test.ts
- server/src/http/jobsSplitNoScenarios.test.ts
- existing unit tests under server/src/jobs/ ONLY if F2 makes one of them fail and that failing assertion is a per-task-ownership one (list it in inventory section B); otherwise BLOCKED
- .harness/evidence/M63zzzzzf-T1-inventory.md, .harness/evidence/M63zzzzzf-C1-*.log

Constraints:
- Follow existing repository patterns. Do not change unrelated behaviour. No new dependencies. Do not weaken tests.
- Pre-existing uncommitted/untracked files are NOT yours: .harness/evidence/e2e/**, server/fixtures/**, server/src/jobs/orkerTurn.ts, server/scripts/e2e-runner-package.test.ts. Do not edit, stage, stash or delete them. Never git stash, never commit (the orchestrator commits).
- Owner rule: focused tests only, never the full server suite. Run each group below as ONE foreground command from server/; never background a command, never run more than ~8 files at once.
- The owner's real server (127.0.0.1:7789) is read-only; do not start the fix-loop driver.

Tests (run from /Users/ryankenny/Projects/CodingHarnessv2/server, each in the foreground; tee each to .harness/evidence/M63zzzzzf-C1-G<n>.log):
- G1: `bun test src/http/jobsPlanJobWideChecks.test.ts src/jobs/taskPlan.test.ts src/jobs/taskPlanSharedScenario.test.ts src/jobs/taskPlanScenarioFiles.test.ts src/jobs/taskPlanDerive.test.ts src/jobs/planAccept.test.ts src/jobs/planAcceptSplitGoalFiles.test.ts src/jobs/planAcceptSplitScenarios.test.ts`
- G2: `bun test src/jobs/planAcceptProjectCommand.test.ts src/jobs/planAcceptCheckedFilesReplay.test.ts src/jobs/planAcceptNewScenarioFiles.test.ts src/jobs/taskPlanCheckedFiles.test.ts src/http/jobsPlan.test.ts src/http/jobsPlanTestOnlyTask.test.ts src/jobs/gateCorpus.test.ts src/jobs/planReplay.test.ts` (plan replay must still report no accepted id lost)
- G3: `bun test src/http/jobsPlanScenarioFiles.test.ts src/http/jobsPlanSharedScenario.test.ts src/http/jobsPlanDerive.test.ts src/http/jobsPlanFillTestFile.test.ts src/http/jobsSplitNewTest.test.ts src/http/jobsSplitNoScenarios.test.ts src/http/jobsSplitReplay04.test.ts src/http/jobsPlanPlaceholderTsconfig.test.ts`
- G4: `bun test src/http/jobsChangedFiles.test.ts src/http/jobsChangedFilesApproved.test.ts src/http/jobsCheckMenuGate.test.ts src/http/jobsDelete.test.ts src/http/jobsLadder.test.ts src/http/jobsPlanProjectCommand.test.ts src/http/jobsPlanRequestFiles.test.ts src/http/jobsProgressFields.test.ts`
- `bun run typecheck`
If a G4 test fails, check whether it also fails at baseline dfb634b3 (e.g. `git stash` is FORBIDDEN — use `git worktree add /tmp/m63f-base dfb634b3` then run that one file there, then `git worktree remove /tmp/m63f-base`) and report; do not change its assertions unless it is a per-task-ownership one this milestone removed.

Return:
- Summary (per finding F1/F2/F3)
- Files changed
- Tests run (each group's command and pass/fail/expect counts)
- Test result
- Unresolved issues
