TASK

Tier: Cheap (haiku). Routing: tier Cheap, model haiku, reason_code BOUNDED_LOW_RISK, detail "run named commands and greps, record results; no code change".

Goal:
Produce the M63zzzzc-AC5 evidence: no existing test's expect line changed since Baseline, protected code unchanged, and the focused test groups, wider keeps-working test groups and typecheck pass with counts. No code change.

Relevant Requirements:
- M63zzzzc-AC5 in .harness/milestones.md section "## M63zzzzc —"; FR199 (3), (4) in .harness/requirements.md lines 3673-3712.
- Baseline: dc79b7aa5868e057d64f8766adfcd31a00e8b5c3. Milestone HEAD: current HEAD of branch m63zzzzc-keeps-working-check-only.

Acceptance Criteria (write all output to .harness/evidence/M63zzzzc-T3-ac5.log, each command, its exit status and the pass/fail counts):
1. From /Users/ryankenny/Projects/CodingHarnessv2: `git diff --name-status dc79b7aa HEAD -- 'server/**/*.test.ts' 'server/**/*.test.tsx'` — list; every entry must be A (added). Then `git diff dc79b7aa HEAD -- $(git diff --name-only --diff-filter=M dc79b7aa HEAD -- 'server/**/*.test.ts') | grep -E '^[-+].*expect\('` must print nothing (if no M files, record "no modified test files").
2. Protected code unchanged: `git diff dc79b7aa HEAD -- server/src/jobs/taskPlan.ts` is empty; `git diff dc79b7aa HEAD -- server/src/jobs/jobs.ts | grep -nE '^[-+].*(must be listed under at least one task|prompt|schema|Schema|PROMPT)'` — record output (expected empty; if not empty, quote the lines). `git diff --stat dc79b7aa HEAD -- server/prompts server/src/**/prompts* server/src/**/*schema*` (record; expected empty). Also `git diff --stat dc79b7aa HEAD` in full.
3. Focused groups, from /Users/ryankenny/Projects/CodingHarnessv2/server, each a separate foreground command:
   - G1: `bun test src/jobs/planAccept.test.ts src/jobs/taskPlan.test.ts src/jobs/taskPlanScenarioFiles.test.ts src/jobs/taskPlanCheckedFiles.test.ts src/jobs/taskRedGreen.test.ts src/jobs/planAcceptKeepsWorkingOnly.test.ts src/jobs/taskRedGreenKeepsWorking.test.ts`
   - G2: `bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts src/jobs/planAcceptCheckedFilesReplay.test.ts` — also record the replay's accepted-id / known-wrong summary lines if it prints any.
   - G3: `bun test src/http/jobsRedGreen.test.ts src/http/jobsScenarioLabels.test.ts src/http/jobsPlanReplay01.test.ts src/http/jobsPlanThirdAttempt.test.ts src/http/jobsCheckOnlyTask.test.ts`
   - G4: `bun test src/http/jobsCheckMenu.test.ts src/http/jobsCheckMenuGate.test.ts src/http/jobsLastAttemptMislabel.test.ts src/http/jobsMislabelReplay05.test.ts src/http/jobsMislabelSendBack.test.ts src/http/jobsPythonCheckMenu.test.ts src/http/jobsRedGateLabels.test.ts src/http/jobsScenarioReview.test.ts`
   - G5: `bun test src/http/jobsSettledLabelsReplay02.test.ts src/http/jobsSettledMissingFile.test.ts src/http/jobsSettledByCommand.test.ts src/http/jobsSignOffLabels.test.ts src/http/jobsSettledLabels.test.ts`
   - G6: `bun test src/jobs/failingScenarios.test.ts src/jobs/featureJobChecks.test.ts src/jobs/scenarios.test.ts src/jobs/settledCommandScenarios.test.ts src/jobs/planAcceptPathTidy.test.ts src/jobs/planAcceptProjectCommand.test.ts src/jobs/planAcceptSplitGoalFiles.test.ts`
   - TC: `bun run typecheck`
   Every group must exit 0. If any fails, do NOT fix anything: record the failing test names and first lines of output, and return FAIL.

Relevant Files:
- the files named above (read only)

Files Allowed To Change:
- .harness/evidence/M63zzzzc-T3-ac5.log (new)

Constraints:
- No code or test changes at all. No git commands that change anything (no add, commit, stash, checkout, reset, restore, clean). Never discard uncommitted work.
- Run each test group once, in the foreground, never backgrounded (a group may take up to ~3 minutes; use a Bash timeout of 600000 ms). No sleep/poll loops. No full test suite.
- Never contact 127.0.0.1:7789; never launchctl; never copy tokens.

Tests:
cd /Users/ryankenny/Projects/CodingHarnessv2/server && bun test src/jobs/planReplay.test.ts src/jobs/redReplay.test.ts && bun run typecheck

Return:
- Summary
- Files changed
- Tests run (each group: command, exit status, pass/fail counts)
- Test result
- Unresolved issues
