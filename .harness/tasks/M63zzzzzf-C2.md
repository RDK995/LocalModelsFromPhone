TASK — M63zzzzzf C2 (fix cycle 2, the LAST one the cap allows; Mid tier: sonnet; reason_code ORDINARY_IMPLEMENTATION — one stated test update in the owner-allowed class plus a 27-file HTTP sweep whose any further failure must be classified against the owner stop rule)

Goal:
Answer finding F1 in `.harness/reviews/M63zzzzzf-cycle2.md` (read it first, all of it).
- server/src/http/jobsPlanCheckedFiles.test.ts:96 (M63zzzv-AC3, run j39xin) expects `holders.length` 1; it now gets 2 because this milestone removed the FR170 shared-scenario move to the later task (per-task ownership). Update that test to the new behaviour, mirroring its unit counterpart server/src/jobs/planAcceptCheckedFilesReplay.test.ts:50-59 (already updated in commit 9bd2780e): two holders, the first holder is task 1 and lists package.json, and no `plan_files_added` event saying package.json was added to task 2. The existing line `expect(added.some(... includes("package.json"))).toBe(true)` asserts the file was added BECAUSE the scenario moved — if it now fails, it is the same per-task-ownership class: change it to the negative form that mirrors the unit counterpart. Update the test title / describe text if it still says the scenario is "moved" (title only, wording only). Touch no other assertion in the file.
- Append each changed assertion to `.harness/evidence/M63zzzzzf-T1-inventory.md` section B (before the closing "No test was deleted..." lines), as file:line, old expect, new expect, reason — same format as the existing entries.

Then run the WHOLE HTTP plan/split sweep below (every file in src/http that is jobsPlan*/jobsSplit* or mentions acceptPlanReply|task_splits|plan_normalised|plan_scenarios_moved|plan_files_added|plan_tasks_|splitTask — 27 files), plus gateCorpus and planReplay, plus typecheck.

If any OTHER test fails in the sweep:
1. Check whether it also fails at baseline dfb634b3: `git worktree add /tmp/m63f-base dfb634b3`, run `bun install` there only if needed, run that one file from /tmp/m63f-base/server, then `git worktree remove --force /tmp/m63f-base`. `git stash` is FORBIDDEN.
2. If it passes at baseline and its failing expectation is a per-task-ownership one this milestone removed (scenario moved to another/last task, other-task path stripped, other-task file refused, file added to a task because a scenario moved), update it the same way and list it in inventory B.
3. Otherwise do NOT change it: return BLOCKED naming the file:line, the failing expectation, and the baseline result.

STOP rule (owner): any change to an existing test assertion that is NOT a per-task-ownership one is forbidden — return BLOCKED and name it. Never weaken, skip or delete a test. No production code change is expected; if you believe one is needed, return BLOCKED and say why.

Relevant Requirements:
FR224, AC223 (.harness/requirements.md; grep -n 'FR224\|AC223'). M63zzzzzf-AC3: changed existing assertions are only per-task-ownership ones, each listed; focused tests pass with counts recorded.

Acceptance Criteria:
- jobsPlanCheckedFiles.test.ts passes; each changed assertion is listed in inventory section B with old and new expect.
- All five groups below exit 0 (report pass/fail/expect counts of each); `bun run typecheck` exits 0; planReplay still reports no accepted id lost (gateLost empty).

Relevant Files:
- server/src/http/jobsPlanCheckedFiles.test.ts
- server/src/jobs/planAcceptCheckedFilesReplay.test.ts (read-only reference)
- .harness/evidence/M63zzzzzf-T1-inventory.md

Files Allowed To Change:
- server/src/http/jobsPlanCheckedFiles.test.ts
- any other server/src/http/*.test.ts in the sweep ONLY under step 2 above (listed in inventory B)
- .harness/evidence/M63zzzzzf-T1-inventory.md, .harness/evidence/M63zzzzzf-C2-*.log

Constraints:
- Follow existing repository patterns. No new dependencies. Do not weaken tests.
- Pre-existing uncommitted/untracked files are NOT yours: .harness/evidence/e2e/**, server/fixtures/**, server/src/jobs/orkerTurn.ts, server/scripts/e2e-runner-package.test.ts, reports/, research_notes/. Do not edit, stage, stash or delete them. Never git stash, never commit (the orchestrator commits).
- Owner rule: focused tests only, never the full server suite. Run each group below as ONE foreground command from server/; never background a command; never more than ~8 files at once. If a group would exceed ~170s, split it into two foreground runs and report both.
- The owner's real server (127.0.0.1:7789) is read-only; do not start the fix-loop driver.

Tests (run from /Users/ryankenny/Projects/CodingHarnessv2/server, each in the foreground; `2>&1 | tee ../.harness/evidence/M63zzzzzf-C2-H<n>.log`):
- Red first: `bun test src/http/jobsPlanCheckedFiles.test.ts` before your edit (expect 1 fail at :96) → `.harness/evidence/M63zzzzzf-C2-red.log`
- H1: `bun test src/http/jobsPlan.test.ts src/http/jobsPlanAllowList.test.ts src/http/jobsPlanCheckedFiles.test.ts src/http/jobsPlanDerive.test.ts src/http/jobsPlanFillTestFile.test.ts src/http/jobsPlanJobWideChecks.test.ts src/http/jobsPlanPlaceholderTsconfig.test.ts src/http/jobsPlanProjectCommand.test.ts`
- H2: `bun test src/http/jobsPlanRedGreen.test.ts src/http/jobsPlanReplay01.test.ts src/http/jobsPlanRequestFiles.test.ts src/http/jobsPlanScenarioFiles.test.ts src/http/jobsPlanSharedScenario.test.ts src/http/jobsPlanTestFile.test.ts src/http/jobsPlanTestOnlyTask.test.ts src/http/jobsPlanThirdAttempt.test.ts`
- H3: `bun test src/http/jobsSplitFreshLadder.test.ts src/http/jobsSplitNewTest.test.ts src/http/jobsSplitNoScenarios.test.ts src/http/jobsSplitReplay04.test.ts src/http/jobsSplitReset.test.ts src/jobs/gateCorpus.test.ts src/jobs/planReplay.test.ts`
- H4: `bun test src/http/jobsChangedFiles.test.ts src/http/jobsChangedFilesApproved.test.ts src/http/jobsCheckMenuGate.test.ts src/http/jobsDelete.test.ts src/http/jobsLadder.test.ts src/http/jobsProgressFields.test.ts`
- H5: `bun test src/jobs/planAcceptCheckedFilesReplay.test.ts src/jobs/taskPlanCheckedFiles.test.ts src/jobs/planAccept.test.ts src/jobs/taskPlan.test.ts`
- `bun run typecheck`

Return:
- Summary
- Files changed
- Tests run (each group's command and pass/fail/expect counts)
- Test result
- Unresolved issues
