TASK

Tier: Cheap (haiku). Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "run fixed commands and record their output; no code change".

Goal:
Produce the M63zzzzh-AC4 evidence log at /Users/ryankenny/Projects/CodingHarnessv2/.harness/evidence/M63zzzzh-T3-ac4.log. No code change.

Relevant Requirements:
- Criterion M63zzzzh-AC4 (.harness/milestones.md, section "## M63zzzzh"); FR204 (3), (4) in .harness/requirements.md lines 3866-3900. Baseline 8c46cc8837dfc9bc542b22ed85cb23d02961918c.

Steps (run each from /Users/ryankenny/Projects/CodingHarnessv2, write command + output + exit status into the log):
1. `git diff --name-status 8c46cc88 HEAD -- 'server/**/*.test.ts' 'server/**/*.test.tsx'` — list changed/added test files. Expected: only A (added) files: server/src/jobs/redClimbingAlias.test.ts, server/src/jobs/redClimbingAliasReplay.test.ts, server/src/jobs/planAcceptNewScenarioFiles.test.ts. Any M or D is a FAIL to report.
2. For every existing (status M or D) test file from step 1, count removed lines (`^-` excluding `^---`) containing `expect`; must be 0. State the count (0 if none).
3. Made-up model answers: state that no existing test file changed, so no made-up model answer was edited (or list any, if step 1 shows otherwise).
4. Prompts and schemas unchanged: `git ls-files server | grep -i -E 'prompt|schema'` then `git diff --stat 8c46cc88 HEAD -- <those paths>`; must be empty. Record the list of paths checked.
5. Fixtures, labels and known-wrong unchanged: `git diff --stat 8c46cc88 HEAD -- server/fixtures`; must be empty.
6. From server/, each in the foreground, once (timeout 600000 ms for the http group):
   a. `bun test src/jobs/redClimbingPaths.test.ts src/jobs/redPathsDetail.test.ts src/jobs/taskRedGreenClimbing.test.ts src/jobs/redContent.test.ts src/jobs/redClimbingAlias.test.ts src/jobs/redClimbingAliasReplay.test.ts`
   b. `bun test src/jobs/planAccept.test.ts src/jobs/planAcceptCheckedFilesReplay.test.ts src/jobs/planAcceptKeepsWorkingOnly.test.ts src/jobs/planAcceptPathTidy.test.ts src/jobs/planAcceptProjectCommand.test.ts src/jobs/planAcceptSplitGoalFiles.test.ts src/jobs/taskPlanCheckedFiles.test.ts src/jobs/taskPlanScenarioFiles.test.ts`
   c. `bun test src/jobs/planAcceptNewScenarioFiles.test.ts`
   d. `bun test src/jobs/planReplay.test.ts` and then `bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts` (record the replay summary lines they print: plan replay accepted ids; red replay "none wrong outside known-wrong.json")
   e. `bun test src/http/jobsPlanScenarioFiles.test.ts src/http/jobsPlanRedGreen.test.ts src/http/jobsRedGreen.test.ts`
   f. `bun run typecheck`
   Record pass/fail/expect counts and exit status of each.
7. End the log with a summary line per step: PASS/FAIL.

Files Allowed To Change:
- .harness/evidence/M63zzzzh-T3-ac4.log (new)

Constraints:
- No code or test changes. No git commands that change the repository (no add, commit, stash, checkout, reset, restore, clean, push). Others' uncommitted files are not yours.
- Never contact 127.0.0.1:7789 except GET (you need none); never use launchctl, never start/restart any server, never copy tokens. Every command once, in the foreground; no sleep/poll loops; never background. No full test suite.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planAcceptNewScenarioFiles.test.ts src/jobs/redClimbingAlias.test.ts src/jobs/redClimbingAliasReplay.test.ts && bun test src/jobs/planReplay.test.ts && bun test src/jobs/redReplay.test.ts src/jobs/redReplayCertain.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run
- Test result (counts per command, and each step's PASS/FAIL)
- Unresolved issues
